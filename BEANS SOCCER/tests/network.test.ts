import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { makeServer } from '../server.ts'
import type { Lobby } from '../src/network.ts'
import type { Match } from '../src/sim.ts'

type Reply = {
  type: string
  room: Lobby
  seat: number
  message: string
  ticket: string
  state: Match
}

async function runServer(t: TestContext) {
  const server = makeServer({duration:1, possession:1, target:1},':memory:')
  server.listen(0, '127.0.0.1')
  await once(server,'listening')
  const address = server.address()
  assert(address && typeof address !== 'string')
  const clients: WebSocket[] = []
  t.after(async () => {
    for (const peer of clients) peer.terminate()
    await new Promise<void>(done => server.close(() => done()))
  })
  const endpoint = '127.0.0.1:' + address.port
  const connect = async (payload: object, cookie='') => {
    const socket = new WebSocket('ws://' + endpoint + '/ws',{headers:{cookie}})
    clients.push(socket)
    const events: Reply[] = []
    const send = (msg:object) => socket.send(JSON.stringify(msg))
    socket.on('message', data => events.push(JSON.parse(data.toString())))
    await once(socket,'open')
    send(payload)
    async function wait(type: string, check:(event: Reply) => boolean = () => true, timeout=4000) {
      const limit = Date.now() + timeout
      while (Date.now() < limit) {
        const i = events.findIndex(e => e.type === type && check(e))
        if (i >= 0) return events.splice(0, i + 1)[i]
        await new Promise(done => setTimeout(done, 10))
      }
      throw new Error('Missing ' + type + ', last server event ' + (events.at(-1)?.message || events.at(-1)?.state?.phase || events.at(-1)?.type))
    }
    return {socket, wait, send}
  }
  return Object.assign(connect, {url:'http://' + endpoint + '/api/auth/'})
}

test('accounts persist through logout, sessions revoke, quick-match XP saves once',async t=>{
  const connect = await runServer(t)
  const password = 'local-test-password'
  const auth = (verb:string,cookie='',pass=password) => fetch(connect.url+verb,{
    method:verb==='me'?'GET':'POST', headers:{'Content-Type':'application/json',cookie},
    body:verb==='me'?undefined:JSON.stringify({name:'Fan_123',password:pass})
  })
  const created = await auth('register')
  assert.equal(created.status,200)
  const first = created.headers.get('set-cookie')!
  assert.match(first,/HttpOnly/)
  const token = first.split(';')[0]
  assert.equal((await created.json()).account.name,'Fan_123')
  assert.equal((await auth('register')).status,409)
  assert.equal((await auth('logout',token)).status,200)
  assert.equal((await (await auth('me',token)).json()).account,null)
  assert.equal((await auth('login','','wrong-password')).status,401)
  const logged = await auth('login')
  const session = logged.headers.get('set-cookie')!.split(';')[0]
  assert.notEqual(session,token)
  const player = await connect({type:'quick',size:1,name:'Fake'},session)
  assert.equal((await player.wait('room')).room.slots[0]?.name,'Fan_123')
  const other = await connect({type:'quick',size:1})
  await player.wait('frame',e=>e.state.phase==='final',35000)
  await other.wait('frame',e=>e.state.phase==='final',35000)
  const profile = (await (await auth('me',session)).json()).account
  assert.deepEqual(profile,{name:'Fan_123',matches:1,wins:0,losses:0,xp:60})
  for(let i=0;i<8;i++) await auth('login','','bad')
  assert.equal((await auth('login','','bad')).status,429)
})

for (const size of [1,2,3]) {
  test(size + 'v' + size + ' — room, controls, disconnect and snapshot resume', async t => {
    const connect = await runServer(t)
    const host = await connect({type:'create',name:'One',size,arena:2,build:4})
    const initial = await host.wait('room')
    const { code } = initial.room
    const peers = [host]
    for (let i=1; i<size*2; i++) peers.push(await connect({type:'join',code,name:'Player ' + i,build:i%6}))
    await host.wait('room', e => e.room.slots.every(Boolean))
    const full = await connect({type:'join',code})
    assert.match((await full.wait('error')).message, /full/)
    host.send({type:'start'})
    assert.match((await host.wait('error')).message,/ready/)
    for (const p of peers) p.send({type:'ready'})
    await host.wait('room',e => e.room.slots.every(s => s?.ready))
    host.send({type:'start'})
    const scenes = await Promise.all(peers.map(p => p.wait('frame')))
    assert.equal(scenes[0].state.players.length, size*2)
    assert.equal(scenes[0].state.players[0].build, 4)
    for (const event of scenes) assert.deepEqual(event.state, scenes[0].state)
    const view = await connect({type:'join',code,spectate:true})
    assert.equal((await view.wait('room')).seat,-1)
    view.send({type:'input',seq:1,input:{x:1,scores:[8,0]}})
    host.socket.terminate()
    await peers[1].wait('room',e => !e.room.slots[0]?.online)
    const restored = await connect({type:'resume',ticket:initial.ticket})
    peers[0] = restored
    const resumed = await restored.wait('room')
    assert.equal(resumed.seat,0)
    assert(resumed.room.slots[0]?.online)
    const start = (await restored.wait('frame', e=>e.state.phase==='live',6000)).state
    restored.send({type:'input',seq:0,input:{shoot:true}})
    restored.send({type:'input',seq:1,input:{shoot:false}})
    await restored.wait('frame',e=>e.state.players[0].move==='fake')
    restored.send({type:'input',seq:2,input:{x:9000,z:0},scores:[6,0]})
    restored.send({type:'input',seq:2,input:{x:-1,z:0}})
    const moved = (await restored.wait('frame',e => e.state.players[0].x > start.players[0].x + .04)).state
    assert.deepEqual(moved.scores,[0,0])
    assert(moved.players[0].x < start.players[0].x + 3)
    if (size===1) {
      const results = await Promise.all([...peers,view].map(p => p.wait('frame',e=>e.state.phase==='final',35000)))
      for (const r of results) assert.deepEqual(r.state,results[0].state)
      for (const p of peers) p.send({type:'rematch'})
      const replay = await restored.wait('frame')
      assert.equal(replay.state.phase, 'countdown')
      assert.deepEqual(replay.state.scores,[0,0])
    }
  })
}

test('public and private games stay separate, seats require a valid ticket', async t => {
  const connect = await runServer(t)
  const privateRoom = await connect({type:'create',size:1})
  const original = (await privateRoom.wait('room')).room
  const first = await connect({type:'quick',size:1})
  const queued = (await first.wait('room')).room
  assert.notEqual(original.code,queued.code)
  const rejected = await connect({type:'join',code:queued.code})
  assert.match((await rejected.wait('error')).message,/not found/)
  const invalid = await connect({type:'resume', ticket:'made up'})
  assert.match((await invalid.wait('error')).message,/expired/)
  const second = await connect({type:'quick',size:1})
  assert.equal((await second.wait('room')).room.code,queued.code)
  assert.deepEqual((await second.wait('frame')).state,(await first.wait('frame')).state)
  privateRoom.send({type:'rotate'})
  assert.notEqual((await privateRoom.wait('room')).room.code,original.code)
  const stale = await connect({type:'join',code:original.code})
  assert.match((await stale.wait('error')).message,/not found/)
  privateRoom.send({type:'ready'})
  privateRoom.send({type:'start',bots:true})
  const filled = await privateRoom.wait('room',e => !!e.room.slots[1]?.bot)
  assert.equal(filled.room.slots[1]?.name,'CPU 2')
})
