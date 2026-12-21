import type {Match} from './sim'
import {timingWindow} from './sim'
import {project} from './world'
import {drills,checkDrill} from './drills'
import {cfg,save} from './data'
import {icon,btn,ib} from './ui'
import {isTouch} from './controls'
import './hud.css'

let hud:HTMLElement,complete=false,lastEvent=0,captionUntil=0,lastShot=-1,history:number[]=[]
let elements:Record<string,HTMLElement>
const write=(id:string,value:string)=>{
  const el=elements[id]
  if(el&&el.textContent!==value)el.textContent=value
}
const clock=(seconds:number)=>Math.floor(Math.ceil(seconds)/60)+':'+String(Math.ceil(seconds)%60).padStart(2,'0')
const ms=(offset:number)=>(offset>0?'+':'')+offset
const key=(k:string)=>cfg.keys[k]?.replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift').replace('ShiftRight','Shift')
function hint(s:Match,seat:number){
  if(seat<0)return 'Spectating'
  if(s.team!==s.players[seat].team)return key('sprint')+'  Jockey     '+key('j')+'  Tackle     '+key('shoot')+'  Poke'
  if(!s.cleared)return 'Carry the ball back over the dashed line'
  if(s.ball.owner!==seat)return s.ball.owner<0?'Chase the loose ball':key('pass')+'  Call for a pass'
  return key('shoot')+'  Hold to shoot   ·   Tap to fake     '+(s.size>1?key('pass')+'  Pass     ':'')+key('j')+'  Feint     '+key('k')+'  Cutback     '+key('l')+'  Burst'
}

export function mountHUD(s:Match,seat:number,online:boolean,drill:number){
  const overlay=document.getElementById('overlay')!
  const t=s.players[seat]?.team
  complete=false
  lastEvent=s.eventId
  captionUntil=0
  lastShot=-1
  history=[]
  const d=drills[drill]
  const team=(n:number)=>n===t?(s.size===1?'YOU':'TEAM'):online||seat<0?(n?'B':'A'):'CPU'
  const score=`<div class="bs-score">
    <div id="team0">${team(0)}<b id="score0"></b></div>
    <strong id="gameClock"></strong>
    <div id="team1"><b id="score1"></b>${team(1)}</div>
    <span id="shotClock"></span>
  </div>`
  const training=`<div class="bs-practice">${icon(d?'GraduationCap':'Target',20)}
    <strong>${d?'Drill '+(drill+1)+' / '+drills.length:'Practice'}</strong>
    <span id="shotCount"></span>
  </div>`
  overlay.innerHTML=`<section class="bs-hud">
    <div class="bs-top">
      ${s.practice?training:score}
      <div class="bs-events">${online?'<span id="ping"></span>':''}
        ${s.practice?ib('reset','RotateCcw','Reset ball'):''}
        ${ib('camera','Camera','Switch camera (V)')}${ib('pause','Pause','Pause (Esc)')}
      </div>
    </div>
    ${s.practice?'<div id="history"></div>':''}
    <div id="marker" hidden>
      <span id="you">YOU</span><span id="placed"></span>
      <div id="charge" hidden><div id="power"></div><div id="targetZone"></div><div id="needle"></div></div>
      <div id="timing" role="status"></div>
    </div>
    ${seat<0?'':'<div id="energy"><span>Stamina</span><div><i id="energyFill"></i></div></div>'}
    <div id="playCaption" role="status"></div>
    <div id="bigCall" role="status"></div>
    <div id="touch"></div>
    ${d?`<div id="drillTip"><strong>${d.label}</strong><span id="lesson"></span></div>`:''}
    <div id="hint" ${d?'hidden':''}></div>
  </section>`
  hud=overlay.querySelector('.bs-hud')!
  elements=Object.fromEntries(Array.from(hud.querySelectorAll<HTMLElement>('[id]'),e=>[e.id,e]))
  if(d)write('lesson',d.description.replace(/\s*\((Space|Shift|J|K|L|E)\)/g,(_,k:string)=>isTouch()?'':' ('+key(({Space:'shoot',Shift:'sprint',J:'j',K:'k',L:'l',E:'pass'} as Record<string,string>)[k])+')'))
  updateHUD(s,seat,0,drill)
}

export function updateHUD(s:Match,seat:number,ping:number,drill:number){
  if(!hud?.isConnected)return
  const me=s.players[seat]
  if(s.practice)write('shotCount',(s.stats[seat]?.shots||0)+(s.stats[seat]?.shots===1?' shot':' shots'))
  else {
    for(const i of [0,1]){
      write('score'+i,String(s.scores[i]))
      elements['team'+i].classList.toggle('with-ball',s.team===i)
    }
    write('gameClock',s.overtime?'OT '+s.overtime:clock(s.time))
    write('shotClock',s.classic&&!s.overtime?'':String(Math.ceil(s.clock)))
    elements.shotClock.classList.toggle('urgent',s.clock<=3)
  }
  write('ping',ping>0?Math.round(ping)+' ms':'Online')
  write('hint',hint(s,seat))
  if(s.eventId!==lastEvent){
    lastEvent=s.eventId
    captionUntil=s.elapsed+1.15
  }
  const notice=!s.cleared?(me?.team===s.team?'Clear the line ↓':'Defend the line'):
    cfg.captions&&s.elapsed<captionUntil&&!['PERFECT','LATE','EARLY'].includes(s.message)?s.message:''
  write('playCaption',s.phase==='live'?notice:'')
  const announcement=s.phase==='countdown'?String(Math.max(1,Math.ceil(s.phaseTime))):
    s.phase==='goal'?'Goal!':s.phase==='turnover'?s.message:s.phase==='shot'?'Last shot':''
  write('bigCall',announcement)
  if(!me)return
  elements.energyFill.style.transform='scaleX('+me.stamina+')'
  const [sx,sy]=project(me.x,2.02,me.z)
  const marker=elements.marker
  marker.hidden=s.phase==='final'||!Number.isFinite(sx)||!Number.isFinite(sy)
  marker.style.transform='translate3d('+Math.round(Math.min(innerWidth-25,Math.max(24,sx)))+'px,'+Math.round(Math.max(80,sy-(cfg.cam===2?17:0)))+'px,0)'
  const charging=me.charge>0&&s.ball.owner===seat
  elements.charge.hidden=!charging
  if(charging){
    const center=.43/.7*100,half=timingWindow(me.pressure)/.7*100
    const pct=Math.min(100,me.charge/.7*100)+'%'
    elements.charge.style.left=sx>innerWidth-90?'-58px':'40px'
    elements.power.style.height=pct
    elements.needle.style.bottom=pct
    elements.targetZone.style.bottom=(center-half)+'%'
    elements.targetZone.style.height=2*half+'%'
  }
  const fb=s.feedback
  const timed=fb.index===seat
  if(s.practice&&timed&&lastShot!==fb.at){
    lastShot=fb.at
    history=[...history,fb.ms].slice(-5)
    write('history','Release   '+history.map(ms).join('   ')+' ms')
  }
  write('timing',timed&&!charging&&s.elapsed-fb.at<1.18?fb.timing+'  '+ms(fb.ms)+' ms':'')
  elements.timing.classList.toggle('good',fb.timing==='PERFECT')
  if(!complete&&drill>=0&&checkDrill(drill,s)){
    complete=true
    if(!cfg.drills.includes(drill)){cfg.drills.push(drill);save()}
    const last=drill===drills.length-1
    elements.drillTip.innerHTML='<strong>'+icon('Check',17)+' '+drills[drill].label+' complete</strong>'+
      btn(last?'home':'nextDrill',(last?'Finish':'Next drill')+icon('ChevronRight',17))
    elements.drillTip.classList.add('passed')
  }
}

