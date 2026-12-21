import {cfg,players,save} from './data'
import {kits} from './athlete'
import {shell,icon,$} from './ui'
import {setup} from './world'
import './locker.css'

const attributes=['Pace','Control','Finish','Defense','Stamina']
const bootColors=['#fa5119','#bcfe28','#dbfaff','#221630']
const ballColors=[['#fffaf5','#101127'],['#ffde18','#233373'],['#ff6b38','#211e31']]
const dots=(n:number)=>'<span class="lk-meter">'+[1,2,3,4,5].map(i=>'<i class="'+(i<=n?'filled':'')+'"></i>').join('')+'</span>'
function choice(action:string,selected:boolean,body:string,label=''){
  return `<button data-lock="${action}" aria-pressed="${selected}" ${label?'aria-label="'+label+'" title="'+label+'"':''}>${body}</button>`
}
function shirt(i:number) {
  const [fill,trim]=kits[i]
  return `<svg aria-hidden="true" viewBox="0 0 52 45" width="50" height="43">
    <path fill="${fill}" d="M18 2Q26 9 34 2L44 6 51 19 42 24 39 18 39 43H13V18L10 24 1 19 8 6Z"/>
    <path stroke="${trim}" stroke-width="2.5" fill="none" d="M17 3Q26 14 35 3M2 17 11 22M41 22 50 17M15 18V41M37 18V41"/>
    <text text-anchor="middle" x="26" y="31" fill="${trim}" font-weight="900" font-family="Arial" font-size="15">${cfg.number}</text>
  </svg>`
}

export function locker(){
  shell('Locker','<div class="lk"></div>','home',true)
  const inside=$('inside')
  const mount=inside.querySelector<HTMLElement>('.lk')!
  const panel=inside.closest<HTMLElement>('.panel')!
  const current=()=>cfg.custom.length?cfg.custom:players[cfg.build].stats
  let draft=current().slice(),tab=0
  function roster() {
    const p=players[cfg.build]
    return `<div class="lk-grid">${players.map((v,i)=>choice('player-'+i,i===cfg.build,
      `<span><b>${v.alias}</b><small>${v.style}</small></span>${i===cfg.build?icon('Check',18):'<em>'+v.num+'</em>'}`,v.name+' · '+v.style)).join('')}</div>
      <div class="lk-heading"><strong>${p.name}</strong><small>${p.foot} foot</small></div>
      ${current().map((v,i)=>`<div class="lk-stat"><span>${attributes[i]}</span>${dots(v)}<b>${v}</b></div>`).join('')}
      ${cfg.custom.length?'<small class="lk-notice">Custom stats · CPU and training only</small>':''}`
  }
  function gear() {
    return `<div class="lk-heading"><strong>Shirt number</strong>
      <div class="lk-number">
        <button data-lock="previous" aria-label="Previous number">${icon('Minus',17)}</button>
        <input type="text" aria-label="Shirt number" inputmode="numeric" maxlength="2" value="${cfg.number}" />
        <button data-lock="next" aria-label="Next number">${icon('Plus',17)}</button>
      </div></div>
      <div class="lk-caption">Kit</div>
      <div class="lk-row">${['Sun','Lagoon','Ivory','Iris'].map((s,i)=>choice('kit-'+i,cfg.kit===i,shirt(i),s+' kit')).join('')}</div>
      <div class="lk-caption">Boots</div>
      <div class="lk-row">${['Fire','Lime','Ice','Ink'].map((s,i)=>choice('boots-'+i,cfg.boots===i,
        `<i class="lk-color" style="background:${bootColors[i]}"></i>${s}`)).join('')}</div>
      <div class="lk-caption">Ball</div>
      <div class="lk-row">${['Classic','Solar','Flame'].map((s,i)=>choice('ball-'+i,cfg.ball===i,
        `<i class="lk-color lk-ball" style="background:${ballColors[i][0]};color:${ballColors[i][1]}"></i>${s}`)).join('')}</div>
      <div class="lk-caption">Accessories</div>
      <div class="lk-row">${choice('band',cfg.band,'Headband'+icon(cfg.band?'Check':'Plus',16))}${choice('sleeve',cfg.sleeve,'Arm sleeve'+icon(cfg.sleeve?'Check':'Plus',16))}</div>`
  }
  function build() {
    const free=16-draft.reduce((a,b)=>a+b,0)
    return `<div class="lk-heading"><strong>${players[cfg.build].name}</strong><small aria-live="polite">${free?free+' to spend':cfg.custom.length?'Custom · 16 / 16':'Preset · 16 / 16'}</small></div>
      <p>Take a point from one skill and give it to another. Your build saves when all 16 points are used.</p>
      ${draft.map((n,i)=>`<div class="lk-stat edit"><span>${attributes[i]}</span>${dots(n)}
        <button data-lock="minus-${i}" aria-label="Decrease ${attributes[i]}" ${n<=1?'disabled':''}>${icon('Minus',16)}</button>
        <b>${n}</b><button data-lock="plus-${i}" aria-label="Increase ${attributes[i]}" ${!free||n===5?'disabled':''}>${icon('Plus',16)}</button>
        </div>`).join('')}
      <div class="lk-heading"><small>CPU and training only</small><button data-lock="reset">${icon('RotateCcw',15)}Reset stats</button></div>`
  }
  function draw(focus='') {
    const y=panel.scrollTop
    mount.innerHTML=`<div class="lk-tabs">${['Players','Gear','Stats'].map((s,i)=>choice('tab-'+i,i===tab,s)).join('')}</div>`+[roster,gear,build][tab]()
    panel.scrollTop=y
    if(focus)mount.querySelector<HTMLButtonElement>('[data-lock="'+focus+'"]')?.focus({preventScroll:true})
  }
  function commit(focus:string){
    save()
    setup()
    draw(focus)
  }
  inside.addEventListener('click',e=>{
    const key=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-lock]')?.dataset.lock
    if(!key)return
    const [op,value]=key.split('-'), i=Number(value)
    switch(op){
      case 'tab':tab=i;panel.scrollTop=0;draw(key);return
      case 'player':
        if(i===cfg.build)return
        cfg.build=i;cfg.number=players[i].num;cfg.custom=[];draft=current().slice()
        break
      case 'kit':case 'boots':case 'ball':cfg[op]=i;break
      case 'band':case 'sleeve':cfg[op]=!cfg[op];break
      case 'previous':case 'next':cfg.number=(cfg.number+(op==='next'?1:99))%100;break
      case 'minus':case 'plus':
        draft[i]+=op==='minus'?-1:1
        if(draft.reduce((a,b)=>a+b,0)!==16){draw(key);return}
        cfg.custom=draft.every((n,k)=>n===players[cfg.build].stats[k])?[]:draft.slice()
        break
      case 'reset':cfg.custom=[];draft=current().slice();break
      default:return
    }
    commit(key)
  })
  inside.addEventListener('input',e=>{
    const el=e.target
    if(!(el instanceof HTMLInputElement))return
    el.value=el.value.replace(/\D/g,'').slice(0,2)
    if(!el.value)return
    cfg.number=Number(el.value)
    save()
    setup()
    mount.querySelectorAll('svg text').forEach(t=>t.textContent=String(cfg.number))
  })
  inside.addEventListener('focusout',e=>{
    if(e.target instanceof HTMLInputElement)e.target.value=String(cfg.number)
  })
  inside.addEventListener('keydown',e=>{
    if(e.key==='Enter' && e.target instanceof HTMLInputElement)e.target.blur()
  })
  draw()
}

