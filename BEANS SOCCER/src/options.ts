import {cfg,keys,labels,cams,save} from './data'
import {drills} from './drills'
import {wake} from './audio'
import {isTouch,touchActions,touchLayout,saveLayout,touchLabels} from './controls'
import './options.css'

const keyName=(code:string)=>code.replace(/^(Key|Digit)/,'').replace('ShiftLeft','L Shift').replace('ShiftRight','R Shift')
type Page='learn'|'settings'|'controls'

export function options(page:Page,container:HTMLElement,navigate:(page:string)=>void,start:(index:number)=>void){
  const panel=document.createElement('section')
  panel.className='bs-options'
  container.append(panel)
  const go=(dest:Page,title:string)=>'<button type="button" data-dest="'+dest+'">'+title+' <span>›</span></button>'
  if(page==='learn'){
    const done=drills.filter((_,i)=>cfg.drills.includes(i)).length
    panel.innerHTML=`
      <div class="opt-actions"><button type="button" class="opt-primary" data-drill="-1">Free training <span>▶</span></button>${go('controls','Controls')}</div>
      <h3>Street rules</h3>
      <p>Both sides attack the same goal. Win a tackle? Carry the ball back over the clear line before shooting. Rebounds stay live. Score and you start again.</p>
      <p>In 1v1, go for three goals in three minutes. You have 12 seconds per attack. The keeper can save a perfect shot, so aim for a corner.</p>
      <h3>Skill drills <small>${done} / ${drills.length} complete</small></h3>
      <div class="opt-drills">${drills.map((d,i)=>`
        <button type="button" data-drill="${i}">
          <b>${String(i+1).padStart(2,'0')}</b>${d.label}<span aria-label="${cfg.drills.includes(i)?'Completed':'Play'}">${cfg.drills.includes(i)?'✓':'›'}</span>
        </button>`).join('')}</div>`
    panel.querySelectorAll<HTMLButtonElement>('[data-drill]').forEach(b=>b.onclick=()=>start(Number(b.dataset.drill)))
  }
  if(page==='settings'){
    function toggle(id:'fx'|'ambient'|'motion'|'captions',name:string){
      return `<label><span>${name}</span><input type="checkbox" role="switch" data-toggle="${id}" ${cfg[id]?'checked':''}></label>`
    }
    function slider(id:'assist'|'sensitivity',name:string,min:number,max:number){
      return `<label class="opt-level"><span>${name}</span><input type="range" data-range="${id}" min="${min}" max="${max}" step="0.05" value="${cfg[id]}"><output>${Math.round(cfg[id]*100)}%</output></label>`
    }
    panel.innerHTML=`<h3>Game view</h3>
      <label><span>Camera</span><select>${cams.map((c,i)=>`<option value="${i}" ${i===cfg.cam?'selected':''}>${c}</option>`).join('')}</select></label>
      ${toggle('motion','Camera motion')}${toggle('captions','Match captions')}
      <h3>Controls</h3>
      ${slider('assist','Aim assist',0,1)}${slider('sensitivity','Stick sensitivity',.5,1.75)}
      <h3>Audio</h3>
      ${toggle('fx','Sound effects')}${toggle('ambient','Arena ambience')}
      <div class="opt-actions opt-foot">${go('controls','Controls')}${go('learn','Learn to play')}</div>`
    const cam=panel.querySelector('select')!
    cam.onchange=()=>{cfg.cam=Number(cam.value);save()}
    panel.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach(t=>t.onchange=()=>{
      const id=t.dataset.toggle as 'fx'|'ambient'|'motion'|'captions'
      cfg[id]=t.checked
      save()
      if(id==='fx'||id==='ambient')wake()
    })
    panel.querySelectorAll<HTMLInputElement>('[data-range]').forEach(r=>r.oninput=()=>{
      cfg[r.dataset.range as 'assist'|'sensitivity']=r.valueAsNumber
      r.nextElementSibling!.textContent=Math.round(r.valueAsNumber*100)+'%'
      save()
    })
  }
  if(page==='controls'){
    panel.innerHTML=`<div class="opt-tabs">${['Keyboard','Touch','Gamepad'].map(name=>'<button type="button">'+name+'</button>').join('')}</div>
      <div class="opt-bindings"></div>
      <div class="opt-actions opt-foot">${go('learn','Learn to play')}${go('settings','Settings')}</div>`
    const content=panel.querySelector<HTMLElement>('.opt-bindings')!
    const tabs=Array.from(panel.querySelectorAll<HTMLButtonElement>('.opt-tabs button'))
    function select(index:number){
      tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)))
      if(index===0)keyboard(content)
      if(index===1)touch(content)
      if(index===2){
        const mapping=[['Move / aim','Left / right stick'],['Shoot / fake','A'],['Pass / through ball','B'],['Feint / tackle','X'],['Placed shot','Y'],['Cutback / burst','LB / RB'],['Skill / sprint','LT / RT'],['Camera / pause','View / Start']]
        content.innerHTML='<p>Use a standard gamepad. Tap A to fake or hold and release in the target zone to shoot.</p>'+
          mapping.map(([action,button])=>'<div class="opt-map">'+action+'<kbd>'+button+'</kbd></div>').join('')
      }
    }
    tabs.forEach((btn,i)=>btn.onclick=()=>select(i))
    select(isTouch()?1:0)
  }
  panel.querySelectorAll<HTMLButtonElement>('[data-dest]').forEach(b=>b.onclick=()=>navigate(b.dataset.dest!))
}

function keyboard(content:HTMLElement){
  content.innerHTML=`<p>Tap shoot to fake. Hold and release in the target zone to shoot. Hold pass for a through ball.</p>
    <p>Arrow keys also move. V switches the camera. Esc pauses.</p>
    <div class="opt-keyhead"><strong>Choose a key to rebind</strong><button type="button">Reset keys</button></div>
    <div class="opt-remap">${Object.entries(labels).map(([id,name])=>`<button type="button" data-key="${id}">${name}<kbd></kbd></button>`).join('')}</div>
    <p role="status"></p>`
  const status=content.querySelector<HTMLElement>('[role=status]')!
  const buttons=Array.from(content.querySelectorAll<HTMLButtonElement>('[data-key]'))
  const update=()=>buttons.forEach(b=>b.querySelector('kbd')!.textContent=keyName(cfg.keys[b.dataset.key!]))
  update()
  content.querySelector<HTMLButtonElement>('.opt-keyhead button')!.onclick=()=>{
    cfg.keys={...keys}
    save()
    update()
    status.textContent='Default keys restored.'
  }
  buttons.forEach(b=>{
    const id=b.dataset.key!
    let listening=false
    b.onclick=()=>{
      b.focus()
      listening=true
      b.querySelector('kbd')!.textContent='…'
      status.textContent='Press a new key for '+labels[id]+'. Press Esc to cancel.'
    }
    b.onblur=()=>{if(listening){listening=false;update();status.textContent=''}}
    b.onkeydown=e=>{
      if(!listening||e.code==='Tab')return
      e.preventDefault()
      e.stopPropagation()
      if(e.code==='Escape'){b.blur();return}
      if(e.ctrlKey||e.altKey||e.metaKey||!/^(Key[A-Z]|Digit\d|ShiftLeft|ShiftRight|Space)$/.test(e.code)||e.code==='KeyV'){
        status.textContent='Choose a letter other than V, a number, Shift or Space.'
        return
      }
      const other=Object.keys(cfg.keys).find(k=>cfg.keys[k]===e.code)
      const next={...cfg.keys}
      if(other)next[other]=cfg.keys[id]
      next[id]=e.code
      cfg.keys=next
      listening=false
      save()
      update()
      status.textContent=labels[id]+' now uses '+keyName(e.code)+(other&&other!==id?'. '+labels[other]+' now uses '+keyName(next[other]):'')+'.'
    }
  })
}

function touch(content:HTMLElement){
  content.innerHTML=`<p>Drag anywhere on the left to move. Hold Shoot, steer toward a corner, then release in the marked zone. Tap to fake. Use Feint to tackle when defending.</p>
    <div class="opt-keyhead"><strong>Swap touch buttons</strong><button type="button">Reset layout</button></div>
    <div class="opt-touchmap">${touchActions.map((slot,i)=>`<label><span>${touchLabels[slot]} slot</span><select data-slot="${i}">${touchActions.map(a=>`<option value="${a}">${labels[a]}</option>`).join('')}</select></label>`).join('')}</div>`
  const selects=Array.from(content.querySelectorAll<HTMLSelectElement>('select'))
  const paint=()=>selects.forEach((s,i)=>s.value=touchLayout[i])
  paint()
  selects.forEach((s,i)=>s.onchange=()=>{
    const next=touchLayout.indexOf(s.value as typeof touchLayout[number])
    ;[touchLayout[next],touchLayout[i]]=[touchLayout[i],touchLayout[next]]
    saveLayout()
    paint()
  })
  content.querySelector<HTMLButtonElement>('button')!.onclick=()=>{
    touchLayout.splice(0,touchLayout.length,...touchActions)
    saveLayout()
    paint()
  }
}

