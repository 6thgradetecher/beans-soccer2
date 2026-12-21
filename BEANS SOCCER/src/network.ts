import type { Input, Match } from './sim'

export type Guest = { name: string; build: number }
export type Options = Guest & { size: number; arena: number; classic?: boolean }
export type Slot = Guest & { ready: boolean; online: boolean; bot: boolean; rematch: boolean }
export type Lobby = {
  code: string
  size: number
  arena: number
  classic: boolean
  quick: boolean
  host: number
  slots: (Slot | null)[]
  spectators: number
}
type Status = 'idle' | 'connecting' | 'lobby' | 'playing' | 'reconnecting' | 'error'
const storageKey = 'beans-soccer:seat'

export class Network {
  status: Status = 'idle'
  error = ''
  ping = 0
  seat = -1
  room: Lobby | null = null
  match: Match | null = null
  private socket?: WebSocket
  private ticket = ''
  private timer?: ReturnType<typeof setTimeout>
  private sequence = 0
  private until = 0
  private update: () => void
  private frame: (state: Match) => void
  constructor(update: () => void, frame: (state: Match) => void) {
    this.update = update
    this.frame = frame
  }

  create(options: Options) { this.begin({ ...options, type: 'create' }) }
  quick(options: Options) { this.begin({ ...options, type: 'quick' }) }
  join(code: string, guest: Guest, spectate = false) {
    this.begin({ ...guest, type: 'join', code: code.trim().toUpperCase(), spectate })
  }
  resume() {
    if (this.socket) return false
    try { this.ticket = sessionStorage.getItem(storageKey) || '' } catch {}
    if (!this.ticket) return false
    this.begin({ type: 'resume', ticket: this.ticket })
    return true
  }
  ready() { this.send({ type: 'ready' }) }
  swap() { this.send({ type: 'swap' }) }
  start(bots = false) { this.send({ type: 'start', bots }) }
  kick(seat: number) { this.send({ type: 'kick', seat }) }
  host(seat: number) { this.send({ type: 'host', seat }) }
  rotate() { this.send({ type: 'rotate' }) }
  rematch() { this.send({ type: 'rematch' }) }
  input(input: Input) {
    if (this.seat >= 0 && this.status === 'playing' && this.match?.phase !== 'final') {
      this.send({ type: 'input', seq: ++this.sequence, input })
    }
  }
  leave() {
    this.send({ type: 'leave' })
    this.reset()
    this.update()
  }
  private save(token: string) {
    this.ticket = token
    try {
      if (token) sessionStorage.setItem(storageKey, token)
      else sessionStorage.removeItem(storageKey)
    } catch {}
  }
  private reset() {
    clearTimeout(this.timer)
    this.socket?.close()
    this.socket = undefined
    this.save('')
    this.status = 'idle'
    this.room = this.match = null
    this.seat = -1
    this.sequence = this.ping = this.until = 0
    this.error = ''
  }
  private send(data: object) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(data))
  }
  private fail(message: string) {
    this.reset()
    this.error = message
    this.status = 'error'
    this.update()
  }
  private begin(payload: { type: string; [key: string]: unknown }) {
    if (payload.type !== 'resume') {
      this.send({ type: 'leave' })
      this.reset()
    }
    this.status = this.ticket ? 'reconnecting' : 'connecting'
    this.update()
    const url = new URL('/ws', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = this.socket = new WebSocket(url)
    const expire = setTimeout(() => ws.close(), 7000)
    const ping = setInterval(() => {
      if (ws === this.socket) this.send({ type: 'ping', time: performance.now() })
    }, 3000)
    ws.onopen = () => {
      if (ws !== this.socket) return
      this.send(payload)
      this.send({ type: 'ping', time: performance.now() })
    }
    ws.onmessage = (event) => {
      if (ws !== this.socket) return
      const msg = JSON.parse(event.data)
      if (msg.type === 'pong') {
        this.ping = Math.round(performance.now() - msg.time)
        if (this.status === 'lobby') this.update()
      } else if (msg.type === 'room') {
        clearTimeout(expire)
        this.until = 0
        this.error = ''
        if (msg.ticket) this.save(msg.ticket)
        this.seat = msg.seat
        this.room = msg.room
        this.status = msg.playing ? 'playing' : 'lobby'
        this.update()
      } else if (msg.type === 'frame') {
        this.match = msg.state
        this.frame(msg.state)
      } else if (msg.type === 'error') {
        if (msg.fatal) this.fail(msg.message)
        else { this.error = msg.message; this.update() }
      }
    }
    ws.onclose = () => {
      clearTimeout(expire)
      clearInterval(ping)
      if (ws !== this.socket) return
      if (!this.ticket) return this.fail('Could not reach the match server.')
      if (!this.until) this.until = Date.now() + 24000
      if (Date.now() >= this.until) return this.fail('Your seat expired. Please rejoin.')
      this.status = 'reconnecting'
      this.update()
      this.timer = setTimeout(() => this.begin({ type: 'resume', ticket: this.ticket }), 900)
    }
  }
}
