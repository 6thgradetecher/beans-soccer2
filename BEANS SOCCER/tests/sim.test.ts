import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,step,timingWindow,type Input,type Match,type Options} from '../src/sim.ts'
import {checkDrill,drills} from '../src/drills.ts'
const idle:Input={x:0,z:0,shoot:false,pass:false,sprint:false,j:false,k:false,l:false,c:false,placed:false}
const dt=1/60
function match(options:Partial<Options>={}) {
  const s=createMatch({size:1,roster:[0,2],difficulty:3,practice:false,...options})
  step(s,s.players.map(()=>idle),2.5)
  return s
}
function kick(s:Match,x:number,z:number) {
  Object.assign(s.ball,{x,z,owner:-1,kind:'flight',y:.9,vz:-18,shot:true,age:.38})
}

test('countdown consumes no live time, expiration reverses the team on check-in',()=>{
  const s=match()
  assert.equal(s.phase,'live')
  assert.equal(s.time,180)
  step(s,[idle,idle],12)
  assert.equal(s.phase,'turnover')
  step(s,[idle,idle],1.1)
  assert.equal(s.ball.owner,1)
  assert.ok(s.cleared)
})
test('only a whole ball past the line counts, with one score and one restart',()=>{
  const s=match({size:2})
  kick(s,2,-s.halfL+.25)
  s.ball.last=1
  step(s,[idle,idle,idle,idle],dt)
  assert.ok(s.ball.z < -s.halfL)
  assert.deepEqual(s.scores,[0,0])
  step(s,[idle,idle,idle,idle],1.8)
  assert.deepEqual(s.scores,[1,0])
  assert.equal(s.ball.owner,1)
})
test('posts and crossbars keep rebounds live',()=>{
  for(const bar of [false,true]){
    const s=match()
    kick(s,bar?1.9:s.goalW/2,-s.halfL+.2)
    if(bar)s.ball.y=2.2
    step(s,[idle,idle],dt)
    assert.equal(s.phase,'live')
    assert.ok(s.ball.vz>0)
    assert.deepEqual(s.scores,[0,0])
  }
})
test('a central shot at a set goalkeeper is held',()=>{
  const s=match()
  kick(s,0,s.keeper.z+.36)
  step(s,[idle,idle],dt)
  assert.equal(s.ball.kind,'held')
  assert.equal(s.keeper.mode,'claim')
  assert.equal(s.next,1)
})
test('a loose ball cannot clear, a controlled touch past the line can',()=>{
  const s=match()
  s.cleared=false
  Object.assign(s.ball,{owner:-1,kind:'free',age:.3,x:3,z:s.clearZ+1})
  step(s,[idle,idle],dt)
  assert.equal(s.cleared,false)
  s.players[0].x=3
  s.players[0].z=s.clearZ+1
  step(s,[idle,idle],2*dt)
  assert.equal(s.ball.owner,0)
  assert.equal(s.cleared,true)
})
test('simultaneous tackles produce one steal and require a new clear',()=>{
  const s=match({size:2})
  Object.assign(s.players[0],{x:0,z:-2})
  Object.assign(s.ball,{x:0,z:-2.6})
  Object.assign(s.players[2],{x:-.6,z:-3})
  Object.assign(s.players[3],{x:.6,z:-3})
  const poke={...idle,j:true}
  step(s,[idle,idle,poke,poke],.16)
  assert.equal(s.team,1)
  assert.equal(s.cleared,false)
  assert.equal(s.stats[2].steals+s.stats[3].steals,1)
})
test('pre-horn shot gets time to cross the line and decide the match',()=>{
  const s=match({duration:dt})
  kick(s,-2.2,-s.halfL+1.7)
  step(s,[idle,idle],dt)
  assert.equal(s.phase,'shot')
  step(s,[idle,idle],2.1)
  assert.equal(s.phase,'final')
  assert.deepEqual(s.scores,[1,0])
})
test('paired chances cap a scoreless tie after three rounds',()=>{
  const s=match({duration:dt, possession:1})
  const attempts:number[]=[]
  for(let i=0;i<20*60&&s.phase!=='final';i++){
    const start=s.phase==='turnover'
    step(s,[idle,idle],dt)
    if(start&&s.phase==='live') attempts.push(s.team)
  }
  assert.deepEqual(attempts,[0,1,0,1,0,1])
  assert.equal(s.phase,'final')
  assert.equal(s.message,'Draw')
})
test('pressure narrows timing only for a goal-side marker',()=>{
  const shot=(dz:number)=>{
    const s=match()
    s.players[1].z=s.players[0].z+dz
    step(s,[{...idle,shoot:true},idle],.5)
    step(s,[idle,idle],dt)
    return s.feedback.timing
  }
  assert.ok(timingWindow(1)<timingWindow(0))
  assert.equal(shot(1),'PERFECT')
  assert.equal(shot(-1),'LATE')
})
test('classic second goal reverses kickoff with no possession clock',()=>{
  const s=match({classic:true})
  step(s,[idle,idle],15)
  assert.equal(s.clock,s.limit)
  kick(s,1.8,s.halfL-.2)
  s.ball.vz=18
  s.ball.last=1
  s.team=1
  step(s,[idle,idle],1.8)
  assert.deepEqual(s.scores,[0,1])
  assert.equal(s.ball.owner,0)
})
test('each guided drill has a reachable success condition',()=>{
  const actions:[Partial<Input>,number][]=[
    [{z:-1},1],[{z:-1,sprint:true},.65],[{shoot:true},.06],
    [{shoot:true},.3],[{shoot:true},.43],[{j:true},.08],[{k:true},.08],
    [{l:true},.08],[{pass:true},.1],[{shoot:true,aim:1},.43]
  ]
  drills.forEach((drill,i)=>{
    const s=match({practice:true,size:drill.size})
    assert.equal(checkDrill(i,s),false,drill.label)
    if(i===9)step(s,[{...idle,z:-1}],1.65)
    const [action,duration]=actions[i]
    step(s,[{...idle,...action}],duration)
    if(!checkDrill(i,s))step(s,[{...idle,aim:action.aim}],i>=8?1:dt)
    assert.equal(checkDrill(i,s),true,drill.label)
  })
})
test('CPU team matches finish deterministically, including after JSON resume',()=>{
  const s=match({size:3,target:1})
  step(s,[],2)
  const copy=JSON.parse(JSON.stringify(s))
  step(s,[],160)
  step(copy,[],160)
  assert.deepEqual(s,copy)
  assert.equal(s.phase,'final')
  assert.ok(s.scores.includes(1))
})

