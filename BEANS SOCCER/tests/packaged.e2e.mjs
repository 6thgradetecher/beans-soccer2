// Run after packaging: node tests/packaged.e2e.mjs
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {WebSocket} from 'ws'
import {makeServer} from '../beans-server.mjs'

const server=makeServer({target:1},':memory:')
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='ws://127.0.0.1:'+server.address().port+'/ws'
const until=async check=>{
  const limit=Date.now()+6500
  while(!check()){
    if(Date.now()>limit)throw Error('Timeout: '+check)
    await sleep(8)
  }
}
async function connect(open){
  const ws=new WebSocket(url)
  let seq=0
  const p={ws,send:data=>ws.send(JSON.stringify(data))}
  p.input=input=>p.send({type:'input',seq:++seq,input})
  ws.on('message',data=>{
    const m=JSON.parse(data.toString())
    if(m.type==='frame')p.state=m.state
    if(m.type==='room')Object.assign(p,{room:m.room,ticket:m.ticket,seat:m.seat})
    if(m.type==='error')throw Error(m.message)
  })
  await once(ws,'open')
  p.send(open)
  await until(()=>p.room)
  return p
}
async function play(size){
  const first=await connect({type:'create',size,name:'Host'})
  const all=[first]
  const s=()=>first.state
  try{
    for(let i=1;i<2*size;i++)all.push(await connect({type:'join',name:'Guest '+i,code:first.room.code,build:2}))
    all.sort((a,b)=>a.seat-b.seat)
    all.forEach(c=>c.send({type:'ready'}))
    await until(()=>first.room.slots.every(c=>c?.ready))
    first.send({type:'start'})
    await until(()=>all.every(c=>c.state))
    const last=all.at(-1)
    last.ws.terminate()
    await until(()=>!first.room.slots.at(-1).online)
    all[all.length-1]=await connect({type:'resume',ticket:last.ticket})
    assert.equal(all.at(-1).seat,2*size-1)
    await until(()=>all.every(c=>c.state?.phase==='live'))
    first.input({pass:true,x:1})
    await sleep(84)
    first.input({x:1})
    const receiver=size-1
    await until(()=>s().ball.owner===receiver)
    const striker=all[receiver]
    const wing=Math.sign(s().players[receiver].x)
    async function drive(input,check){
      striker.input(input)
      const keep=setInterval(()=>striker.input(input),100)
      try{await until(check)}finally{clearInterval(keep)}
    }
    await drive({x:-wing,z:-.8,sprint:true},()=>Math.abs(s().players[receiver].x)<3.45)
    await drive({z:-1,sprint:true},()=>s().players[receiver].z<4.7-s().halfL)
    await drive({shoot:true,aim:-.85*wing},()=>s().players[receiver].charge>=.4)
    striker.input({aim:-.85*wing})
    await until(()=>all.every(c=>c.state.phase==='final'))
    assert.deepEqual(s().scores,[1,0])
    assert.equal(s().stats[0].passes,1)
    assert.equal(s().stats[receiver].shots,1)
    assert.equal(s().stats[receiver].goals,1)
    all.forEach(c=>assert.deepEqual(c.state,s()))
    all.forEach(c=>c.send({type:'rematch'}))
    await until(()=>all.every(c=>c.state.phase==='countdown'))
    all.forEach(c=>assert.deepEqual(c.state.scores,[0,0]))
    console.log(all.length+' clients: reconnect, pass, shot, goal, synced result and rematch passed')
  } catch(error) {
    console.error(size,s()?.phase,s()?.message,s()?.ball,s()?.stats)
    throw error
  } finally { all.forEach(c=>c.ws.terminate()) }
}
try{
  const results=await Promise.allSettled([play(2),play(3)])
  for(const r of results)if(r.status==='rejected')throw r.reason
}finally{server.close()}
