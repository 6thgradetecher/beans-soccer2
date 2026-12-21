import { login, logout, me, register, type Account } from './auth'
import type { Network } from './network'
import { arenas, cfg, save } from './data'
import { $, esc, icon, msg, row, shell, sizes } from './ui'

export let account:Account|null = null
let generation = 0
export async function refresh():Promise<void> {
  const current = ++generation
  try {
    const result = await me()
    if (current === generation) account = result
  } catch {
    // A temporary disconnect doesn't mean an existing session has ended.
  }
}
const choice = (action:string,label:string,selected:boolean) =>
  '<button type="button" data-online="'+action+'" aria-pressed="'+selected+'" class="'+(selected?'selected':'')+'">'+label+'</button>'
const action = (key:string, glyph:Parameters<typeof row>[1], label:string, primary=false) =>
  row(key,glyph,label,primary).replace('data-act=', 'data-online=')
const field = (id:string) => $(id) as HTMLInputElement
const message = (reason:unknown) => reason instanceof TypeError ? 'Cannot reach the server. Please try again.' :
  reason instanceof Error ? reason.message : 'Please try again.'

export function showAccount(signed:()=>void):void {
  function open(create=false, name='') {
    const p = account
    if (p) {
      shell('My account',`
        <div class="caption">Online profile</div><h3>${esc(p.name)}</h3>
        <div class="details">${p.xp} XP · ${p.matches} matches</div>
        <p>${p.wins} wins · ${p.matches-p.wins-p.losses} draws · ${p.losses} losses</p>
        <p>Finish a Quick Match with human players to earn 60 XP, or 100 XP for a win.</p>
        ${action('logout','LogIn','Sign out')}`)
    } else {
      shell(create?'Create account':'Sign in',`
        <div class="seg">${choice('login','Sign in',!create)}${choice('register','Create account',create)}</div>
        <form id="accountForm" style="display:grid;gap:14px">
          <label>Username<input id="userName" type="text" name="username" autocomplete="username"
            value="${esc(name)}" required minlength="3" maxlength="18" pattern="[a-zA-Z0-9_]{3,18}"
            title="3–18 letters, numbers or underscores" spellcheck="false" autocapitalize="none"
            placeholder="${create?'3–18 letters, numbers or _':'Your username'}"></label>
          <label>Password<input id="userPassword" name="password" type="password" required
            minlength="8" maxlength="128" autocomplete="${create?'new':'current'}-password"
            placeholder="${create?'At least 8 characters':'Your password'}"></label>
          <p data-error role="alert" hidden style="color:#ff928a"></p>
          <button class="action gold" type="submit">${icon(create?'UserRound':'LogIn')}<span>${create?'Create account':'Sign in'}</span>${icon('ChevronRight')}</button>
        </form>
        <p>Save your online XP and Quick Match results on this server. You can also play as a guest.</p>`)
    }
    const inside = $('inside')
    let busy = false
    async function perform() {
      if (busy) return
      busy = true
      const submit = inside.querySelector<HTMLButtonElement>('button[type=submit],button[data-online=logout]')!
      const original = submit.innerHTML
      submit.disabled = true
      submit.textContent = p?'Signing out…':create?'Creating account…':'Signing in…'
      generation++
      try {
        if (p) {
          await logout()
          account = null
        } else {
          const fn = create ? register : login
          account = await fn(field('userName').value.trim(),field('userPassword').value)
        }
        if (inside.isConnected) signed()
        msg(account?'Signed in as '+account.name:'Signed out')
      } catch (err) {
        const alert = inside.querySelector<HTMLElement>('[data-error]')
        if (alert) {
          alert.hidden = false
          alert.textContent = message(err)
        } else msg(message(err))
      } finally {
        busy = false
        submit.disabled = false
        submit.innerHTML = original
      }
    }
    inside.querySelector('form')?.addEventListener('submit', event=>{
      event.preventDefault()
      void perform()
    })
    inside.addEventListener('click', event=>{
      const key = (event.target as Element).closest<HTMLButtonElement>('button[data-online]')?.dataset.online
      if (!key || busy) return
      event.stopPropagation()
      if (key==='logout') void perform()
      else if ((key==='register') !== create) open(!create,field('userName').value)
    })
  }
  open()
}

export function showOnline(net:Network, home:()=>void, code='', watch=false):void {
  cfg.size = Math.max(1,Math.min(cfg.size,3))
  let classic = cfg.classic
  const roomCode = code.trim().toUpperCase().slice(0,6)
  const join = `<label>Room code<input id="roomCode" type="text" maxlength="6" spellcheck="false" autocomplete="off"
    placeholder="Enter 6 characters" autocapitalize="characters" style="text-transform:uppercase" value="${esc(roomCode)}"></label>
    <div class="pair">${action('join','Link2','Join room',!!roomCode && !watch)}${action('watch','Eye','Spectate',watch)}</div>`
  const setup = `
    <label>Team size</label>${sizes(3)}
    ${action('quick','Globe','Quick match',!roomCode)}
    <p>Find other players for a public Street Check-In match.</p>
    <label>Private room · ${arenas[cfg.arena]}</label>
    <div class="seg">${choice('street','Street Check-In',!classic)}${choice('classic','Two goals',classic)}</div>
    ${action('create','Users','Create room')}`
  shell(roomCode?'Room invite':'Play online',`
    ${account?`<div class="details">${icon('UserRound',16)} ${esc(account.name)} · ${account.xp} XP</div>`:
      `<div class="pair"><label>Guest name<input id="guestName" type="text" maxlength="16" value="${esc(cfg.name)}" autocomplete="off"></label>
       <div style="align-self:end">${action('signin','LogIn','Sign in')}</div></div>`}
    ${roomCode?join+setup:setup+join}`)
  const inside = $('inside')
  const codeInput = field('roomCode')
  const guest = inside.querySelector<HTMLInputElement>('#guestName')
  inside.querySelectorAll<HTMLElement>('.pair').forEach(group => {
    group.style.gridTemplateColumns = 'repeat(2,minmax(0,1fr))'
    group.style.alignItems = 'end'
    group.style.marginBottom = '14px'
    group.querySelectorAll<HTMLElement>('button').forEach(button => {
      button.style.cssText = 'margin:0;height:45px;gap:6px;font-size:clamp(15px,4vw,19px);justify-content:center'
      button.querySelector('svg:last-child')?.remove()
      const span = button.querySelector('span')!
      span.style.flex = '0 1 auto'
    })
  })
  function start(key:string) {
    if (key==='signin') {
      showAccount(()=>showOnline(net,home,codeInput.value,watch))
      return
    }
    if (key==='classic' || key==='street') {
      classic = key==='classic'
      inside.querySelectorAll<HTMLButtonElement>('[data-online=classic],[data-online=street]').forEach(btn=>{
        const selected = btn.dataset.online===key
        btn.classList.toggle('selected',selected)
        btn.setAttribute('aria-pressed',String(selected))
      })
      return
    }
    const name = account?.name || guest?.value.trim() || 'Guest'
    if (!account) {
      cfg.name = name
      try { save() } catch {}
    }
    const user = {name, build:cfg.build}
    const options = {...user, size:cfg.size, arena:cfg.arena}
    try {
      if (key==='quick') net.quick(options)
      else if (key==='create') net.create({...options,classic})
      else if (key==='join' || key==='watch') {
        const value = codeInput.value.trim().toUpperCase()
        if (!/^[A-Z0-9]{6}$/.test(value)) {
          codeInput.focus()
          msg('Enter a six-character room code.')
          return
        }
        net.join(value,user,key==='watch')
      }
    } catch (err) {
      home()
      msg(message(err))
    }
  }
  inside.addEventListener('click',event=>{
    const key = (event.target as Element).closest<HTMLButtonElement>('button[data-online]')?.dataset.online
    if (!key) return
    event.stopPropagation()
    start(key)
  })
  codeInput.addEventListener('keydown',event=>{
    if (event.key==='Enter') {
      event.preventDefault()
      start(watch?'watch':'join')
    }
  })
}
