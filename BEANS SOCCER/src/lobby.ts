import type { Network, Slot } from './network'
import { arenas, players } from './data'
import './lobby.css'

const paths = {
  back:'M19 12H5m7-7-7 7 7 7',
  copy:'M8 8h13v13H8z M16 5V3H3v13h2',
  refresh:'M20 6v5h-5 M20 11a8 8 0 1 0-2 6',
  swap:'M3 8h17l-4-4m5 12H4l4 4',
  check:'M4 12l5 5L20 6',
  play:'M7 4v16l13-8z',
  eye:'M2 12Q12-2 22 12Q12 26 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bars:'M4 20v-3m5 3v-8m5 8V8m5 12V4',
  crown:'M3 6l4 4 5-7 5 7 4-4-3 11H6z M7 21h10',
  shirt:'M8 3H6L1 7l3 5 2-1v10h12V11l2 1 3-5-5-4h-2q-4 6-8 0z',
  plus:'M4 12h16M12 4v16',
}
const icon = (name:keyof typeof paths) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
const safe = (name:string) => name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

export function renderLobby(net:Network, container:HTMLElement, exit:()=>void) {
  const {room, seat} = net
  const ping = net.ping ? net.ping+' ms' : '…'
  const old = container.querySelector<HTMLElement>('.bs-lobby')
  const key = JSON.stringify([room, seat, net.status, net.error])
  if (old?.dataset.key === key) {
    const value = old.querySelector('.bl-ping')
    if (value) value.textContent = ping
    return
  }
  const root = document.createElement('section')
  root.className = 'bs-lobby'
  root.dataset.key = key
  root.setAttribute('aria-label','Match lobby')
  container.replaceChildren(root)
  const draw = (html:string) => {
    root.innerHTML = `<div class="bl-wrap">
      <header class="bl-header">
        <button type="button" data-act="exit">${icon('back')} ${room?.quick?'Cancel search':'Leave'}</button>
        <span>Beans Soccer</span>
        <div>${icon('bars')}<span class="bl-ping">${ping}</span></div>
      </header>
      ${html}
    </div>`
    root.querySelector<HTMLButtonElement>('[data-act=exit]')!.onclick = exit
  }
  if (!room || net.status==='reconnecting') {
    draw(`<div class="bl-retry" role="status"><i></i><h1>${net.status==='reconnecting'?'Reconnecting':'Connecting'}</h1><p>${net.status==='reconnecting'?'Your seat is held for 25 seconds.':'Joining the room…'}</p></div>`)
    return
  }
  const {size,slots,arena,host,code,quick,classic,spectators} = room
  const count = slots.filter(Boolean).length
  const isHost = host === seat && !quick
  const self = slots[seat]
  const waiting = slots.some(s=>s && (!s.ready || !s.online))
  const empty = slots.length-count
  const row = (slot:Slot|null,i:number) => {
    if (!slot) return `<div class="bl-slot bl-empty">${icon('plus')} ${quick?'Searching…':'Open slot'}</div>`
    const player = players[slot.build]
    return `<div class="bl-slot">
      <div class="bl-shirt">${icon('shirt')}<span>${player.num}</span></div>
      <div class="bl-id">
        <b>${safe(slot.name)} ${i===seat?'<em>You</em>':''}</b>
        <small>${player.name}${i===host && !quick?' · Host':''}</small>
      </div>
      <span class="bl-state ${slot.online && slot.ready?'is-ready':''}">${!slot.online?'Offline':slot.ready?icon('check')+' Ready':'Waiting'}</span>
      ${isHost && i!==seat?`<details class="bl-options">
        <summary aria-label="Options for ${safe(slot.name)}">•••</summary>
        <div><button data-act="host" data-seat="${i}">${icon('crown')} Make host</button>
        <button data-act="kick" data-seat="${i}">Remove player</button></div></details>`:''}
    </div>`
  }
  function side(offset:number, name:string) {
    const group = slots.slice(offset,offset+size)
    return `<section class="bl-team ${offset?'bl-away':''}">
      <div class="bl-team-head"><h2>${name}</h2><span>${group.filter(Boolean).length} / ${size}</span></div>
      ${group.map((s,i)=>row(s,i+offset)).join('')}
    </section>`
  }
  const canSwap = slots.some((s,i)=>!s && (i<size)!==(seat<size))
  draw(`<div class="bl-content">
    <div class="bl-title">
      <div>
        <span class="bl-kicker">${quick?'Quick match':seat<0?'Spectating':'Private match'} · ${size}v${size}</span>
        <h1>${arenas[arena]}</h1>
        <p>${classic?'Classic · Two goals':'Street Check-In · One goal'} · First to ${size+2} · ${size+2} min</p>
      </div>
      ${quick?`<div class="bl-search"><i></i>Finding players · ${count}/${slots.length}</div>`:`
        <div class="bl-invite">
          <div><small>Room code</small><strong>${code}</strong></div>
          <button data-act="invite">${icon('copy')}Copy link</button>
          ${isHost?`<button data-act="rotate" title="Replace invite code" aria-label="Replace invite code">${icon('refresh')}</button>`:''}
        </div>`}
    </div>
    <div class="bl-teams">${side(0,'Gold')}${side(size,'Red')}</div>
    <div class="bl-info">
      ${quick?'<span>Starts automatically when all seats fill.</span>':`<button data-act="watch">${icon('eye')}Copy spectator link · ${spectators} watching</button>`}
      <span class="bl-alert" role="status">${safe(net.error)}</span>
    </div>
    ${!quick && self?`<div class="bl-footer">
      <button data-act="swap" ${canSwap?'':'disabled'}>${icon('swap')}Swap team</button>
      <div class="bl-actions">
        <button data-act="ready" class="${self.ready?'bl-ok':'bl-primary'}">${icon('check')}${self.ready?'Unready':'Ready up'}</button>
        ${isHost?`<button data-act="start" class="bl-primary" ${waiting?'disabled':''}>${icon('play')}${empty?'Start with '+empty+' CPU':'Kick off'}</button>`:''}
      </div>
    </div>`:''}
    ${!quick && seat<0 ? '<p>Watching as a spectator. The match starts when the host kicks off.</p>':''}
    <input class="bl-link" aria-label="Invite link" readonly hidden>
  </div>`)
  const note = root.querySelector<HTMLElement>('.bl-alert')!
  const link = new URL('/', location.href)
  link.searchParams.set('room',code)
  root.querySelectorAll<HTMLButtonElement>('button[data-act]:not([data-act=exit])').forEach(b=>{
    b.onclick = async () => {
      switch (b.dataset.act) {
        case 'swap': net.swap(); break
        case 'ready': net.ready(); break
        case 'start': net.start(!!empty); break
        case 'rotate': net.rotate(); break
        case 'host': net.host(Number(b.dataset.seat)); break
        case 'kick': net.kick(Number(b.dataset.seat)); break
        case 'watch':
        case 'invite':
          if (b.dataset.act==='watch') link.searchParams.set('watch','1')
          else link.searchParams.delete('watch')
          try {
            await navigator.clipboard.writeText(link.href)
            note.textContent = 'Invite link copied'
          } catch {
            const input = root.querySelector<HTMLInputElement>('.bl-link')!
            input.hidden = false
            input.value = link.href
            input.select()
          }
      }
    }
  })
}
