import {cfg} from './data'
import type {Match} from './sim'

// One shared context. All samples, including the stadium bed and the
// short impact transients, are generated locally after the first gesture.
let audio: AudioContext | undefined
let effects: GainNode, ambience: GainNode, hiss: AudioBuffer
let inMatch = false
let phase = '', eventId = -1, count = 0, owner = -1, vy = 0
let lastTouch = 0, lastClick = -1

function levels() {
  if (!audio) return
  const at = audio.currentTime
  effects.gain.setTargetAtTime(cfg.fx && !document.hidden ? .65 : 0, at, .009)
  const crowdLevel = [.049,.106,.033,.025][cfg.arena] ?? .04
  ambience.gain.setTargetAtTime(cfg.ambient && inMatch && !document.hidden ? crowdLevel : 0, at, .18)
}

export function wake() {
  if (!audio) {
    const Context = window.AudioContext || (window as any).webkitAudioContext
    if (!Context || !(cfg.fx || cfg.ambient)) return
    try { audio = new Context() as AudioContext } catch { return }
    effects = audio.createGain()
    ambience = audio.createGain()
    effects.gain.value = ambience.gain.value = 0
    effects.connect(audio.destination)
    ambience.connect(audio.destination)
    hiss = audio.createBuffer(1, audio.sampleRate * 2.3, audio.sampleRate)
    const data = hiss.getChannelData(0)
    for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1
    // Slowly drifting bands of crowd murmur and evening air.
    for (const [freq, speed, range] of [[265,.18,45],[550,.27,95],[1180,.13,190]]) {
      const source = audio.createBufferSource(), band = audio.createBiquadFilter()
      source.buffer = hiss
      source.loop = true
      band.type = 'bandpass'
      band.frequency.value = freq
      band.Q.value = 1.3
      const lfo = audio.createOscillator(), depth = audio.createGain()
      lfo.frequency.value = speed
      depth.gain.value = range
      lfo.connect(depth).connect(band.frequency)
      lfo.start()
      source.connect(band).connect(ambience)
      source.start(0, speed*4)
    }
    document.addEventListener('visibilitychange', levels)
  }
  if (audio.state !== 'running') void audio.resume().catch(()=>{})
  levels()
}

function envelope(at:number, peak:number, length:number, attack:number) {
  const g=audio!.createGain()
  g.gain.setValueAtTime(.00001,at)
  g.gain.linearRampToValueAtTime(peak,at+attack)
  g.gain.exponentialRampToValueAtTime(.00001,at+length)
  g.connect(effects)
  return g
}

function voice(f:number,end:number,seconds:number,volume:number,delay=0, attack=.003) {
  const a=audio!,at=a.currentTime+delay
  const source=a.createOscillator()
  source.frequency.setValueAtTime(f,at)
  source.frequency.exponentialRampToValueAtTime(end,at+seconds*.57)
  source.connect(envelope(at,volume,seconds,attack))
  source.start(at)
  source.stop(at+seconds)
}

function noise(f:number,q:number,seconds:number,volume:number,delay=0,attack=.001) {
  const a=audio!,at=a.currentTime+delay
  const source=a.createBufferSource(), band=a.createBiquadFilter()
  source.buffer=hiss
  band.type='bandpass'
  band.frequency.value=f
  band.Q.value=q
  source.connect(band).connect(envelope(at,volume,seconds,attack))
  source.start(at,Math.random()*.38)
  source.stop(at+seconds)
}

export function click() {
  wake()
  if(!audio || !cfg.fx || audio.currentTime-lastClick<.045)return
  lastClick=audio.currentTime
  voice(680,490,.079,.083)
  noise(2600,.75,.05,.084)
}

function impact(power:number) {
  const f=178+Math.random()*38
  voice(f,66,.26,.31*power)
  voice(f*1.38,130,.116,.095*power)
  noise(730,.56,.128,.47*power)
  noise(3560,.64,.059,.26*power)
}

function whistle(delay=0, duration=.22) {
  for(const f of [1815,1861,1934]){
    voice(f*.95,f*1.04,duration,.041,delay,.028)
  }
  noise(2300,2,duration,.08,delay,.012)
}

function cheer() {
  for(const f of [570,1050,1850]){
    noise(f,.95,1.75,.38,.012,.157)
    noise(f*1.13,1,1.25,.23,.35,.18)
  }
  for(let n=0;n<15;n++) {
    const f=320+Math.random()*190
    voice(f,f*1.34,1.38,.014,Math.random()*.13,.19)
    noise(2300,1,.113,.18,.22+n*.052)
  }
  for(const [n,f] of [523,659,784,1046].entries())voice(f,f,.45,.112,n*.069,.011)
}

export function soundMatch(s:Match) {
  if(!inMatch) {inMatch=true; levels()}
  const b=s.ball, tick=Math.ceil(s.phaseTime)
  if(audio && cfg.fx && !document.hidden) {
    if(s.phase==='countdown' && tick!==count)voice(534,534,.194,.17)
    if(phase!==s.phase) {
      if(s.phase==='live'&&phase==='countdown')whistle(0,.33)
      if(s.phase==='goal')cheer()
      if(s.phase==='turnover'&&!s.practice)whistle(.06,.16)
      if(s.phase==='final'){whistle(0,.24);whistle(.21,.58)}
    }
    if(s.eventId!==eventId){
      switch(s.message){
        case 'Off the post': case 'Crossbar':
          impact(.51)
          voice(880,804,.39,.102)
          voice(1520,1507,.34,.059)
          break
        case 'Parried': case 'Keeper save': case 'Blocked': impact(.6);noise(1080,1,.17,.63);break
        case 'Ball won': case 'Pass complete': impact(.38); break
        case 'Cleared': voice(640,840,.15,.069); break
      }
    }
    if(s.phase==='live'||s.phase==='shot') {
      if(owner>=0 && b.owner<0)impact(b.shot?1:.54)
      else if(vy<-1.2 && b.vy>0 && b.owner<0)impact(Math.min(.48,-vy*.078))
      else if(b.owner>=0){
        const p=s.players[b.owner]
        const speed=Math.hypot(p.vx,p.vz)
        if(speed>1 && audio.currentTime-lastTouch>.26+1/speed) {
          lastTouch=audio.currentTime
          impact(.1)
        }
      }
    }
  }
  phase=s.phase
  count=tick
  owner=b.owner
  vy=b.vy
  eventId=s.eventId
}

export function quiet() {
  inMatch=false
  phase=''
  count=0
  owner=eventId=-1
  vy=0
  levels()
}

