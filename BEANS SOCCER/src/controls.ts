import {cfg,keys} from './data'
import type {Input} from './sim'
import './touch.css'

type Action = 'shoot'|'pass'|'sprint'|'j'|'k'|'l'|'c'|'placed'
const keyboard = new Set<string>()
const pulse = new Set<string>()
const pointers = new Map<number,Action>()
const arrows:Record<string,string>={ArrowUp:'up',ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down'}
export const touchLabels:Record<Action,string>={
  shoot:'Shoot',pass:'Pass',j:'Feint',k:'Cut',l:'Burst',c:'Skill',placed:'Place',sprint:'Run'
}
export const touchActions=Object.keys(touchLabels) as Action[]
const saved=localStorage.getItem('beans.touch')?.split(',') as Action[]|undefined
export const touchLayout=saved?.length===touchActions.length&&touchActions.every(k=>saved.includes(k))?saved:[...touchActions]
export function saveLayout(){localStorage.setItem('beans.touch',touchLayout.join(','))}
let pause:()=>void, switchCam:()=>void, active=false, bound=false, placed=false
let lastButtons=0, stick=-1, sx=0, sz=0, x=0, z=0
let pad:HTMLElement|null=null, knob:HTMLElement|null=null

export const isTouch=()=>matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0&&matchMedia('(hover: none)').matches
function paintMode(){
  const indicator=document.getElementById('placed')
  if(indicator)indicator.textContent=placed?'PLACED':''
  document.querySelector('#touch [data-act="placed"]')?.setAttribute('aria-pressed',String(placed))
}
function toggleMode(){placed=!placed;paintMode()}
function release(){
  keyboard.clear()
  pulse.clear()
  pointers.clear()
  stick=-1
  x=z=0
  if(pad)pad.style.cssText=''
  if(knob)knob.style.transform=''
  document.querySelectorAll('#touch .held').forEach(button=>button.classList.remove('held'))
}
export function resetControls(){
  release()
  active=placed=false
  paintMode()
}
function key(e:KeyboardEvent){
  if(!active||e.ctrlKey||e.metaKey||e.altKey||(e.target instanceof HTMLElement&&e.target.matches('input,textarea,select,[contenteditable]')))return
  const action=Object.keys(keys).find(a=>cfg.keys[a]===e.code)??arrows[e.code]
  if(!action&&e.code!=='Escape'&&e.code!=='KeyV')return
  e.preventDefault()
  if(e.type==='keyup'){
    keyboard.delete(e.code)
    return
  }
  if(e.repeat)return
  if(e.code==='Escape'){release();pause();return}
  if(!action&&e.code==='KeyV'){switchCam();return}
  if(action==='placed'){toggleMode();return}
  keyboard.add(e.code)
  if(action)pulse.add(action)
}
function stickMove(e:PointerEvent){
  if(e.pointerId!==stick)return
  const dx=e.clientX-sx,dz=e.clientY-sz
  const radius=(pad?.offsetWidth||110)*.37
  const length=Math.max(radius,Math.hypot(dx,dz))
  x=dx/length;z=dz/length
  if(knob)knob.style.transform='translate('+x*radius+'px,'+z*radius+'px)'
}
function touchControls(root:HTMLElement){
  root.innerHTML='<div class="move-zone"><div class="stick-pad"><i></i></div></div>'+
    '<div class="right-pad">'+touchActions.map((slot,i)=>
      '<button type="button" data-slot="'+slot+'" data-act="'+touchLayout[i]+'">'+touchLabels[touchLayout[i]]+'</button>').join('')+'</div>'
  pad=root.querySelector('.stick-pad')
  knob=pad!.querySelector('i')
  const zone=root.querySelector<HTMLElement>('.move-zone')!
  zone.onpointerdown=e=>{
    if(!active||stick!==-1)return
    e.preventDefault()
    zone.setPointerCapture(e.pointerId)
    stick=e.pointerId
    sx=e.clientX;sz=e.clientY
    const bounds=zone.getBoundingClientRect()
    pad!.style.left=(sx-bounds.left)+'px'
    pad!.style.top=(sz-bounds.top)+'px'
    pad!.style.opacity='1'
  }
  zone.onpointermove=stickMove
  zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{
    if(stick!==e.pointerId)return
    x=z=0
    stick=-1
    pad!.style.cssText=''
    knob!.style.transform=''
  }
  root.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{
    const name=button.dataset.act as Action
    button.onpointerdown=e=>{
      if(!active)return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      if(name==='placed'){toggleMode();return}
      pointers.set(e.pointerId,name)
      pulse.add(name)
      button.classList.add('held')
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
      pointers.delete(e.pointerId)
      button.classList.remove('held')
    }
  })
  root.oncontextmenu=e=>e.preventDefault()
}

export function bindControls(onPause:()=>void,onCam:()=>void){
  release()
  active=true
  pause=onPause
  switchCam=onCam
  if(!bound){
    bound=true
    window.addEventListener('keydown',key)
    window.addEventListener('keyup',key)
    window.addEventListener('blur',release)
    document.addEventListener('visibilitychange',release)
  }
  const root=document.getElementById('touch')
  if(root&&isTouch()){
    root.classList.add('on-touch')
    touchControls(root)
    const hint=document.getElementById('hint')
    if(hint)hint.style.display='none'
  }
  paintMode()
}

export function readInput():Input{
  const neutral:Input={x:0,z:0,shoot:false,pass:false,j:false,k:false,l:false,c:false,sprint:false,placed:false,assist:cfg.assist}
  if(!active||document.hidden)return neutral
  const controller=navigator.getGamepads?.()?.find(p=>p?.connected)
  const btn=(i:number)=>!!controller?.buttons[i]?.pressed
  const buttons=+btn(3)+2*(+btn(8))+4*(+btn(9))
  const pressed=buttons&~lastButtons
  lastButtons=buttons
  if(pressed&4){release();pause();return neutral}
  if(pressed&1)toggleMode()
  if(pressed&2)switchCam()
  const held=(name:string)=>keyboard.has(cfg.keys[name])||pulse.has(name)||
    Array.from(pointers.values()).includes(name as Action)
  const ax=(i:number)=>{
    const a=controller?.axes[i]??0
    return Math.sign(a)*Math.max(0,(Math.abs(a)-.15)/.85)
  }
  const horizontal=+held('right')-+held('left')+(+keyboard.has('ArrowRight'))-(+keyboard.has('ArrowLeft'))+(+btn(15))-(+btn(14))
  const vertical=+held('down')-+held('up')+(+keyboard.has('ArrowDown'))-(+keyboard.has('ArrowUp'))+(+btn(13))-(+btn(12))
  const dx=horizontal||((x||ax(0))*cfg.sensitivity)
  const dz=vertical||((z||ax(1))*cfg.sensitivity)
  const length=Math.max(1,Math.hypot(dx,dz))
  const input:Input={
    x:dx/length,z:dz/length,shoot:held('shoot')||btn(0),pass:held('pass')||btn(1),
    j:held('j')||btn(2),k:held('k')||btn(4),l:held('l')||btn(5),
    c:held('c')||btn(6),sprint:held('sprint')||btn(7),
    placed,assist:cfg.assist
  }
  if(ax(2))input.aim=ax(2)
  pulse.clear()
  return input
}

