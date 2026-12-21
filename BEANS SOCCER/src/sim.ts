// Deterministic match simulation shared by the offline client and the room server.
export type Input = {
  x: number, z: number, shoot: boolean, pass: boolean, sprint: boolean,
  j: boolean, k: boolean, l: boolean, c: boolean, placed: boolean,
  aim?: number, assist?: number
}
export type Options = {
  size:number, difficulty:number, practice:boolean, roster:number[],
  seed?:number, classic?:boolean, upgrades?:number[], target?:number,
  duration?:number, possession?:number, builds?:number[][]
}

type Point = {x:number, z:number}
type Phase = 'countdown'|'live'|'shot'|'goal'|'turnover'|'final'
type Keeper = Point & {
  mode:'set'|'step'|'dive'|'parry'|'claim'|'recover', lean:number,
  vx:number, side:number, wait:number
}
type Player = Point & {
  vx:number, vz:number, dx:number, dz:number, team:number, stamina:number,
  charge:number, pressure:number, move:string, moveTime:number, build:number,
  receiver:number, skills:number[], old:number, hold:number, wait:number,
  cooldown:number, intent:number, call:number, foot:number
}
export type Match = {
  size:number, difficulty:number, practice:boolean, classic:boolean,
  halfW:number, halfL:number, goalW:number, clearZ:number, phase:Phase,
  phaseTime:number, time:number, scores:[number,number], team:number,
  clock:number, cleared:boolean, players:Player[], keeper:Keeper, keeper2:Keeper|null,
  ball:Point & {
    y:number, vx:number, vy:number, vz:number, owner:number, last:number,
    spin:number, shot:boolean, age:number, kind:'controlled'|'free'|'flight'|'held',
    from:number
  },
  message:string, eventId:number, seed:number, elapsed:number, target:number, limit:number,
  stats:{shots:number,goals:number,passes:number,steals:number,saves:number}[],
  feedback:{index:number,timing:'EARLY'|'PERFECT'|'LATE',ms:number,at:number},
  overtime:number, second:boolean, next:number, stop:boolean
}

export const profiles = [
  [3,5,3,2,3], [5,3,3,2,3], [2,4,5,2,3],
  [3,3,2,5,3], [2,3,3,4,4], [3,3,3,3,4]
]
const R = .11, H = 2.2
const clamp = (v:number, a:number, b:number) => Math.max(a,Math.min(b,v))
const distance = (p:Point,q:Point) => Math.hypot(p.x-q.x,p.z-q.z)
const side = (s:Match,team:number) => s.classic && team===1 ? 1 : -1
const dir = (x:number,z:number) => {
  const d = Math.hypot(x,z) || 1
  return {x:x/d,z:z/d}
}
const random = (s:Match) => (s.seed = (Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296
export const timingWindow = (pressure:number) => .10 - .06 * clamp(pressure,0,1)
const idle:Input = {x:0,z:0,j:false,k:false,l:false,c:false,shoot:false,pass:false,sprint:false,placed:false}
function keeper(half:number,side:number):Keeper {
  return {x:0,z:side*(half-.85),vx:0,side,mode:'set',lean:0,wait:0}
}
function event(s:Match,message:string) {
  s.message=message
  s.eventId++
}

export function createMatch(o:Options):Match {
  const n=clamp(Math.round(o.size),1,5)
  const h=[0,13,15,18,19,21][n]
  const players:Player[]=Array.from({length:n*2},(_,i)=>{
    const build=clamp(Math.floor(o.roster?.[i]??i%6),0,5)
    const skills=[...(o.builds?.[i]??profiles[build])]
    const level=clamp(o.upgrades?.[i]||0,0,20)
    skills[4]+=level*.14
    skills[1]+=level*.10
    skills[3]+=level*.06
    return {
      x:0,z:0,vx:0,vz:0,dx:0,dz:-1,team:i<n?0:1,stamina:1,
      charge:0,pressure:0,move:'',moveTime:0,build,receiver:-1,skills,
      old:0,hold:0,wait:0,cooldown:0,intent:0,call:0,foot:build===1||build===2?-1:1
    }
  })
  const s:Match={
    players,size:n,difficulty:clamp(o.difficulty,1,10),practice:o.practice,
    classic:!!o.classic,halfW:[0,9,10.5,12.5,14,15][n],halfL:h,goalW:5.6,
    clearZ:h*.02,phase:'countdown',phaseTime:2.5,time:o.duration??60*Math.min(n+2,5),
    scores:[0,0],team:0,clock:0,cleared:true,keeper:keeper(h,-1),
    keeper2:o.classic?keeper(h,1):null,
    ball:{x:0,y:R,z:0,vx:0,vy:0,vz:0,owner:0,last:0,spin:0,shot:false,age:0,kind:'controlled',from:-1},
    message:'',eventId:0,seed:o.seed??12345,elapsed:0,target:o.target??Math.min(5,2+n),
    limit:o.possession??Math.min(20,8+4*n),
    stats:players.map(()=>({shots:0,goals:0,passes:0,steals:0,saves:0})),
    feedback:{index:-1,timing:'PERFECT',ms:0,at:-100},
    overtime:0,second:false,next:0,stop:false
  }
  restart(s,0)
  if(o.practice){s.phase='live';s.phaseTime=0}
  return s
}
function restart(s:Match,team:number){
  s.team=team
  s.clock=s.limit
  s.cleared=true
  s.keeper=keeper(s.halfL,-1)
  if(s.classic) s.keeper2=keeper(s.halfL,1)
  const d=side(s,team)
  s.players.forEach((p,i)=>{
    const a=p.team===team, k=i%s.size, flank=k%2?-1:1
    p.x=k?flank*s.halfW*(k>2?.32:.62):0
    p.z=s.classic?(a?-d*1.2:d*4)+(a?-d:d)*k:
      (a?(k===0?2.35:k>2?4:-1):(k===0?-2.65:k>2?-4:-5))
    if(s.practice&&!a)p.x=flank*(s.halfW-1)
    p.dx=p.vx=p.vz=p.charge=p.hold=p.wait=p.cooldown=p.pressure=p.moveTime=p.call=p.intent=0
    p.dz=a?d:-d
    p.move=''
    p.stamina=Math.min(1,p.stamina+.32)
    p.receiver=-1
    p.old=0
  })
  const starter=team*s.size
  const i=!s.practice&&!s.classic&&s.phase==='goal'&&s.players[s.ball.last]?.team===team?s.ball.last:starter
  if(i!==starter){
    const a=s.players[starter], b=s.players[i]
    const {x,z}=a
    a.x=b.x;a.z=b.z;b.x=x;b.z=z
  }
  Object.assign(s.ball,{x:0,y:R,z:s.players[i].z+.59*d,vx:0,vy:0,vz:0,
    owner:i,last:i,spin:0,shot:false,age:0,kind:'controlled',from:-1})
}

function finish(s:Match) {
  s.phase='final'
  s.phaseTime=0
  event(s,s.scores[0]===s.scores[1]?'Draw':'Full time')
}
function endPlay(s:Match,goal:boolean,reason:string) {
  if(s.phase!=='live'&&s.phase!=='shot')return
  if(goal){
    s.scores[s.team]++
    if(s.ball.last>=0&&s.players[s.ball.last]?.team===s.team)s.stats[s.ball.last].goals++
  }
  s.next=s.practice?0:goal&&!s.classic?s.team:1-s.team
  s.phase=goal?'goal':'turnover'
  s.phaseTime=s.practice?.78:goal?1.65:1.05
  s.ball.owner=-1
  s.ball.shot=false
  s.ball.vx=s.ball.vy=s.ball.vz=0
  s.players.forEach(p=>{p.vx=p.vz=p.charge=p.hold=0})
  event(s,reason)
  if(s.practice)return
  const tied=s.scores[0]===s.scores[1]
  if(s.overtime){
    if(s.second && (!tied||s.overtime>=3))s.stop=true
    else {
      if(s.second)s.overtime++
      s.second=!s.second
      s.next=s.second?1:0
    }
  }else if(s.scores[s.team]>=s.target)s.stop=true
  else if(s.time<=0){
    if(!tied)s.stop=true
    else{s.overtime=1;s.next=0}
  }
}
function possess(s:Match,i:number) {
  const b=s.ball,p=s.players[i]
  if(p.team!==s.team) {
    if(s.overtime){endPlay(s,false,'Turnover');return}
    s.team=p.team
    s.cleared=s.classic||(p.z>s.clearZ&&b.z>s.clearZ)
    s.clock=s.limit
    s.stats[i].steals++
    event(s,s.cleared?'Ball won':'Clear the line')
  }else if(b.from>=0 && b.from!==i){
    s.stats[b.from].passes++
    event(s,'Pass complete')
  }
  b.owner=b.last=i
  b.vx=b.vy=b.vz=b.age=b.spin=0
  b.shot=false
  b.kind='controlled'
  b.from=-1
  p.call=0
  p.wait=.33
}
function loose(s:Match,i:number,vx:number,vy:number,vz:number) {
  Object.assign(s.ball,{owner:-1,last:i,kind:vy>.1?'flight':'free',vx,vy,vz,age:0,spin:0,shot:false,from:-1})
}
function move(p:Player,name:string,duration:number,recovery:number,cost:number){
  p.move=name
  p.moveTime=duration
  p.cooldown=recovery
  p.stamina=Math.max(0,p.stamina-cost)
}

function receiver(s:Match,i:number,input:Input) {
  const p=s.players[i]
  let best=-Infinity,selected=-1
  s.players.forEach((q,j)=>{
    if(i===j||p.team!==q.team)return
    const n=dir(q.x-p.x,q.z-p.z)
    const score=3*(n.x*input.x+n.z*input.z)+.45*n.z*side(s,p.team)-.035*distance(q,p)+(q.call>0?1:0)
    if(score>best){selected=j;best=score}
  })
  return selected
}
function pass(s:Match,i:number,input:Input) {
  const p=s.players[i],q=s.players[p.receiver],b=s.ball
  const through=p.hold>.28
  const lead=through?.6:.18
  const n=q?dir(q.x+lead*q.vx-b.x,q.z+lead*q.vz+(through?1.4*side(s,p.team):0)-b.z):
    input.x||input.z?dir(input.x,input.z):dir(p.dx,p.dz)
  const speed=q?clamp(7+distance(q,b)*.44+(through?2.7:0),8,19):8
  loose(s,i,n.x*speed,.25,n.z*speed)
  b.from=i
  p.wait=.28
  move(p,through?'through':'pass',.28,.25,.025)
}
function shoot(s:Match,i:number,input:Input) {
  const p=s.players[i],b=s.ball,d=side(s,p.team)
  const delta=p.charge-.43, window=timingWindow(p.pressure)
  const quality=Math.abs(delta)<=window?'PERFECT':delta<0?'EARLY':'LATE'
  const error=Math.max(0,Math.abs(delta)-window)
  s.feedback={index:i,timing:quality,ms:Math.round(delta*1000),at:s.elapsed}
  s.stats[i].shots++
  const chip=input.c,placed=input.placed
  const wing=input.aim??(Math.abs(input.x)>.12?input.x:Math.abs(b.x)>.65?-Math.sign(b.x)*.70:p.foot*.45)
  const assist=clamp(input.assist??.7,0,1)
  const range=Math.max(.05,s.halfL-d*b.z)
  const drift=(p.vx*.045+Math.sign(p.x)*.05)*(1-assist)
  const scatter=(random(s)*2-1)*(.09+.045*(5-p.skills[2])+error*9+Math.max(0,range-11)*.04)
  const tx=clamp(wing,-1,1)*(s.goalW/2-.42+.32*(1-assist))+drift+scatter*(placed?.66:1)
  const n=dir(tx-b.x,d*range)
  const speed=clamp(19.5+.68*(p.skills[2]-3)+(placed?-2.8:0)-Math.max(-delta,0)*18+(chip?-4.5:0),10,23)
  const flight=Math.hypot(tx-b.x,range)/speed
  const height=(placed?.62:.92)+Math.max(0,delta-window)*12
  const vertical=clamp((height-R)/Math.max(.12,flight)+4.95*flight,1.35,7.8)
  const spin=placed?-p.foot*5.5:0
  loose(s,i,n.x*speed-spin*flight*.5,chip?7.6:vertical*(quality==='EARLY'?.50:1),n.z*speed)
  b.spin=spin
  b.shot=true
  p.wait=.33
  p.dx=n.x;p.dz=n.z
  move(p,chip?'chip':placed?'curl':'shoot',.38,.34,.04)
  event(s,quality)
}

function bot(s:Match,i:number,dt:number):Input{
  const p=s.players[i],b=s.ball,d=side(s,p.team),skill=s.difficulty/10
  const u={...idle}
  if(s.practice&&p.team===1)return u
  const own=b.owner===i,a=p.team===s.team,dist=distance(p,b)
  const wing=(i%s.size)%2?1:-1
  let x=b.x,z=b.z
  if(own){
    const depth=s.halfL-d*p.z
    if(!s.cleared){z=s.clearZ+1.5;x=p.x+(Math.abs(p.x)>s.halfW*.5?-Math.sign(p.x):wing)*1.8}
    else {
      x=wing*2.7+Math.sin(i*7+s.elapsed*1.4)*1.3
      z=d*(s.halfL-1)
      const marker=s.players.find(q=>q.team!==p.team&&(q.z-p.z)*d>-.1&&distance(q,p)<3.4)
      if(marker){
        const evade=Math.abs(p.x)>s.halfW-3.4?-Math.sign(p.x):p.x===marker.x?wing:Math.sign(p.x-marker.x)
        x=p.x+evade*3
        z=p.z+d*1.6
        if(distance(p,marker)<2.6&&p.cooldown<=0&&Math.abs(x)<s.halfW-.5&&!p.charge)u.j=true
      }
      if(p.charge>0 || (p.wait<=0 && (depth<5.3+skill*4.2 || (!s.classic&&s.clock<1.8)))) {
        u.j=false
        if(!p.charge) p.intent=(Math.abs(p.x)>1?-Math.sign(p.x):random(s)<.5?-1:1)*(.62+random(s)*.38)
        u.aim=p.intent
        u.shoot=p.charge<.43+(Math.abs(p.intent)-.81)*1.35*(1.12-skill)
        x=p.x;z=p.z
      }else if(s.size>1&&p.wait<=0&&p.cooldown<=0){
        const called=s.players.some(q=>q.team===p.team&&q.call>0)
        if(!u.j&&p.hold<=0&&(called||random(s)<dt*(.26+p.pressure*1.8))){
          u.pass=true
          if(called) {
            const q=s.players.find(q=>q.team===p.team&&q.call>0)!
            x=q.x;z=q.z
          }
        }
      }
    }
  }else{
    const nearest=!s.players.some(q=>q.team===p.team&&distance(q,b)<dist-.05)
    if(b.owner<0&&nearest){
      x+=b.vx*.12;z+=b.vz*.12
    }else if(a){
      x=(i%s.size===0?0:wing)*s.halfW*((i%s.size)>2?.32:.59)
      if(Math.abs(x-b.x)<2.6)x=x?-x*.6:s.halfW*.45
      z=clamp(b.z+(s.cleared?d*4:4)+(i%s.size)*.95,-s.halfL+2,s.halfL-2)
    }else if(nearest){
      const attack=side(s,s.team)
      const handler=s.players[b.owner]
      x+=clamp((handler?.vx||0)*skill*.16,-1,1)
      z+=attack*(.4+.38*(1-skill))
      if(dist<.88+skill*.37&&random(s)<dt*(.42+skill*3.3))u.j=true
    }else{
      const mark=s.players[(1-p.team)*s.size+i%s.size]
      x=mark.x*.75+b.x*.25
      z=mark.z+side(s,s.team)*1.4
    }
  }
  const n=dir(x-p.x,z-p.z)
  const pace=clamp(Math.hypot(x-p.x,z-p.z)*1.7,0,1)*(own?.78+.22*skill:.52+.45*skill)
  u.x=n.x*pace;u.z=n.z*pace
  u.sprint=p.stamina>.28&&(own||skill>.45&&dist>3)
  return u
}
function updatePlayer(s:Match,i:number,input:Input,dt:number){
  const p=s.players[i],own=s.ball.owner===i,defend=p.team!==s.team
  p.wait=Math.max(0,p.wait-dt)
  p.cooldown=Math.max(0,p.cooldown-dt)
  p.moveTime=Math.max(0,p.moveTime-dt)
  if(!p.moveTime)p.move=''
  p.call=Math.max(0,p.call-dt)
  const d=side(s,p.team)
  let pressure=0
  if(own)for(const q of s.players)if(q.team!==p.team){
    const a=dir(-p.x,d*s.halfL-p.z)
    const along=(q.x-p.x)*a.x+(q.z-p.z)*a.z
    if(along>.12)pressure=Math.max(pressure,clamp((3.25-distance(p,q))/2.1,0,1))
  }
  p.pressure+=(pressure-p.pressure)*Math.min(1,dt*10)
  const bits=+!!input.j+2*(+!!input.k)+4*(+!!input.l)+8*(+!!input.c)+16*(+!!input.pass)+32*(+!!input.shoot)
  const pressed=bits&~p.old
  p.old=bits
  const locked=s.phase!=='live'
  const running=input.sprint&&p.stamina>.025
  const n=dir(input.x,input.z)
  const stride=clamp(Math.hypot(input.x,input.z),0,1)
  const charging=p.charge>0||own&&input.shoot
  const speed=(4.55+.32*(p.skills[0]-3))*(running?(defend?1.32:1.52):1)*
    (charging?.39:p.move==='poke'?.3:1)*stride
  p.stamina=clamp(p.stamina+dt*(running&&stride>.1?-.135+Math.min(.07,p.skills[4]*.009):.115),0,1)
  if(!p.moveTime||!['cutback','feint','roulette','burst','stepover','elastico'].includes(p.move)){
    const accel=Math.min(1,dt*(10+p.skills[1]))
    p.vx+=(n.x*speed-p.vx)*accel
    p.vz+=(n.z*speed-p.vz)*accel
    const face=charging?dir(-p.x,d*s.halfL-p.z):defend&&running?dir(s.ball.x-p.x,s.ball.z-p.z):n
    if(face.x||face.z){p.dx=face.x;p.dz=face.z}
  }
  if(!own){p.charge=p.hold=0;p.receiver=-1}
  if(locked)return
  if(!own){
    if(!defend&&(pressed&16)){p.call=1.2;event(s,'Pass requested')}
    if(defend&&(pressed&33)&&p.cooldown<=0&&p.stamina>.04)move(p,'poke',.29,.68,.055)
    return
  }
  p.receiver=receiver(s,i,input)
  if((pressed&32||input.shoot&&p.move==='')&&p.cooldown<=0&&p.charge===0)p.charge=dt
  else if(p.charge>0){
    if(input.shoot)p.charge+=dt
    if(!input.shoot||p.charge>=.7){
      if(!s.cleared)event(s,'Clear the line')
      else if(p.charge<.135)move(p,'fake',.23,.16,.015)
      else shoot(s,i,input)
      p.charge=0
    }
  }
  if(p.charge||p.cooldown>0)return
  if(input.pass)p.hold+=dt
  if(p.hold>0&&(!input.pass||p.hold>.62)){
    pass(s,i,input);p.hold=0
  }else if((pressed&7||(pressed&8&&stride>0))&&p.stamina>.105){
    const sign=input.x?Math.sign(input.x):p.foot
    const variant=input.c
    if(pressed&4){
      const v=stride>0?n:dir(p.dx,p.dz)
      p.vx=v.x*7;p.vz=v.z*7
      move(p,'burst',.25,.67,.1)
      loose(s,i,v.x*9.8,1.05,v.z*9.8)
      p.wait=.17
    }else if(pressed&2){
      p.vx=sign*2.35;p.vz=-d*4.8
      move(p,variant?'roulette':'cutback',.31,.64,.08)
    }else{
      p.vx=sign*(variant?6.7:5.75);p.vz=d*(variant?1.85:1.05)
      move(p,variant?(pressed&1?'elastico':'stepover'):'feint',.25,.49,.065)
    }
  }
}

function movePlayers(s:Match,dt:number){
  for(const p of s.players){p.x+=p.vx*dt;p.z+=p.vz*dt}
  for(let i=0;i<s.players.length;i++){
    const p=s.players[i]
    for(let j=i+1;j<s.players.length;j++){
      const q=s.players[j],r=distance(p,q)
      if(r>=.84)continue
      const dx=(r?(p.x-q.x)/r:1)*(.84-r)*.5,dz=(r?(p.z-q.z)/r:0)*(.84-r)*.5
      p.x+=dx;q.x-=dx;p.z+=dz;q.z-=dz
    }
  }
  for(const p of s.players){
    p.x=clamp(p.x,-s.halfW+.32,s.halfW-.32)
    p.z=clamp(p.z,-s.halfL+.42,s.halfL-.42)
  }
  const b=s.ball,p=s.players[b.owner]
  if(!p)return
  const touch=.57+Math.min(.135,Math.hypot(p.vx,p.vz)*.02)
  b.x=clamp(b.x+(p.x+touch*p.dx-b.x)*Math.min(1,dt*(17+p.skills[1])),-s.halfW+R,s.halfW-R)
  b.z=clamp(b.z+(p.z+touch*p.dz-b.z)*Math.min(1,dt*(17+p.skills[1])),-s.halfL+R,s.halfL-R)
  b.y=R
  if(!s.cleared&&p.z>s.clearZ&&b.z>s.clearZ){s.cleared=true;event(s,'Cleared')}
  if(p.wait>0)return
  let winner=-1,best=Infinity
  s.players.forEach((q,i)=>{
    if(q.team===p.team||q.move!=='poke'||q.moveTime>.235||q.moveTime<.09)return
    const range=distance(b,q)
    if(range<1.18+.079*q.skills[3]&&range<best){best=range;winner=i}
  })
  if(winner>=0){
    p.charge=p.hold=0
    p.wait=.36
    s.players[winner].move=''
    possess(s,winner)
  }
}
function updateKeeper(s:Match,k:Keeper,dt:number) {
  const b=s.ball,d=k.side
  k.wait=Math.max(0,k.wait-dt)
  const incoming=b.owner<0 && b.vz*d>1 && (k.z-b.z)*d>=-.5
  const dive=incoming && b.age>.31-s.difficulty*.008 && k.wait<=0
  const intercept=dive?clamp((k.z-b.z)/b.vz,0,.6):0
  const target=dive?b.x+b.vx*intercept:b.x*.36
  const delta=clamp(target,-s.goalW*.42,s.goalW*.42)-k.x
  const speed=dive?3.05+s.difficulty*.14:2.85
  const vx=clamp(delta*(dive?10:4),-speed,speed)
  k.vx+=((k.wait>0?0:vx)-k.vx)*Math.min(1,dt*16)
  k.x+=k.vx*dt
  k.lean+=(clamp(k.vx/4,-1,1)-k.lean)*Math.min(1,dt*13)
  k.mode=k.wait>0?(k.wait>.38?'parry':'recover'):dive&&Math.abs(k.vx)>1.75?'dive':Math.abs(k.vx)>.3?'step':'set'
  if(!incoming||k.wait>0||Math.abs(b.z-k.z)>.3||b.y>2.08)return
  const span=Math.abs(b.x-k.x)
  if(span>.65+.225*Math.abs(k.lean))return
  if(b.last>=0)s.stats[b.last].saves++
  if(span<.55||Math.abs(b.vz)<12){
    k.mode='claim'
    b.kind='held'
    b.x=k.x;b.z=k.z-d*.29;b.y=.93
    endPlay(s,false,'Keeper save')
  }else{
    k.mode='parry'
    k.wait=.68
    b.vz*=-.49
    b.vx=5.6*Math.sign(b.x-k.x)
    b.vy=2.2
    b.shot=false
    event(s,'Parried')
  }
}

function updateBall(s:Match,dt:number){
  const b=s.ball
  if(b.owner>=0){
    updateKeeper(s,s.keeper,dt)
    if(s.keeper2)updateKeeper(s,s.keeper2,dt)
    return
  }
  const x0=b.x,z0=b.z,y0=b.y
  b.age+=dt
  b.vy-=9.81*dt
  b.vx+=b.spin*dt
  b.spin*=1-dt*1.4
  b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
  if(b.y<R){
    b.y=R
    b.vy=Math.abs(b.vy)>.65?-b.vy*.46:0
    b.kind='free'
  }
  const drag=Math.exp(-(b.y>R?.095:1.19)*dt)
  b.vx*=drag;b.vz*=drag
  updateKeeper(s,s.keeper,dt)
  if(s.keeper2)updateKeeper(s,s.keeper2,dt)
  if(s.phase==='turnover')return
  const d=Math.sign(b.z)
  const far=s.halfL
  const w=s.goalW/2
  if(Math.abs(b.z)>=far-.15){
    const fraction=clamp((far-d*z0)/(d*(b.z-z0)||1),0,1)
    const x=Math.abs(x0+(b.x-x0)*fraction),y=y0+(b.y-y0)*fraction
    const post=Math.abs(x-w)<.156&&y<H+.15
    const bar=x<w+.15&&Math.abs(y-H)<.156
    if((d<0||s.classic)&&d*b.vz>0&&(post||bar)){
      b.z=d*(far-.18)
      b.vz*=-.69
      if(post)b.vx+=Math.sign(b.x)*(x<w?-3:3)
      if(bar)b.vy=-2.75
      b.shot=false
      event(s,post?'Off the post':'Crossbar')
    }else if(d*b.z>=far+R&&d*z0<far+R){
      const t=(far+R-d*z0)/(d*(b.z-z0))
      const inside=Math.abs(x0+t*(b.x-x0))<w-R&&y0+t*(b.y-y0)<H-R
      if(inside&&(s.classic||d===-1)&&s.cleared) {
        if(s.classic&&d!==side(s,s.team))s.team=1-s.team
        endPlay(s,true,'Goal!')
      }else endPlay(s,false,s.cleared?'Miss':'Clear required')
      return
    }
  }
  if(Math.abs(b.x)>s.halfW-R){
    if(b.y>3.2){endPlay(s,false,'Out of play');return}
    b.vx*=-.69
    b.x=clamp(b.x,-s.halfW+R,s.halfW-R)
  }
  let winner=-1,best=Infinity
  s.players.forEach((p,i)=>{
    if((s.practice&&p.team===1)||p.wait>0||(i===b.last&&b.age<.24)||b.y>1.34)return
    const dist=distance(b,p)
    if(dist<(b.shot?.46:.61+p.skills[1]*.042)&&dist<best){winner=i;best=dist}
  })
  if(winner>=0){
    if(b.shot&&Math.hypot(b.vx,b.vz)>10){
      b.vx*=-.34;b.vz*=-.34;b.vy=1.9;b.shot=false
      s.players[winner].wait=.15
      event(s,'Blocked')
    }else if(s.phase==='live')possess(s,winner)
  }
}

function tick(s:Match,inputs:(Input|null)[],dt:number){
  if(s.phase==='final')return
  if(s.phase==='countdown'||s.phase==='goal'||s.phase==='turnover'){
    s.phaseTime=Math.max(0,s.phaseTime-dt)
    if(s.phaseTime<=1e-8){
      if(s.stop){finish(s);return}
      if(s.phase!=='countdown')restart(s,s.next)
      s.phase='live'
      s.message=''
    }
    return
  }
  s.elapsed+=dt
  if(s.phase==='shot'){
    s.phaseTime-=dt
    updateBall(s,dt)
    if(s.phase==='shot'&&(s.phaseTime<=0||!s.ball.shot))endPlay(s,false,'Time')
    return
  }
  const commands=s.players.map((_,i)=>inputs[i]??bot(s,i,dt))
  for(let i=0;i<s.players.length;i++)updatePlayer(s,i,commands[i],dt)
  movePlayers(s,dt)
  if(!s.practice){
    if(!s.overtime)s.time=s.time<=dt+1e-8?0:s.time-dt
    if(!s.classic||s.overtime)s.clock=s.clock<=dt+1e-8?0:s.clock-dt
  }
  if(s.phase!=='live')return
  updateBall(s,dt)
  if(s.phase!=='live'||s.practice)return
  if((s.time<=0&&!s.overtime)||s.clock<=0){
    if(s.ball.shot&&s.ball.owner<0){s.phase='shot';s.phaseTime=1.5}
    else endPlay(s,false,s.clock<=0?'Shot clock':'Time')
  }
}

export function step(s:Match,inputs:(Input|null)[],dt:number){
  // Bound integration steps so a hard shot cannot pass through a post or a keeper.
  if(!Number.isFinite(dt))return
  for(let t=dt;t>1e-8;t-=1/60)tick(s,inputs,Math.min(t,1/60))
}

