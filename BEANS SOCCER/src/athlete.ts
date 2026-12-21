import * as T from 'three'
import {players} from './data'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const kits=[['#ffbf08','#063c32','#0d3797','#f9f6e7'],['#29deca','#092339','#11304a','#29deca'],['#fffbef','#101b32','#162038','#f6f4df'],['#a279ff','#210f40','#2b1844','#bca3ff'],['#e93350','#fff7f0','#200f24','#ed3150'],['#1a303e','#d6fb2e','#14212d','#dcff28']]
const ballGeo=new T.SphereGeometry(1,24,18)
type Parent=T.Object3D
type Paint=string|T.Material
function group(parent:Parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
function mesh(parent:Parent,geo:T.BufferGeometry,color:Paint,x:number,y:number,z:number){
 const m=new T.Mesh(geo,typeof color==='string'?new T.MeshStandardMaterial({color,roughness:.74}):color)
 m.position.set(x,y,z);parent.add(m);return m
}
function oval(parent:Parent,color:Paint,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(parent,new T.SphereGeometry(1,16,12),color,x,y,z);m.scale.set(w,h,d);return m
}
function pipe(parent:Parent,color:Paint,start:number,end:number,ra:number,rb=ra,depth=1,x=0,z=0){
 const m=mesh(parent,new T.CylinderGeometry(rb,ra,end-start,24),color,x,(start+end)/2,z)
 m.scale.z=depth;return m
}
function joint(parent:Parent,color:Paint,x:number,y:number,z:number,r:number,len:number,r2:number){
 const p=group(parent,x,y,z);pipe(p,color,-len,0,r2,r);oval(p,color,0,0,0,r,r,r);return p
}
// Batch the fixed parts of a bone into one vertex-coloured mesh.
function batch(g:T.Group){
 const a:T.BufferGeometry[]=[]
 for(const m of g.children.slice()){
 if(!(m instanceof T.Mesh)||m.material.map)continue
 m.updateMatrix()
 const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
 geo.deleteAttribute('uv');geo.applyMatrix4(m.matrix);const c=new Float32Array(geo.attributes.position.count*3)
 for(let j=0;j<c.length;j+=3)m.material.color.toArray(c,j)
 geo.setAttribute('color',new T.BufferAttribute(c,3));a.push(geo)
 m.geometry.dispose();m.material.dispose();g.remove(m)
 }
 if(a.length)mesh(g,mergeGeometries(a),new T.MeshStandardMaterial({vertexColors:true,roughness:.7}),0,0,0)
}
function uniform(g:T.Group,kit:string[],number:number,name:string){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=640
 const c=canvas.getContext('2d')!
 c.fillStyle=kit[0];c.fillRect(0,0,1536,640)
 for(let i=0;i<32;i++){c.fillStyle=i%2?'#ffffff0f':'#2a0a0006';c.fillRect(i*48,0,48,640)}
 for(let i=0;i<1536;i+=24){c.fillStyle='#2e18000b';for(let j=0;j<640;j+=24)c.fillRect(i,j,4,5)}
 c.fillStyle=kit[1];c.textAlign='center'
 for(const x of [384,1152]){c.fillRect(x-31,0,62,640);c.fillRect(x-45,0,5,640);c.fillRect(x+40,0,5,640)}
 for(const x of [0,1536]){
 c.font='900 79px Arial';c.fillText(name.toUpperCase(),x,151,370)
 c.font='900 365px Arial';c.strokeStyle=kit[1];c.lineWidth=5;c.strokeText(String(number),x,478,381);c.fillText(String(number),x,478,381)
 c.fillRect(x-30,525,60,7)
 }
 c.font='900 italic 82px Arial';c.fillText('BEANS',768,300)
 c.font='900 133px Arial';c.fillText(String(number),768,455)
 c.beginPath();c.moveTo(854,124);c.lineTo(927,124);c.lineTo(920,181);c.lineTo(890,205);c.lineTo(861,181);c.fill()
 c.fillStyle=kit[0];c.font='900 42px Arial';c.fillText('B',890,173)
 c.fillStyle=kit[1];c.fillRect(626,151,57,13);c.fillRect(642,130,41,13)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.wrapS=T.RepeatWrapping;tex.offset.x=.5
 const geo=new T.CylinderGeometry(.229,.184,.583,56,32,true)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
 const h=pos.getY(i)+.292,ang=Math.atan2(pos.getX(i),pos.getZ(i))
 const r=(h>.52?1-(h-.52)*8:1)+.025*Math.sin(13*ang+h*4)+.018*Math.cos(h*42+ang*3)-.075*Math.sin(h*8)
 pos.setXYZ(i,pos.getX(i)*r,pos.getY(i),pos.getZ(i)*.64*r)
 }
 geo.computeVertexNormals();mesh(g,geo,new T.MeshStandardMaterial({map:tex,side:T.DoubleSide}),0,.292,0)
}
export function athlete(build:number,k:number,num:number,hero=false,boot=0,keeper=false,band=true,sleeve=true){
 const kit=kits[k], info=players[build]
 const skin=['#a55432','#603322','#cf8156','#efac79','#a35c42','#663423'][build]
 const hair=['#1b1115','#171021','#402221','#1a1524','#311b1d','#1a0f17'][build]
 const shoe=keeper?'#f6faf2':['#fa5119','#bcfe28','#dbfaff','#221630'][boot]
 const root=new T.Group(), hips=group(root,0,.915), body=group(hips,0,.016),head=group(body,0,.61)
 const arm:T.Group[]=[],leg:T.Group[]=[],ankle:T.Group[]=[],elbow:T.Group[]=[]
 const shorts=kit[2]
 oval(hips,shorts,0,-.035,0,.186,.125,.134)
 pipe(hips,shorts,-.066,.031,.187,.176,.72)
 uniform(body,kit,num,keeper?'GK':info.alias)
 oval(body,kit[0],0,.493,0,.226,.089,.137)
 pipe(body,skin,.558,.674,.082,.079)
 pipe(body,kit[1],.551,.585,.132,.105,.88)
 pipe(body,kit[0],.57,.578,.119,.112,.88)
 oval(head,skin,0,.133,0,.124,.164,.137)
 oval(head,skin,0,.085,.022,.116,.111,.122)
 oval(head,skin,0,.11,.134,.021,.03,.023)
 oval(head,hair,0,.19,-.034,.135,.15,.134)
 if(build===0||build===5||build===1){
 let seed=48
 for(let j=0;j<(hero?132:44);j++){
 const a=j*2.39996, v=(j+.5)/(hero?132:44), r=Math.sqrt(1-v*v), size=(hero?.035:.055)+(seed=seed*16807%2147483647)/2147483647*.025
 const d=build===5?.8:1
 oval(head,j%4===1?'#26181b':hair,d*.149*r*Math.cos(a),.205+v*.146*d,.155*r*Math.sin(a)*d-.009,size,size*1.14,size)
 }
 }else{
 oval(head,hair,0,.256,.006,.15,.107,.163)
 for(let i=-4;i<=4;i++)oval(head,hair,i*.028,.286,.048,.043,.076,.1).rotation.x=-.6
 }
 if([1,3,4].includes(build)){oval(head,hair,0,.248,-.168,.089,.096,.095);oval(head,hair,0,.096,-.193,.068,.198,.076).rotation.x=.19}
 if(band){pipe(head,kit[1],.162,.205,.138,.14,1.1);pipe(head,kit[0],.175,.185,.139,.141,1.1)}
 for(let i=0;i<2;i++){
 const s=i?1:-1
 oval(head,skin,s*.119,.102,-.002,.026,.041,.024)
 oval(head,'#140e14',s*.053,.129,.129,.011,.014,.009)
 oval(head,hair,s*.053,.155,.126,.034,.007,.009).rotation.z=.14*s
 if(hero)oval(head,'#fff',s*.12,.078,.009,.009,.009,.007)
 const shoulder=joint(body,skin,.214*s,.474,0,.074,.298,.052)
 oval(shoulder,kit[0],0,.002,0,.091,.089,.096)
 pipe(shoulder,kit[0],-.16,.026,.087,.088,1.09)
 pipe(shoulder,kit[1],-.17,-.139,.087,.09,1.08)
 pipe(shoulder,kit[0],-.16,-.154,.091,.091,1.09)
 if(i===1&&sleeve)pipe(shoulder,'#171727',-.3,-.166,.054,.072)
 const lower=joint(shoulder,i&&sleeve?'#171727':skin,0,-.298,0,.056,.255,.038)
 oval(lower,i&&sleeve?'#171727':skin,0,-.067,0,.058,.102,.056)
 pipe(lower,kit[3],-.252,-.209,.041,.045)
 pipe(lower,kit[1],-.239,-.23,.043,.044)
 oval(lower,keeper?'#fdf7de':skin,0,-.306,.009,keeper?.075:.047,.078,.05)
 oval(lower,skin,-s*.035,-.286,.039,.02,.038,.022)
 arm.push(shoulder);elbow.push(lower)
 const thigh=joint(hips,skin,.102*s,-.02,0,.081,.408,.063)
 oval(hips,shorts,.1*s,-.023,0,.104,.094,.128)
 pipe(thigh,shorts,-.269,.002,.11,.106,1.08)
 pipe(thigh,kit[0],-.27,-.255,.111,.111,1.085)
 pipe(thigh,kit[1],-.255,-.247,.111,.111,1.085)
 for(let j=-1;j<2;j++){
 const stripe=mesh(thigh,new T.BoxGeometry(.009,.237,.012),kit[0],.107*s,-.125,j*.024)
 stripe.rotation.z=s*.016
 }
 const shin=joint(thigh,skin,0,-.408,0,.066,.374,.044)
 oval(shin,kit[3],0,-.165,-.014,.069,.15,.071)
 pipe(shin,kit[3],-.39,-.085,.048,.071)
 pipe(shin,kit[1],-.124,-.109,.071,.071)
 pipe(shin,kit[0],-.147,-.134,.072,.072)
 oval(shin,shoe,0,-.392,.045,.076,.069,.151)
 oval(shin,shoe,0,-.413,.135,.077,.047,.113)
 oval(shin,'#161923',0,-.441,.074,.078,.018,.174)
 for(let j=0;j<3;j++){
 oval(shin,'#fff7e8',0,-.355-j*.009,.06+j*.024,.045,.007,.006)
 oval(shin,'#15162a',s*.071,-.396,.024+j*.025,.006,.033,.007).rotation.x=-.45
 for(const a of [-1,1])pipe(shin,'#201d21',-.475,-.45,.009,.013,1,.04*a,j*.11-.036)
 }
 leg.push(thigh);ankle.push(shin)
 }
 for(const g of [hips,body,head,...arm,...leg,...elbow,...ankle])batch(g)
 const scale=[1,.967,1.015,.963,1.025,1.04][build]
 root.scale.set(1,scale,1)
 return {root,hips,body,head,leg,arm,ankle,elbow}
}
export type Model=ReturnType<typeof athlete>
export function pose(m:Model,t:number,stride:number,speed:number,kick:number,lean:number,win:number,hero=false,dive=0){
 const {hips,body,head,leg,ankle,arm,elbow}=m
 hips.position.y=.915+Math.sin(t*2)*.003+Math.abs(Math.cos(stride))*.056*speed+win*Math.abs(Math.sin(t*6))*.17
 hips.rotation.z=hero?-.055:-dive*1.04
 hips.position.y-=Math.abs(dive)*.41
 body.rotation.set(.024+speed*.22+kick*.12,hero?.09:.16*Math.sin(stride)*speed,lean*.21)
 head.rotation.set(-.05+Math.sin(t*1.6)*.038,hero?-.38+Math.cos(t*.69)*.095:lean*.21,.02)
 for(let i=0;i<2;i++){
 const s=i?1:-1, f=Math.sin(stride)*s*speed
 arm[i].rotation.z=s*(.18+Math.abs(f)*.22+1.98*win+Math.abs(dive)*1.89+.46*Math.abs(kick)+.025*Math.cos(t*2))
 arm[i].rotation.x=.19+f*.72
 elbow[i].rotation.x=-.34-.91*speed
 leg[i].rotation.z=s*(hero?.196:.115)
 leg[i].rotation.x=-.12-f*.735-(i?kick*1.25:0)
 ankle[i].rotation.x=.185+Math.max(0,-Math.cos(stride)*s)*speed*1.07
 if(hero){arm[i].rotation.x=i?.07:.22;elbow[i].rotation.x=i?-.34:-.47;leg[i].rotation.x=i?-1.05:-.01;ankle[i].rotation.x=i?1.41:.12}
 }
}
export function football(pattern=0){
 // Twenty hexagons and twelve pentagons cut from the corners of an icosahedron.
 const g=new T.IcosahedronGeometry(1,0),v=g.attributes.position
 const points:T.Vector3[]=[],faces:number[][]=[]
 for(let i=0;i<v.count;i+=3){
 const f:number[]=[]
 for(let j=0;j<3;j++){const p=new T.Vector3().fromBufferAttribute(v,i+j)
 let k=points.findIndex(a=>a.distanceTo(p)<.001)
 if(k<0){k=points.length;points.push(p)}f.push(k)}
 faces.push(f)
 }
 const root=new T.Group();mesh(root,ballGeo.clone(),'#171423',0,0,0).scale.setScalar(.994)
 const corner=(a:number,b:number)=>points[a].clone().lerp(points[b],1/3).normalize()
 function panel(verts:T.Vector3[],dark=false){
 const ctr=verts.reduce((a,b)=>a.add(b),new T.Vector3()).normalize()
 const a:number[]=[]
 function tri(u:T.Vector3,v:T.Vector3,w:T.Vector3,n:number){
 if(n===0){a.push(...u.toArray(),...v.toArray(),...w.toArray());return}
 const uv=u.clone().add(v).normalize(),vw=v.clone().add(w).normalize(),wu=w.clone().add(u).normalize()
 tri(u,uv,wu,n-1);tri(uv,v,vw,n-1);tri(vw,w,wu,n-1);tri(uv,vw,wu,n-1)
 }
 verts.forEach(p=>p.lerp(ctr,.024).normalize())
 verts.forEach((p,i)=>tri(ctr,p,verts[(i+1)%verts.length],2))
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setAttribute('normal',new T.Float32BufferAttribute(a,3))
 mesh(root,geo,dark?['#101127','#233373','#211e31'][pattern]:['#fffaf5','#ffde18','#ff6b38'][pattern],0,0,0)
 }
 faces.forEach(f=>panel(f.flatMap((p,i)=>[corner(p,f[(i+1)%3]),corner(f[(i+1)%3],p)])))
 points.forEach((p,i)=>{
 const set=new Set(faces.filter(f=>f.includes(i)).flat());set.delete(i)
 const vs=[...set].map(n=>corner(i,n)),u=vs[0].clone().sub(p).normalize(),w=p.clone().cross(u)
 const ang=(v:T.Vector3)=>Math.atan2(v.clone().sub(p).dot(w),v.clone().sub(p).dot(u))
 panel(vs.sort((a,b)=>ang(a)-ang(b)),true)
 })
 batch(root);return root
}
