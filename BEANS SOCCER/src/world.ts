import * as T from 'three'
import {athlete,football,pose,type Model} from './athlete'
import {cfg,players} from './data'
import type {Match} from './sim'
import {buildArena} from './arena'

const canvas=document.querySelector<HTMLCanvasElement>('#pitch')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const camera=new T.PerspectiveCamera(45,1,.05,350), overhead=new T.OrthographicCamera(-12,12,14,-14,.1,350)
let scene:T.Scene,hero:Model,actors:Model[]=[],ball:T.Group,ring:T.Mesh,receiver:T.Mesh,shadow:T.Mesh,marks:T.Mesh[]=[]
let used='',strides:number[]=[],view:T.Camera=camera,first=true
const pos=new T.Vector3(),aim=new T.Vector3(),focus=new T.Vector3()
let moving=true
function resize(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio,1920/Math.max(w,h)))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
 first=true;moving=true
}
addEventListener('resize',resize);resize()
function circle(r:number,inner:number,color:number,opacity=1){
 const m=new T.Mesh(new T.RingGeometry(inner,r,64),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
 m.rotation.x=-Math.PI/2;m.position.y=.023;scene.add(m);return m
}
function clear(){
 scene?.traverse(obj=>{
 if(obj instanceof T.DirectionalLight)obj.shadow.dispose()
 if(!(obj instanceof T.Mesh||obj instanceof T.Line||obj instanceof T.Sprite||obj instanceof T.Points))return
 obj.geometry.dispose()
 for(const mat of [obj.material].flat()){mat.map?.dispose();mat.dispose()}
 })
 scene?.background instanceof T.Texture&&scene.background.dispose()
 scene=new T.Scene();actors=[];marks=[];strides=[]
}
function person(build:number,k:number,num:number,isHero=false,isKeeper=false,boot=0){
 const a=athlete(build,k,num,isHero,boot,isKeeper,cfg.band,cfg.sleeve)
 a.root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=true;m.receiveShadow=isHero}})
 scene.add(a.root)
 actors.push(a);marks.push(circle(.32,0,0x101029,.25));strides.push(0)
 return a
}
export function setup(s:Match|null=null,index=0,arena=cfg.arena){
 const id=[arena,cfg.kit,cfg.number,cfg.build,cfg.boots,cfg.band,cfg.sleeve,cfg.ball,s?.size,s?.classic,index,s?.players.map(p=>p.build)].join('/')
 first=true;moving=true
 if(used===id)return
 used=id;clear()
 const w=s?.halfW||9,l=s?.halfL||13
 buildArena(scene,arena,w,l,s?.clearZ??.26,s?.goalW||5.6,s?.classic??false)
 scene.add(new T.HemisphereLight(0xfff3ec,0xc1c7ec,1.58))
 const light=new T.DirectionalLight(arena===0?0xffdfb9:0xfff6f2,2.01)
 light.position.set(6,9,3);light.castShadow=true
 const range=s?l+2:3
 Object.assign(light.shadow.camera,{left:-range,right:range,top:range,bottom:-range,near:.1,far:80})
 light.position.multiplyScalar(3);light.shadow.mapSize.setScalar(s?1024:1024);light.shadow.normalBias=.012;light.shadow.bias=-.0003
 scene.add(light)
 const rim=new T.DirectionalLight([0xffad60,0xf8feff,0x88cfff,0xffa7ec][arena],3.05)
 rim.position.set(-4,3,-6);scene.add(rim)
 const ground=new T.Mesh(new T.PlaneGeometry(w*2,l*2),new T.ShadowMaterial({opacity:.38}))
 ground.rotation.x=-Math.PI/2;ground.position.y=.017;ground.receiveShadow=true;scene.add(ground)
 ball=football(cfg.ball);ball.castShadow=true;ball.children[0].castShadow=true;scene.add(ball)
 shadow=circle(s?.18:.154,0,0x101125,.34)
 if(!s){
 hero=person(cfg.build,cfg.kit,cfg.number,true,false,cfg.boots)
 hero.root.rotation.y=Math.PI+.31
 ball.scale.setScalar(.143)
 }else{
 s.players.forEach((p,i)=>person(p.build,p.team===1?4:cfg.kit,i===index?cfg.number:players[p.build].num,false,false,i===index?cfg.boots:2))
 person(5,5,1,false,true);if(s.keeper2)person(2,5,1,false,true)
 ring=circle(.635,.535,0x5afffa);receiver=circle(.61,.561,0xffce36)
 const outline=new T.Mesh(new T.SphereGeometry(1.02,16,12),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.66,depthWrite:false,depthFunc:T.GreaterDepth}))
 outline.renderOrder=2;ball.add(outline)
 ball.scale.setScalar(.157)
 }
}
function menu(t:number){
 view=camera
 const a=camera.aspect,small=a<.83
 const fov=small?51:49
 camera.fov=fov;camera.updateProjectionMatrix()
 const h=small?4.35:a<1.15?3.34:2.94
 const d=h/2/Math.tan(fov*Math.PI/360)
 const shift=cfg.motion?Math.sin(t*.31)*.046:0
 const y=small?.83:1.09
 camera.position.set(shift,y+(small?.32:-.12),d)
 camera.lookAt(0,y,0)
 const x=Math.min(2.14,h*a*(small?.198:.189))
 hero.root.position.set(x,small?.48:0,0)
 if(small){camera.position.y-=.48;camera.lookAt(0,y-.48,0);hero.root.position.y=0}
 pose(hero,cfg.motion?t:1,0,0,0,0,0,true)
 ball.position.set(x-.305,.144,-.229)
 marks[0].position.set(x+.22,.021,.06);marks[0].scale.set(.48,.65,1)
}
function game(s:Match,seat:number,t:number,dt:number,remote:boolean){
 const me=s.players[Math.max(0,seat)],b=s.ball
 const alpha=first||!remote?1:1-Math.exp(-dt*23)
 const off=cfg.cam===1
 const a=camera.aspect
 if(cfg.cam===2){
 view=overhead
 const height=Math.max((s.halfL+2.2)*1.25,(s.halfW+1.3)/a)
 Object.assign(overhead,{left:-height*a,right:height*a,top:height,bottom:-height})
 overhead.position.set(0,40,.001);overhead.lookAt(0,0,0);overhead.updateProjectionMatrix()
 }else{
 view=camera
 const cx=(me.x*.48+b.x*.52),cz=(me.z*.42+b.z*.58)
 const portrait=Math.max(0,1.3-a), separation=Math.hypot(me.x-b.x,me.z-b.z)
 const zoom=(1+portrait*.72+Math.min(.65,separation*.036)+Math.min(2,s.size-1)*.06)
 const smooth=first||!cfg.motion?1:1-Math.exp(-dt*6)
 const z=Math.max(-s.halfL+5,cz,Math.max(me.z,b.z)-Math.min(2.1,separation*.15))
 pos.set(cx*.78,(off?4.15:7.6)*zoom,z+(off?6.2:8.62)*zoom)
 aim.set(cx*.78,.22,z-(off?3.7:3.15))
 camera.fov=(off?53:49)+portrait*8;camera.updateProjectionMatrix()
 camera.position.lerp(pos,smooth);focus.lerp(aim,smooth);camera.lookAt(focus)
 }
 actors.forEach((m,i)=>{
 const p=s.players[i],k=i===s.players.length?s.keeper:s.keeper2!
 const {x,z}=p||k
 const speed=Math.min(1,p?Math.hypot(p.vx,p.vz)/5:Math.abs(k.vx)/5)
 const rot=p?Math.atan2(p.dx,p.dz):i===s.players.length?0:Math.PI
 const d=rot-m.root.rotation.y
 m.root.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*(first?1:1-Math.exp(-dt*17))
 m.root.position.lerp(pos.set(x,0,z),alpha)
 const at=m.root.position;marks[i].position.set(at.x,.021,at.z)
 strides[i]+=dt*speed*14
 const kick=p?(p.charge>0?-.42:p.moveTime>0&&/shoot|shot|placed|poke|pass|kick|feint|chip|curl/i.test(p.move)?.9:0):0
 const win=s.phase==='goal'&&p?.team===s.team?1:0
 if(p?.move==='roulette')m.root.rotation.y+=dt*11
 pose(m,t,strides[i],speed,kick,p?.moveTime?.7:0,win,false,p?0:-k.lean)
 })
 const at=actors[Math.max(0,seat)].root.position
 ring.visible=seat>=0;ring.position.set(at.x,.028,at.z)
 receiver.visible=seat>=0&&me.receiver>=0&&s.ball.owner===seat
 if(receiver.visible){const v=actors[me.receiver].root.position;receiver.position.set(v.x,.03,v.z)}
 ball.position.lerp(pos.set(b.x,b.y+.05,b.z),alpha)
 ball.rotation.x+=dt*b.vz*5;ball.rotation.z-=dt*b.vx*5
 shadow.scale.setScalar(1+Math.min(.9,b.y*.3))
}
export function render(s:Match|null,seat:number,t:number,dt:number,remote:boolean){
 if(!scene||!moving&&!s&&!cfg.motion)return
 if(s)game(s,seat,t,dt,remote);else menu(t)
 shadow.position.set(ball.position.x,.024,ball.position.z)
 renderer.render(scene,view);first=false;moving=false
}
export function project(x:number,y:number,z:number){
 const v=pos.set(x,y,z).project(view)
 return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
}
