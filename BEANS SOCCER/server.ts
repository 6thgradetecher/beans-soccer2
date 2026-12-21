import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket, WebSocketServer } from 'ws'
import { createMatch, step, type Input, type Match } from './src/sim.ts'
import type { Lobby, Slot } from './src/network.ts'
import type { Account } from './src/auth.ts'

const week = 7 * 24 * 3600
const sessionKey = (req: IncomingMessage) => {
  const token = req.headers.cookie?.match(/(?:^|;\s*)beans_session=([\w-]{43})(?:;|$)/)?.[1]
  return token ? createHash('sha256').update(token).digest('hex') : ''
}
function derive(password:string, salt:string) {
  return new Promise<Buffer>((ok, fail) => {
    scrypt(password, salt, 32, {N:32768,r:8,p:3,maxmem:64*1024*1024},
      (err, value) => err ? fail(err) : ok(value))
  })
}
function accounts(path?:string) {
  const data = fileURLToPath(new URL('./data',import.meta.url))
  if (!path) mkdirSync(data, {recursive:true})
  const db = new DatabaseSync(path || resolve(data,'beans.sqlite'))
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,
      xp INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, losses INTEGER DEFAULT 0, matches INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS awards (
      match_id TEXT, user_id INTEGER REFERENCES users(id), PRIMARY KEY(match_id, user_id)
    );
    PRAGMA user_version=1;
  `)
  const find = db.prepare('SELECT users.id,name,xp,wins,losses,matches FROM users JOIN sessions ON sessions.user_id=users.id WHERE sessions.token=? AND sessions.expires>?')
  const account = (req:IncomingMessage) => find.get(sessionKey(req),Date.now()) as (Account & {id:number}) | undefined
  const expire = db.prepare('DELETE FROM sessions WHERE token=? OR expires<=?')
  const attempts = new Map<string, { count:number; until:number }>()
  let work = 0
  async function handle(req:IncomingMessage, res:ServerResponse) {
    res.setHeader('Content-Type','application/json')
    res.setHeader('Cache-Control','no-store')
    function reject(status:number, error:string) {
      res.statusCode = status
      res.end(JSON.stringify({error}))
    }
    function reply(user?: Account & {id:number}) {
      if (!user) return res.end('{"account":null}')
      const {name,xp,wins,losses,matches} = user
      res.end(JSON.stringify({account:{name,xp,wins,losses,matches}}))
    }
    const action = req.url?.slice('/api/auth/'.length)
    if (action === 'me' && req.method==='GET') return reply(account(req))
    if (req.method!=='POST' || !req.headers['content-type']?.startsWith('application/json')) return reject(400,'Expected JSON.')
    if (req.headers['sec-fetch-site']==='cross-site') return reject(403,'Use this site to sign in.')
    const secure = req.headers['x-forwarded-proto']==='https' ? '; Secure' : ''
    const cookie = (token:string) => res.setHeader('Set-Cookie','beans_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token ? week : 0)+secure)
    if (action === 'logout') {
      expire.run(sessionKey(req),Date.now())
      cookie('')
      return reply()
    }
    if (action !== 'login' && action !== 'register') return reject(404,'Unknown request.')
    const ip = req.socket.remoteAddress || 'local'
    const now = Date.now()
    for (const [key, val] of attempts) if (val.until < now) attempts.delete(key)
    const count = attempts.get(ip) || {count:0,until:now+60000}
    attempts.set(ip,count)
    if (++count.count>12 || work>=4) return reject(429,'Too many attempts. Try again in a minute.')
    let payload = ''
    for await (const chunk of req) {
      payload += chunk
      if (payload.length > 2048) return reject(413,'Request too large.')
    }
    let body
    try { body = JSON.parse(payload) } catch { return reject(400,'Invalid request.') }
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const password = body?.password
    if (!/^[A-Za-z0-9_]{3,18}$/.test(name)) return reject(400,'Use 3–18 letters, numbers or underscores.')
    if (typeof password!=='string' || password.length<8 || password.length>128) return reject(400,'Use 8–128 characters for your password.')
    const get = db.prepare('SELECT id,salt,hash,name,xp,wins,losses,matches FROM users WHERE name=?')
    type Credentials = Account & {id:number; salt:string; hash:string}
    const existing = get.get(name) as Credentials | undefined
    const salt = existing?.salt || randomBytes(16).toString('hex')
    work++
    let hash:Buffer
    try { hash = await derive(password,salt) } finally { work-- }
    if (action==='register') {
      const result = db.prepare('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?)').run(name,salt,hash.toString('hex'))
      if (!result.changes) return reject(409,'That name is taken.')
    } else if (!existing || !timingSafeEqual(hash,Buffer.from(existing.hash,'hex'))) {
      return reject(401,'Incorrect name or password.')
    }
    const user = get.get(name) as Credentials
    const token = randomBytes(32).toString('base64url')
    expire.run(sessionKey(req),now)
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),user.id,now+week*1000)
    cookie(token)
    reply(user)
  }
  function finish(room: Room) {
    if (!room.quick || !room.state || room.slots.some(s => !s || s.slot.bot)) return
    const scores = room.state.scores
    db.exec('BEGIN IMMEDIATE')
    try {
      room.slots.forEach((s,i) => {
        if (!s?.id || !s.socket) return
        const awarded = db.prepare('INSERT OR IGNORE INTO awards VALUES(?,?)').run(room.round,s.id)
        if (!awarded.changes) return
        const team = i<room.size ? 0 : 1
        const diff = scores[team] - scores[1-team]
        db.prepare('UPDATE users SET matches=matches+1,xp=xp+?,wins=wins+?,losses=losses+? WHERE id=?')
          .run(diff>0 ? 100 : 60,Number(diff>0),Number(diff<0),s.id)
      })
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      console.error('Could not save match',err)
    }
  }
  return {account,handle,finish,close:()=>db.close()}
}

const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp',
}
const dist = fileURLToPath(new URL('./dist', import.meta.url))
type Seat = {
  id?: number
  socket: WebSocket | null; ticket: string; room: Room; slot: Slot
  expires: number; input: Input; changed: number; pending?: Input[]
}
type Room = Omit<Lobby, 'slots' | 'spectators'> & {
  slots: (Seat | null)[]; viewers: Set<Seat>; state: Match | null
  tick: number; finished: number; round:string
}
const neutral = (): Input => ({
  x: 0, z: 0, shoot: false, pass: false, sprint: false, placed: false,
  j: false, k: false, l: false, c: false,
})
const bounded = (v: unknown, min: number, max: number, fallback = min) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback
function sanitizeInput(data: Record<string, unknown>): Input {
  const val = neutral()
  val.x = bounded(data.x, -1, 1, 0)
  val.z = bounded(data.z, -1, 1, 0)
  const len = Math.max(1, Math.hypot(val.x, val.z))
  val.x /= len
  val.z /= len
  for (const key of ['j','k','l','c','sprint','shoot','pass','placed'] as const) val[key] = data[key] === true
  if (typeof data.aim === 'number') val.aim = bounded(data.aim, -1, 1, 0)
  if (typeof data.assist === 'number') val.assist = bounded(data.assist, 0, 1)
  return val
}

/** One shared, fixed-rate simulation per room. No client publishes game state. */
export function makeServer(tuning: { duration?: number; possession?: number; target?: number } = {}, database?:string) {
  const auth = accounts(database)
  const server = createServer(async (req, res) => {
    if (req.url?.startsWith('/api/auth/')) {
      try { await auth.handle(req,res) }
      catch { res.statusCode=500; res.end('{"error":"Account server unavailable."}') }
      return
    }
    try {
      const path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname)
      const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path))
      const type = mime[extname(file)]
      if (!file.startsWith(dist + sep) || !type || !['GET','HEAD'].includes(req.method || '')) throw Error()
      const content = await readFile(file)
      res.writeHead(200, {'Content-Type': type, 'X-Content-Type-Options': 'nosniff'})
      res.end(content)
    } catch {
      res.writeHead(404, {'Content-Type': 'text/plain'})
      res.end('Page not found. Run npm run build to generate the website.')
    }
  })
  const ws = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 })
  const rooms = new Map<string, Room>()
  const tickets = new Map<string, Seat>()
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  function code(): string {
    const key = Array.from({length: 6}, () => alphabet[randomInt(alphabet.length)]).join('')
    return rooms.has(key) ? code() : key
  }
  function notify(room: Room) {
    const { size, host, quick, code, arena, classic, slots, viewers, state } = room
    const lobby: Lobby = {
      size, host, quick, code, arena, classic,
      slots: slots.map(s => s?.slot ?? null), spectators: viewers.size,
    }
    for (const seat of [...slots, ...viewers]) {
      if (seat?.socket) seat.socket.send(JSON.stringify({
        type:'room', seat:slots.indexOf(seat), room:lobby, ticket:seat.ticket, playing:!!state,
      }))
    }
  }
  function snapshot(room: Room) {
    const frame = JSON.stringify({type:'frame', state:room.state})
    for (const seat of [...room.slots,...room.viewers]) {
      const peer = seat?.socket
      if (peer && (peer.bufferedAmount < 65536 || room.state?.phase === 'final')) peer.send(frame)
    }
  }
  function launch(room: Room) {
    room.round = randomUUID()
    room.tick = room.finished = 0
    room.state = createMatch({
      size:room.size, practice:false, classic:room.classic, difficulty:4,
      roster:room.slots.map(s => s!.slot.build), seed:randomInt(1, 2147483647), ...tuning,
    })
    for (const s of room.slots) {
      s!.input = neutral()
      s!.pending = []
      s!.slot.rematch = false
    }
    notify(room)
    snapshot(room)
  }
  function bot(room: Room, index: number): Seat {
    return {
      room, ticket:'', socket:null, expires:0, changed:0, input:neutral(),
      slot:{ name:'CPU ' + (index+1), build:index%6, bot:true, online:true, ready:true, rematch:false },
    }
  }
  const human = (s: Seat | null) => !!s && !s.slot.bot
  function remove(seat: Seat, reason?: string) {
    tickets.delete(seat.ticket)
    const socket = seat.socket
    seat.socket = null
    if (socket) {
      if (reason) socket.send(JSON.stringify({type:'error', fatal:true, message:reason}))
      socket.close()
    }
    const room = seat.room
    const i = room.slots.indexOf(seat)
    if (i >= 0) {
      room.slots[i] = room.state ? bot(room,i) : null
      if (room.host === i) room.host = room.slots.findIndex(human)
      if (!room.slots.some(human)) {
        rooms.delete(room.code)
        for (const viewer of room.viewers) {
          viewer.socket?.send(JSON.stringify({type:'error', fatal:true, message:reason || 'Room closed.'}))
          viewer.socket?.close()
          viewer.socket = null
          tickets.delete(viewer.ticket)
        }
        return
      }
      if (room.finished && room.slots.every(s => s?.slot.bot || s?.slot.rematch)) return launch(room)
    } else room.viewers.delete(seat)
    notify(room)
  }
  function joined(room: Room) {
    if (room.quick && !room.state && room.slots.every(s => s?.slot.online)) launch(room)
    else {
      notify(room)
      if (room.state) snapshot(room)
    }
  }
  ws.on('connection', (socket,req) => {
    if (req.headers['sec-fetch-site']==='cross-site') return socket.close(1008)
    const account = auth.account(req)
    let seat: Seat | undefined
    let seq = -1, allowance = 240, last = performance.now()
    const deadline = setTimeout(() => { if (!seat) socket.close() }, 10000)
    const error = (message:string, fatal=false) => {
      socket.send(JSON.stringify({type:'error', message, fatal}))
      if (fatal) socket.close()
    }
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearTimeout(deadline)
      if (seat?.socket !== socket) return
      seat.socket = null
      seat.slot.online = false
      seat.expires = Date.now() + 25000
      seat.input = neutral()
      seat.pending = []
      notify(seat.room)
    })
    socket.on('message', bytes => {
      const now = performance.now()
      allowance = Math.min(240, allowance + (now-last) * .18) - 1
      last = now
      if (allowance < 0) return socket.close(1008,'Rate limit')
      let msg
      try { msg = JSON.parse(bytes.toString()) } catch { return socket.close(1007) }
      if (!msg || typeof msg.type !== 'string' || socket.readyState !== WebSocket.OPEN) return
      if (msg.type === 'ping') {
        if (Number.isFinite(msg.time)) socket.send(JSON.stringify({type:'pong',time:msg.time}))
        return
      }
      if (!seat) {
        if (msg.type === 'resume') {
          const previous = tickets.get(msg.ticket)
          if (!previous || (previous.id && previous.id!==account?.id) || (previous.expires && Date.now() > previous.expires)) return error('Seat expired. Please rejoin.',true)
          if (previous.socket) {
            previous.socket.send(JSON.stringify({type:'error',fatal:true,message:'Seat resumed elsewhere.'}))
            previous.socket.close()
          }
          seat = previous
          seat.expires = 0
          seat.input = neutral()
          seat.pending = []
          seat.socket = socket
          seat.slot.online = true
          return joined(seat.room)
        }
        if (!['create','join','quick'].includes(msg.type)) return error('Choose a match first.',true)
        const quick = msg.type === 'quick'
        const spectate = msg.type === 'join' && msg.spectate === true
        let room: Room | undefined
        if (msg.type === 'join') {
          room = rooms.get(msg.code)
          if (!room || room.quick) return error('Room not found. Check your code.',true)
          if (!spectate && room.state) return error('Match already started. Join as a spectator.',true)
          if (!spectate && room.slots.every(Boolean)) return error('This room is full.',true)
          if (spectate && room.viewers.size >= 12) return error('Spectator seats are full.',true)
        } else {
          const size = msg.size
          if (![1,2,3].includes(size)) return error('Online matches support 1v1, 2v2 or 3v3.',true)
          if (quick) room = [...rooms.values()].find(r => r.quick && r.size === size && !r.state && r.slots.includes(null) && !r.slots.some(s=>account && s?.id===account.id))
          if (!room) {
            if (rooms.size >= 256) return error('Server at capacity. Try again soon.',true)
            room = {
              size, quick, code:code(), arena:Math.floor(bounded(msg.arena,0,3)), host:0,
              classic:!quick && msg.classic === true, slots:Array(size*2).fill(null),
              viewers:new Set(), state:null, tick:0, finished:0, round:'',
            }
            rooms.set(room.code,room)
          }
        }
        const name = typeof msg.name === 'string' ? msg.name.replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16) : ''
        seat = {
          room, socket, id:account?.id, ticket:randomBytes(24).toString('base64url'), expires:0, input:neutral(), changed:0,
          slot:{name:account?.name || name || 'Guest', build:Math.floor(bounded(msg.build,0,5)), ready:quick, bot:false, online:true, rematch:false},
        }
        tickets.set(seat.ticket,seat)
        if (spectate) room.viewers.add(seat)
        else {
          const first = room.slots.slice(0,room.size).filter(Boolean).length
          const second = room.slots.slice(room.size).filter(Boolean).length
          room.slots[room.slots.indexOf(null, first > second ? room.size : 0)] = seat
        }
        return joined(room)
      }
      if (seat.socket !== socket) return
      if (msg.type === 'leave') return remove(seat)
      const room = seat.room, idx = room.slots.indexOf(seat)
      if (idx < 0) return
      if (room.state) {
        if (msg.type === 'input' && !room.finished && Number.isSafeInteger(msg.seq) && msg.seq > seq && msg.input && typeof msg.input === 'object') {
          seq = msg.seq
          seat.changed = now
          // Preserve button edges when a press and release arrive in one network burst.
          const input = sanitizeInput(msg.input)
          const queue = seat.pending ??= []
          const previous = queue.at(-1) ?? seat.input
          if (input.shoot!==previous.shoot || input.pass!==previous.pass || input.j!==previous.j ||
              input.k!==previous.k || input.l!==previous.l || input.c!==previous.c) {
            if (queue.length>=6) queue.shift()
            queue.push(input)
          } else if (queue.length) queue[queue.length-1] = input
          else seat.input = input
        }
        if (room.finished && msg.type === 'rematch' && !seat.slot.rematch) {
          seat.slot.rematch = true
          if (room.slots.every(s => s?.slot.bot || (s?.slot.online && s.slot.rematch))) launch(room)
          else notify(room)
        }
        return
      }
      if (room.quick) return
      if (msg.type === 'ready') seat.slot.ready = !seat.slot.ready
      else if (msg.type === 'swap') {
        const target = room.slots.findIndex((s,i) => !s && (i < room.size) !== (idx < room.size))
        if (target < 0) return error('Other team is full.')
        room.slots[idx] = null
        room.slots[target] = seat
        if (room.host === idx) room.host = target
        seat.slot.ready = false
      } else if (idx !== room.host) return error('Only the host can do this.')
      else if (msg.type === 'start') {
        if (!room.slots.every(s => !s || (s.slot.ready && s.slot.online))) return error('Every player must be online and ready.')
        if (room.slots.includes(null) && msg.bots !== true) return error('Waiting for more players. Enable CPU fill to start.')
        room.slots = room.slots.map((s,i) => s || bot(room,i))
        return launch(room)
      } else if (msg.type === 'rotate') {
        rooms.delete(room.code)
        room.code = code()
        rooms.set(room.code,room)
      } else if (msg.type === 'kick' || msg.type === 'host') {
        if (!Number.isInteger(msg.seat) || !room.slots[msg.seat] || msg.seat === idx) return error('Select another player.')
        if (msg.type === 'kick') return remove(room.slots[msg.seat]!, 'Removed by the host.')
        room.host = msg.seat
      } else return
      notify(room)
    })
  })
  let lastTick = performance.now()
  const simulation = setInterval(() => {
    const now = performance.now()
    lastTick = Math.max(lastTick, now-100)
    while (lastTick + 1000/60 <= now) {
      lastTick += 1000/60
      for (const room of rooms.values()) {
        if (!room.state || room.finished) continue
        const inputs = room.slots.map(s => {
          if (!s || s.slot.bot) return null
          if (now-s.changed>400) return neutral()
          if (s.pending?.length) s.input=s.pending.shift()!
          return s.input
        })
        step(room.state, inputs, 1/60)
        room.tick++
        if (room.state.phase === 'final') {
          room.finished = Date.now()
          auth.finish(room)
        }
        if (room.tick % 3 === 0 || room.finished) snapshot(room)
      }
    }
  }, 8)
  const cleanup = setInterval(() => {
    const now = Date.now()
    for (const seat of tickets.values()) {
      if (seat.expires && seat.expires < now) remove(seat)
      else if (seat.room.finished && seat.room.finished + 180000 < now) remove(seat,'Match ended.')
    }
  }, 1000)
  server.on('close', () => {
    auth.close()
    clearInterval(simulation)
    clearInterval(cleanup)
    for (const client of ws.clients) client.terminate()
    ws.close()
  })
  return server
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8787)
  const host = process.env.HOST || '127.0.0.1'
  makeServer().listen(port,host,() => console.log('Beans Soccer listening at http://' + host + ':' + port))
}
