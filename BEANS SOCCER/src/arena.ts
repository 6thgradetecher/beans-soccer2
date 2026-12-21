import * as T from 'three'

// Static scenery is vertex-lit and batched into one mesh. The changing
// light palette never changes the dimensions of the playable court.
type Point = [number, number, number]
type Ink = string | T.Color
const tau = Math.PI * 2
const col = (c: Ink, n = 1) => new T.Color(c).multiplyScalar(n)
function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}
function texture(ctx: CanvasRenderingContext2D) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function buildArena(scene: T.Scene, arena: number, halfW: number, halfL: number, clearZ: number, goalW: number, classic = false) {
  let seed = 6187
  const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const pick = <A,>(arr: A[]) => arr[Math.floor(rnd() * arr.length)]
  const hill = arena === 0, stadium = arena === 1, bridge = arena === 2
  const air = ['#ffb792','#5878af','#4a6294','#bd85c7'][arena]
  const midnight = ['#805478','#142247','#141d38','#302558'][arena]
  scene.background = new T.Color(air)
  scene.fog = new T.Fog(air, 23, stadium ? 135 : 92)

  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  function face(ink: Ink, a: Point, b: Point, c: Point, d?: Point, bottom = 1) {
    const base = vertices.length / 3, color = col(ink), shade = col(color,bottom)
    for (const p of d ? [a,b,c,d] : [a,b,c]) {
      vertices.push(...p)
      const tint = p === a || p === b ? shade : color
      colors.push(tint.r, tint.g, tint.b)
    }
    indices.push(base, base+1, base+2)
    if (d) indices.push(base, base+2, base+3)
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,ink:Ink, shade = .82) {
    const l=x-w/2, r=x+w/2, t=y+h, b=z-d/2, f=z+d/2
    face(ink,[l,y,f],[r,y,f],[r,t,f],[l,t,f],shade)
    face(col(ink,1.22),[l,t,f],[r,t,f],[r,t,b],[l,t,b])
    face(col(ink,.54),[l,y,b],[l,y,f],[l,t,f],[l,t,b],shade)
    face(col(ink,hill?1.1:.72),[r,y,b],[r,y,f],[r,t,f],[r,t,b],shade)
    face(col(ink,.63),[l,y,b],[r,y,b],[r,t,b],[l,t,b])
    face(col(ink,.38),[l,y,f],[r,y,f],[r,y,b],[l,y,b])
  }
  function rod(a:Point,b:Point,r:number,ink:Ink, tip=r, segments=5) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const axis = new T.Vector3(...(Math.abs(dir.y)>.95?[1,0,0]:[0,1,0]) as Point)
    const u = dir.clone().cross(axis).normalize(), v = u.clone().cross(dir)
    const ring = (p: Point, radial:number, i:number): Point => {
      const theta=tau*i/segments
      return new T.Vector3(...p).addScaledVector(u,radial*Math.cos(theta)).addScaledVector(v,radial*Math.sin(theta)).toArray()
    }
    for(let i=0;i<segments;i++) face(col(ink,.85+.22*Math.cos(tau*i/segments)),ring(a,r,i),ring(a,r,i+1),ring(b,tip,i+1),ring(b,tip,i))
  }
  // Textured quads, in bottom-left to top-left winding order.
  function panel(mat:T.Material,a:Point,b:Point,c:Point,d:Point,u=1,v=1) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,u,0,u,v,0,v],2))
    g.setIndex([0,1,2,0,2,3])
    const mesh=new T.Mesh(g,mat)
    scene.add(mesh)
    return mesh
  }
  const sky=canvas(2048,1024)
  const grad=sky.createLinearGradient(0,100,0,800)
  grad.addColorStop(0,midnight)
  grad.addColorStop(.45,hill?'#df7889':midnight)
  grad.addColorStop(.8,hill?'#ffb36c':air)
  grad.addColorStop(1,hill?'#ffdf93':air)
  sky.fillStyle=grad
  sky.fillRect(0,0,2048,1024)
  if (!hill) {
    for(let i=0;i<1000;i++) {
      sky.fillStyle='rgba(255,255,255,'+rnd()*.85+')'
      sky.fillRect(rnd()*2048,rnd()*650,1.65,1.65)
    }
  }
  function disc(x:number,y:number,r:number,c:string) {
    sky.fillStyle=c
    sky.beginPath()
    sky.arc(x,y,r,0,tau)
    sky.fill()
  }
  const sx=hill?1140:1082, sy=hill?568:558
  const glow=sky.createRadialGradient(sx,sy,15,sx,sy,310)
  glow.addColorStop(0,hill?'#fff28f':'#d4b8ff88')
  glow.addColorStop(1,'#fff9ab00')
  sky.fillStyle=glow
  sky.fillRect(0,0,2048,1024)
  disc(sx,sy,hill?43:30,hill?'#fffac5':'#ffeff5')
  for(let i=0;i<55;i++) {
    const x=rnd()*2048,y=rnd()*475+210,w=rnd()*180+20
    sky.fillStyle=hill?pick(['#ffecae4a','#fff39e54','#f5908060']):'#eee9ff15'
    sky.beginPath()
    sky.moveTo(x-w,y)
    for(let j=-5;j<5;j++) sky.lineTo(x+w*j/5, y-(5-Math.abs(j))*(1+rnd()*3))
    sky.lineTo(x+w,y-4)
    sky.fill()
  }
  if(hill) {
    for(let i=0;i<3;i++){
      sky.beginPath()
      sky.moveTo(0,1024)
      for(let j=0;j<=260;j++) {
        const x=j*8
        const y=659+36*i - (207-23*i)*Math.pow(Math.sin((x-1124+i*14)/132),4)-32*Math.cos(x*.029+2*i)-rnd()*6
        sky.lineTo(x,y)
      }
      sky.lineTo(2048,1024)
      sky.fillStyle=['#df8383','#b8657c','#785370'][i]
      sky.fill()
    }
    for(let i=0;i<9;i++) {
      const x=980+rnd()*85, y=539+rnd()*38
      sky.strokeStyle='#784558'
      sky.lineWidth=1.5
      sky.beginPath()
      sky.moveTo(x-6,y-2)
      sky.quadraticCurveTo(x-2,y-2,x,y+1)
      sky.quadraticCurveTo(x+1,y-2,x+5,y-3)
      sky.stroke()
    }
  }
  panel(new T.MeshBasicMaterial({map:texture(sky),fog:false,side:T.DoubleSide}),[-110,-24,-85],[110,-24,-85],[110,86,-85],[-110,86,-85])

  // Paint the court in meters. A single baked map contains the paint wear,
  // floodlit edges, rule markings and stationary contact shadows.
  const W=halfW+2.5, L=halfL+3
  const floor=canvas(1536,2048)
  floor.setTransform(768/W,0,0,1024/L,768,1024)
  const paint=(c:string,x:number,z:number,w:number,d:number)=>{
    floor.fillStyle=c
    floor.fillRect(x,z,w,d)
  }
  paint(['#d67850','#21573e','#253958','#333056'][arena],-W,-L,2*W,2*L)
  const field=floor.createLinearGradient(-W,L*.5,W,-L*.6)
  field.addColorStop(0,['#145767','#1f7150','#1b4377','#3b4079'][arena])
  field.addColorStop(.5,['#2f928a','#3a965a','#29659c','#4e67a5'][arena])
  field.addColorStop(1,['#69b9a0','#49a562','#398bb8','#7479bd'][arena])
  floor.fillStyle=field
  floor.fillRect(-halfW-.34,-halfL-.34,halfW*2+.68,halfL*2+.68)
  floor.save()
  floor.beginPath()
  floor.rect(-halfW-.34,-halfL-.34,halfW*2+.68,halfL*2+.68)
  floor.clip()
  for(let j=-halfL-.34;j<halfL;j+=halfL/3) paint(stadium?'#06382624':'#06274c0f',-W,j,2*W,halfL/6)
  if(!stadium) {
    for(let j=-12;j<=12;j++){
      const n=j*2.7
      paint('#061c3920',n,-L,.015,L*2)
      paint('#ffeeb025',n+.018,-L,.011,L*2)
      paint('#061c3920',-W,n,W*2,.015)
    }
    // Irregular paint scuffs and chips.
    for(let j=0;j<6800;j++){
      const x=(rnd()*2-1)*W,z=(rnd()*2-1)*L
      paint(rnd()>.5?'#fff3d617':'#11294719',x,z,rnd()**7*.19+.012,rnd()*.058)
    }
  }
  floor.restore()
  const white='#fff8dc', accent=['#ffcf6a','#e8ffb4','#83eaf8','#fdbdfa'][arena]
  function arc(x:number,z:number,r:number,a=0,b=tau){
    floor.beginPath()
    floor.arc(x,z,r,a,b)
    floor.stroke()
  }
  function spot(x:number,z:number,r:number) {
    floor.fillStyle=white
    floor.beginPath()
    floor.arc(x,z,r,0,tau)
    floor.fill()
  }
  floor.lineWidth=.092
  floor.strokeStyle=white
  floor.strokeRect(-halfW,-halfL,halfW*2,halfL*2)
  for(const sign of [-1,1]){
    floor.save()
    floor.scale(1,sign)
    arc(-halfW,-halfL,.64,0,tau/4)
    arc(halfW,-halfL,.64,tau/4,tau/2)
    if(sign===1 || classic){
      const area=goalW/2+2.15
      paint('#0d295528',-area,-halfL,2*area,3.15)
      floor.strokeRect(-area,-halfL,2*area,3.15)
      arc(0,-halfL+2.55,2.1,.29,Math.PI-.29)
      spot(0,-halfL+3.98,.11)
      paint('#0d173d57',-goalW/2-.12,-halfL-1.3,goalW+.24,1.37)
      paint('#0d173d21',-goalW/2-.5,-halfL,goalW+.15,.29)
    }
    floor.restore()
  }
  const center=classic?0:clearZ
  arc(0,center,2.18)
  spot(0,center,.13)
  paint(white,-halfW,center-.045,halfW*2,.09)
  if(!classic){
    for(const side of [-1,1]) {
      floor.save()
      floor.scale(side,1)
      for(let i=0;i<3;i++){
        const x=halfW-1.05-i*.62
        floor.fillStyle=accent
        floor.beginPath()
        floor.moveTo(x-.24,center+.29)
        floor.lineTo(x,center+.49)
        floor.lineTo(x+.24,center+.29)
        floor.lineTo(x+.24,center+.5)
        floor.lineTo(x,center+.7)
        floor.lineTo(x-.24,center+.5)
        floor.fill()
      }
      floor.restore()
    }
  }
  const vignette=floor.createRadialGradient(0,0,2,0,0,halfL*1.3)
  vignette.addColorStop(0,'#100c3000')
  vignette.addColorStop(.65,'#100c300e')
  vignette.addColorStop(1,'#100c306e')
  floor.fillStyle=vignette
  floor.fillRect(-W,-L,2*W,2*L)
  for(const side of [-1,1]){
    floor.save()
    floor.scale(side,1)
    const shade=floor.createLinearGradient(halfW-.9,0,halfW+1.1,0)
    shade.addColorStop(0,'#0b103300')
    shade.addColorStop(1,'#0b10337a')
    floor.fillStyle=shade
    floor.fillRect(halfW-.9,-L,2.35,2*L)
    if(hill){
      // Long evening shadows from the cage.
      floor.fillStyle='#16133421'
      for(let n=-halfL-3;n<halfL+2;n+=3.5) {
        floor.beginPath()
        floor.moveTo(halfW+1.1,n)
        floor.lineTo(halfW-1.75,n+2.76)
        floor.lineTo(halfW-1.75,n+2.9)
        floor.lineTo(halfW+1.1,n+.16)
        floor.fill()
      }
    }
    floor.restore()
  }
  // Fine-grain aggregate. A little variation survives the mipmaps.
  const pixels=floor.getImageData(0,0,1536,2048)
  for (let i=0;i<pixels.data.length;i+=4) {
    const noise=(rnd()-.5)*(stadium?31:22)
    pixels.data[i]+=noise
    pixels.data[i+1]+=noise
    pixels.data[i+2]+=noise
  }
  floor.putImageData(pixels,0,0)
  panel(new T.MeshBasicMaterial({map:texture(floor),side:T.DoubleSide}),[-W,0,L],[W,0,L],[W,0,-L],[-W,0,-L])

  // Wire and rope are alpha-textured, so the net has a readable silhouette
  // even when every cell is smaller than one pixel on a phone.
  function netMaterial(chain:boolean) {
    const tex=canvas(64,64)
    tex.lineWidth=chain?3.1:4.8
    tex.strokeStyle=chain?(hill?'#24223a':'#151a35'):'#fff5de'
    tex.beginPath()
    if(chain) {
      tex.moveTo(0,0)
      tex.lineTo(64,64)
      tex.moveTo(64,0)
      tex.lineTo(0,64)
    } else {
      tex.moveTo(1,0)
      tex.lineTo(1,64)
      tex.moveTo(0,1)
      tex.lineTo(64,1)
    }
    tex.stroke()
    const map=texture(tex)
    map.wrapS=map.wrapT=T.RepeatWrapping
    return new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true,opacity:chain?.64:.88,depthWrite:false})
  }
  const net=netMaterial(false)
  const g=goalW/2, H=2.2
  for(const sign of classic?[1,-1]:[1]) {
    const f=-halfL*sign, b=f-sign*1.32,t=f-sign*.86
    panel(net,[-g,0,b],[g,0,b],[g,H,t],[-g,H,t],34,14)
    panel(net,[-g,H,f],[g,H,f],[g,H,t],[-g,H,t],34,5)
    for (const x of [-g,g]) {
      panel(net,[x,0,b],[x,0,f],[x,H,f],[x,H,t],7,14)
      rod([x,0,f],[x,H+.058,f],.071,'#fffdfa',.071,10)
      for(const h of [.17,1.94]) rod([x,h,f],[x,h+.123,f],.073,'#ff543c',.073,10)
      rod([x,H,f],[x,H,t],.032,'#ccd2da')
      rod([x,.03,b],[x,H,t],.028,'#ced4d6')
      rod([x,.025,f],[x,.025,b],.034,'#c5c4cc')
    }
    rod([-g,H,f],[g,H,f],.073,'#fffdfa',.073,10)
    rod([-g,H,t],[g,H,t],.031,'#dde0e7')
    rod([-g,.03,b],[g,.03,b],.033,'#b7b8ce')
  }

  const steel=hill?'#41303e':'#29324a'
  const fx=halfW+1.15, fz=-halfL-2.2
  const deck=hill?'#b25c47':stadium?'#174632':bridge?'#252e49':'#383651'
  box(0,-1.04,0,W*2+(stadium?36:10),1,2*L+(stadium?36:8),deck)
  // Hand-painted ribbon of waves, stripes and radiating circles.
  const mural=canvas(2048,128)
  const subs = [
    ['#154757','#f96841','#ffd268','#23a58d','#f8f1d0'],
    ['#142751','#35b6f5','#7e5aee','#164597','#c6f1ff'],
    ['#1e2246','#0078c7','#ff9942','#3a43b5','#90e4fa'],
    ['#291c54','#8c52dd','#ed6498','#4356bd','#cedfff']
  ][arena]
  mural.fillStyle=subs[0]
  mural.fillRect(0,0,2048,128)
  for(let i=0;i<8;i++) {
    mural.save()
    mural.translate(i*256,0)
    mural.beginPath()
    mural.rect(0,0,256,128)
    mural.clip()
    if(i%4===0){
      for(let k=0;k<8;k++){
        mural.fillStyle=subs[(i+k)%4]
        mural.beginPath()
        mural.arc(128,128,128-k*16,Math.PI,tau)
        mural.fill()
      }
    } else if(i%4===1) {
      mural.transform(1,0,-.8,1,0,0)
      for(let k=0;k<12;k++){
        mural.fillStyle=subs[k%4]
        mural.fillRect(k*32,0,33,128)
      }
    } else if(i%4===2) {
      for(let k=0;k<4;k++){
        mural.beginPath()
        mural.moveTo(0,-20+k*38)
        mural.bezierCurveTo(62,120+k*38,183,-88+k*38,256,21+k*38)
        mural.lineTo(256,130)
        mural.lineTo(0,130)
        mural.fillStyle=subs[3-k]
        mural.fill()
      }
    } else {
      for(let k=0;k<8;k++){
        mural.fillStyle=subs[k%3+1]
        mural.beginPath()
        mural.moveTo(k*32,-6)
        mural.lineTo(k*32+64,132)
        mural.lineTo(k*32-2,132)
        mural.fill()
      }
    }
    mural.restore()
  }
  const design=texture(mural)
  design.wrapS=T.RepeatWrapping
  const pattern=new T.MeshBasicMaterial({map:design,side:T.DoubleSide})
  const fence=netMaterial(true)
  function boundary(x1:number,z1:number,x2:number,z2:number) {
    const len=Math.hypot(x2-x1,z2-z1)
    const h=stadium?.84:hill?.69:.63, top=hill?3.85:4.5
    panel(pattern,[x1,0,z1],[x2,0,z2],[x2,h,z2],[x1,h,z1],len/14,1)
    rod([x1,h,z1],[x2,h,z2],.046,steel)
    rod([x1,.046,z1],[x2,.046,z2],.06,steel)
    if(stadium)return
    panel(fence,[x1,h,z1],[x2,h,z2],[x2,top,z2],[x1,top,z1],len/.37,(top-h)/.48)
    rod([x1,top,z1],[x2,top,z2],.038,steel)
    rod([x1,top-.19,z1],[x2,top-.19,z2],.014,steel)
    for(let i=0,n=Math.ceil(len/3.55);i<=n;i++) {
      const x=x1+(x2-x1)*i/n,z=z1+(z2-z1)*i/n
      rod([x,0,z],[x,top+.09,z],.041,steel)
      rod([x,.18,z],[x,h+.1,z],.067,steel)
      rod([x,top-.035,z],[x,top+.1,z],.05,hill?'#ff974d':'#91d7ef')
    }
  }
  boundary(-fx,fz,fx,fz)
  for(const side of [-1,1]) boundary(side*fx,fz,side*fx,halfL+2)
  // Only a low curb on the camera side, to keep players visible.
  box(0,0,halfL+2.15,fx*2,.19,.18,steel)

  const aura=canvas(128,128)
  const lampLight=aura.createRadialGradient(64,64,0,64,64,64)
  lampLight.addColorStop(0,'#fffbd2ee')
  lampLight.addColorStop(.17,'#ffdc9a8c')
  lampLight.addColorStop(.47,'#ffca713e')
  lampLight.addColorStop(1,'#ffc14a00')
  aura.fillStyle=lampLight
  aura.fillRect(0,0,128,128)
  const halo=new T.SpriteMaterial({map:texture(aura),color:hill||bridge?'#ffca7c':'#99d6ff',depthWrite:false,blending:T.AdditiveBlending,opacity:.75})
  function light(x:number,y:number,z:number,w:number,h:number) {
    const glow=new T.Sprite(halo)
    glow.position.set(x,y,z)
    glow.scale.set(w,h,1)
    scene.add(glow)
  }
  function tower(x:number,z:number,H:number) {
    rod([x,0,z],[x,H,z],.1,steel,.052)
    box(x,0,z,.31,.92,.31,'#4a4255')
    box(x,H-.64,z,.15,.78,.15,steel)
    box(x,H-.22,z,1.56,.85,.17,steel)
    box(x,H+.17,z,1.63,.05,.23,'#72808e')
    for(let j=-1;j<=1;j++)for(let k=0;k<2;k++){
      box(x+j*.485,H+.09-k*.38,z+.09,.43,.32,.04,'#fff4bc')
    }
    light(x,H-.18,z+.26,5.5,4.1)
  }
  if(!stadium){
    for(const side of [-1,1]) {
      tower(side*(fx-.9),fz-.76,hill?7.25:6.65)
      tower(side*(fx+.46),halfL*.51,7.75)
      const seat=hill?'#e88645':'#6d85ab'
      const x=side*(fx-3),z=fz-.76
      for (let j=0;j<3;j++){
        box(x,.5,z-.16+j*.17,3.3,.1,.15,seat)
        box(x,.74+.17*j,z-.27,3.3,.15,.09,seat)
      }
      for (const offset of [-1.3,1.3]) {
        box(x+offset,.01,z,.11,.5,.54,steel)
        box(x+offset,.5,z-.31,.11,.71,.1,steel)
      }
    }
  }

  function cable(x1:number,x2:number,y1:number,y2:number,z:number,sag:number,flags=false){
    const point=(t:number):Point=>[x1+(x2-x1)*t,y1+(y2-y1)*t-sag*t*(1-t)*4,z]
    const count=Math.ceil((x2-x1)/.93)
    for(let i=0;i<count;i++){
      const a=point(i/count),b=point((i+1)/count)
      rod(a,b,.014,'#382542',.014,3)
      if(flags){
        const p=point((i+.5)/count)
        face(pick(['#ff7842','#fff0ae','#ffc234','#46cdba','#c74049']),point((i+.11)/count),point((i+.87)/count),[p[0]+.19,p[1]-.49,p[2]+rnd()*.25])
      }
    }
  }
  function palm(x:number,z:number,h:number,lean:number) {
    // Curving trunk with ringed bark, split leaves with individual leaflets.
    const path=(t:number):Point=>[x+lean*t*t,h*t,z+.42*t]
    for(let i=0;i<18;i++){
      rod(path(i/18),path((i+1)/18),.2-i*.0045,i%3?'#55323b':'#754139',.18-i*.0045)
    }
    const [X,Y,Z]=path(1)
    for(let k=0;k<14;k++) {
      const a=k*2.4, dx=Math.cos(a),dz=Math.sin(a),w=2.2+rnd()*1.73
      const slope=k<5?3.7:1.7, bend=2.9+rnd()*1.25
      const p=(t:number):Point=>[X+w*dx*t,Y+t*(slope-bend*t),Z+w*dz*t]
      const leaf=pick(['#143942','#254e44','#15443d','#345846','#294242'])
      for(let j=0;j<12;j++){
        const A=p(j/12),B=p((j+1)/12)
        const span=.43*Math.sin(Math.PI*(j+.9)/13)
        for (const s of [-1,1]){
          const side=col(leaf,s===1?1.18:.82)
          const edge=p((j+1.36)/12), v=span*(.86+rnd()*.4)
          face(side,A,B,[edge[0]+s*dz*v,edge[1]-.65*v,edge[2]-s*dx*v])
        }
      }
    }
  }

  if(hill){
    // Staggered streets follow the two sides of a valley. The lower saddle
    // opens a sight line through the terraces to the evening sun.
    box(0,-1.7,0,125,.53,120,'#a4594c')
    for(const s of [-1,1]){
      box(s*(fx+10),-1,0,3.8,.052,110,'#63525f')
      for(let i=-12;i<=12;i++){
        box(s*(fx+10),-.94,i*4,.075,.05,1.7,'#ffdd95')
        box(s*(fx+15.5),-1.46,i*4,6,2+(i%3)*.5,3.91,'#cb7454')
        box(s*(fx+15.5),.55+(i%3)*.5,i*4,6.13,.18,4,'#934553')
      }
    }
    const stucco=['#e16f52','#bd4f42','#ffb252','#eb9061','#ef9269','#f6bc84','#e6a85c','#edb486','#e7a688','#d66854','#eca16e','#ffa966','#598995','#4d9392','#528b9e','#609293','#bb6263','#937496']
    const dark='#44354c'
    function home(x:number,y:number,z:number,w:number,h:number,d:number,row:number) {
      const paint=pick(stucco), base=col(paint,.76+(.43*rnd()))
      const roof=pick(['#934452','#7c484d','#733f4e','#9c4c45','#903f3c'])
      box(x,y-h,z-d/2,w,h,d,base,.48)
      box(x,y-.18,z-d/2,w+.31,.2,d+.33,roof)
      if(row<4) box(x,y-.07,z+.177,w+.31,.069,.035,'#ffbc79')
      const stories=h>4.1?2:1, cols=w>4.5?3:2
      for(let i=0;i<stories;i++){
        const ledge=y-i*2.3-1.83
        for(let j=0;j<cols;j++){
          const X=x-w/2+w*(j+.5)/cols
          const glass=rnd()>.56?pick(['#ffc764','#ffffb7','#ffe689','#ffaf47']):pick([dark,'#543049','#37516a','#5f3949'])
          const ww=.56+rnd()*.5
          const windowZ=z+.042
          if(row<3){
            face(col(base,.36),[X-ww*.5-.11,ledge-.03,z+.026],[X+ww*.5+.11,ledge-.03,z+.026],[X+ww*.5+.11,ledge+1.09,z+.026],[X-ww*.5-.11,ledge+1.09,z+.026])
            box(X,ledge-.1,z+.086,ww+.3,.085,.21,'#cca28a')
            if(j===1 && rnd()<.24)box(X,ledge+1.05,z+.22,ww+.45,.16,.69,pick(['#387781','#d4573e','#ed8f3d']))
          }
          face(glass,[X-ww*.5,ledge,windowZ],[X+ww*.5,ledge,windowZ],[X+ww*.5,ledge+.96,windowZ],[X-ww*.5,ledge+.96,windowZ],.67)
          if(row<4)face(dark,[X-.031,ledge,windowZ+.01],[X+.031,ledge,windowZ+.01],[X+.031,ledge+.96,windowZ+.01],[X-.031,ledge+.96,windowZ+.01])
        }
        if(!i && rnd()<.31 && row<3){
          box(x,ledge-.24,z+.3,w-.39,.16,.74,col(base,.74))
          box(x,ledge+.38,z+.66,w-.39,.064,.063,dark)
          for(let n=0;n<=8;n++)box(x-w/2+.21+n*(w-.42)/8,ledge-.08,z+.66,.04,.49,.04,dark)
        }
      }
      if (rnd()>.64) {
        const x0=x+w*.24
        rod([x0,y,z-.85],[x0,y+1.06,z-.85],.46,'#394354',.54,8)
        box(x0,y+1,z-.85,1.12,.11,1.12,'#272c45')
      }
      if(rnd()<.33) {
        const x0=x-w*.19
        box(x0,y,z-1,.045,1.7,.045,steel)
        box(x0,y+1.54,z-1,1.06,.052,.048,steel)
        box(x0,y+1.27,z-1,.61,.04,.043,steel)
      }
    }
    for(let row=0;row<7;row++){
      let x=-32-row*4
      while(x<32+row*4) {
        const w=3.1+rnd()*3.45
        const ax=x+w/2, elevation=Math.min(1,Math.abs(ax-5)/16)
        const y=2.32+row*.94+elevation*(2.32+row*.72)+rnd()*2.62
        const z=fz-5.3-row*4-rnd()*1.6
        const h=4.6+rnd()*1.1
        home(ax,y,z,w-.07,h,4.21,row)
        if(row===0&&y>h)home(ax,y-h,z+.16,w-.07,y-h+.72,4,0)
        x+=w
      }
    }
    for(const s of [-1,1]) {
      for(let i=0;i<9;i++){
        const x=s*(fx+5+rnd()*2), z=fz+3.2+i*4.55
        const h=3.5+rnd()*3
        box(x,-.16,z,4,h,4.58,pick(stucco))
        box(x,h-.16,z,4.39,.19,4.76,'#ab5950')
        for(let n=0;n<2;n++)box(x-s*2,h-1.86,z-1+n*2,.06,1.09,.84,pick(['#664250','#ffc075']))
        box(x-s*2,.01,z+.85,.1,2.1,1.14,steel)
        box(x-s*2.21,2.14,z+.85,.67,.13,1.55,'#df5e36')
        box(x-s*2.01,.95,z-1,.11,1.1,.81,'#423346')
        box(x-s*2.05,.85,z-1,.21,.12,1,'#d99870')
        box(x-s*2.03,.07,z,.09,.21,4.5,'#875053')
      }
    }
    for(let i=0;i<190;i++){
      const x=rnd()*50-25,z=fz-3.1-rnd()*2.4,h=.4+rnd()*2
      const leaf=pick(['#205454','#22473e','#2a4f43','#357968','#316452'])
      for(let j=0;j<4;j++){
        const w=.23+rnd()*.51
        face(leaf,[x-w,0,z],[x+w,0,z],[x+(rnd()-.5)*1.6,h+rnd()*.63,z-.2],undefined,.48)
      }
    }
    for(const s of [-1,1]){
      palm(s*(fx+3),fz-3,9.3+s*.72,-s*2.2)
      palm(s*(fx+2.6),fz-1.3,6.35,s*1.1)
      palm(s*(fx+2.6),-halfL*.33,8.65,-s*1.2)
      palm(s*(fx+2.4),halfL*.43,7.91,-s*.9)
      const x=s*(fx+5.51)
      rod([x,0,fz-3],[x,8.5,fz-3],.16,'#53323a',.1)
      box(x,7.97,fz-3,1.8,.12,.13,steel)
    }
    palm(-4.7,fz-4.8,7.3,-1.1)
    cable(-fx-5.5,fx+5.5,8,8,fz-3,2.14)
    cable(-fx-5.5,fx+5.5,7.9,7.9,fz-3,2.42)
    cable(-fx-5.5,fx+5.5,7.5,7.3,fz-3,3.27)
    cable(-fx+.9,fx-.9,6.22,6.22,fz-.78,1.49,true)
  }

  if(stadium) {
    // A sloped bowl with two tiers, crowd cards, a ribbon board, and
    // overhanging roof. The back quadrant stays open above the camera.
    const p=(a:number,r:number,y:number):Point=>[Math.sin(a)*(W+8+r),y,-Math.cos(a)*(L+7+r)]
    const crowd=['#5082bc','#274987','#425496','#354999','#bbcddd','#ffb959','#f8584b','#46bcd3','#f8e28a','#35b472']
    const n=56
    for(let i=-n*.375;i<n*.375;i++){
      const a=i*tau/n, b=(i+1)*tau/n
      const section=(r1:number,y1:number,r2:number,y2:number,c:string)=>{
        face(c,p(a,r1,y1),p(b,r1,y1),p(b,r2,y2),p(a,r2,y2),.55)
      }
      section(0,0,0,1.44,'#24314d')
      section(0,1.44,8,7.73,'#293d65')
      section(8,7.7,8,9.6,'#122345')
      section(6.2,8.7,8,9.62,'#29334d')
      section(6.2,8.45,6.2,9.43,'#2b52a9')
      section(6.2,8.61,6.2,8.7,'#5adcff')
      section(6.2,9.41,6.2,9.52,'#ffdf73')
      section(6.2,9.5,16,17,'#213259')
      section(16,17,16,19.3,'#263b60')
      section(16,19.3,0,21.7,'#283d69')
      section(0,21.65,0,22.28,'#e0ecff')
      section(0,21.6,0,21.76,'#ffd76b')
      rod(p(a,16,19.15),p(a,0,21.5),.1,'#6480a1')
      rod(p(a,16,18.86),p(a,6,20.13),.053,'#7399bb')
      if(i%3===0){
        const [x,y,z]=p(a,1,20.84)
        box(x,y,z,2.3,.75,.6,'#f3fcff')
        light(x,y,z+.36,10,6)
      }
      for(let row=0;row<21;row++){
        const high=row>=10
        const r=high?6.48+(row-10)*.85:row*.78+.17
        const y=high?9.51+(r-6.2)*.766:1.44+r*.787
        for(let j=0;j<7;j++){
          if(rnd()<.12||(!i&&row<5)) continue
          const t=a+(b-a)*((j+rnd()*.31+.15)/7)
          const h=.31+rnd()*.28
          face(pick(crowd),p(t,r,y),p(t+.01,r,y),p(t+.01,r,y+h),p(t,r,y+h),.69)
          if(rnd()>.13)face(pick(['#e8c3a4','#96736e','#cc8065','#cab7b8']),p(t+.002,r,y+h),p(t+.008,r,y+h),p(t+.008,r,y+h+.17),p(t+.002,r,y+h+.17))
        }
      }
    }
    box(0,0,-L-7,5.3,3.46,6.35,'#22314b')
    box(0,.02,-L-3.78,4.66,3.02,.11,'#0c1225')
    box(0,3.21,-L-3.74,4.8,.11,.13,'#77d4ff')
  }

  if(bridge||arena===3) {
    // Layered city. Window patterns vary by floor instead of flickering
    // independently, giving each tower its own silhouette and light level.
    for(let layer=0;layer<3;layer++){
      let edge=-65
      while(edge<65) {
        const w=3.8+rnd()*6, x=edge+w*.5, z=fz-9-layer*13-rnd()*6
        const y=1.2+(rnd()**1.6)*(12+layer*6)+Math.min(7,Math.abs(x-9)*.27)
        const color=pick(bridge?['#122242','#263956','#16365b','#294268']:['#35294c','#40335e','#25244e','#403c70','#302547'])
        box(x,-6,z,w,y+6,6,color,.37)
        box(x,y,z,w*.68,rnd()*1.52,3.41,col(color,.87))
        if(rnd()<.35){
          const h=rnd()*4+.52
          rod([x,y,z],[x,y+h,z],.075,steel)
          box(x,y+h,z,.13,.14,.16,'#ff4d68')
        }
        const n=Math.floor(w/.85),c=pick(['#8cdfff','#f49eaa','#ffc988','#e5f4ff','#9c9eff'])
        for(let j=y-1;j>-1;j-=1.1) {
          const density=.14+rnd()*.56
          for(let k=0;k<n;k++) if(rnd()<density) {
            const X=edge+(k+.23)*(w/n),Z=z+3.012
            face(col(c,.32+rnd()*.66),[X,j,Z],[X+.46,j,Z],[X+.46,j+.5,Z],[X,j+.5,Z])
          }
        }
        edge+=w+.28+rnd()
      }
    }
    if(bridge) {
      box(0,-1.7,0,125,.53,120,'#182235')
      for(const s of [-1,1]) {
        const x=s*(fx+4.3)
        box(x,0,0,3.3,8.3,2*L+13,'#2f425b')
        for(let j=-1;j<4;j++){
          const z=fz-3.2+j*9.5
          box(x,0,z,2.56,9.5,2.86,'#52647b')
          box(x,0,z,2.57,.41,2.89,'#152139')
          box(x,.42,z,2.58,.41,2.91,'#ee984d')
          box(x,7.8,z,4.95,1.35,3.1,'#475872')
        }
      }
      for(let i=-1;i<=1;i++){
        const x=i*(fx+.97)
        box(x,0,fz-5.2,2.25,9.36,2.73,'#4a5874')
        box(x,7.4,fz-5.2,4.12,1.4,2.84,'#465873')
        for(let j=0;j<3;j++)box(x,.35+j*.48,fz-5.2,2.27,.26,2.81,'#ffa24e')
      }
      for(const s of [-1,1]){
        // Alternating expansion panels, wall-wash lamps and guard rails.
        const x=s*(fx+2.61)
        for(let i=0;i<8;i++){
          const z=fz-1+i*5.9
          box(x,0,z,.29,8.28,.6,'#414d69')
          box(x-.19*s,1.37,z,.12,.48,.65,'#ff9450')
          box(x-.19*s,2.09,z,.12,.11,.65,'#ff9450')
          box(x-.21*s,4.73,z,.18,1.48,.26,'#ffce88')
          if(i<5)light(x-.29*s,5.45,z,2,4)
        }
        for(const y of [.45,2.87,6.34])box(x-.15*s,y,0,.22,.15,L*2+12,'#151e3a')
      }
      // Spans stop behind the court, leaving the overhead camera volume free.
      box(0,9.04,fz-7,84,2.3,10,'#485877')
      box(0,11.3,fz-2.05,84,.09,.13,'#aec5d5')
      box(0,8.95,fz-2,84,.24,.23,'#223048')
      for(let j=0;j<6;j++)box(0,8.52,fz-2.34-j*1.51,84,.54,.65,'#30435f')
      for(let i=-5;i<=5;i++){
        box(6*i,9.55,fz-1.96,3.1,.16,.24,'#ffb459')
        box(6*i,8.39,fz-2.62,2.2,.12,.32,'#ffe2a2')
        light(6*i,8.42,fz-2.2,6,3)
      }
    } else {
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const x=s*(fx+1.7),z=fz+i*7
        box(x,0,z,2.56,1.63,3,'#514d69')
        box(x,1.63,z,2.73,.11,3.2,'#777b9d')
        for(let j=0;j<6;j++)box(x, .23+j*.19,z+1.51,1.98,.094,.02,'#292a46')
      }
      for(const s of [-1,1]){
        box(s*(fx+4.13),0,0,.18,.83,2*L+7,'#2e2844')
        box(s*(fx+4.13),.83,0,.27,.075,2*L+7,'#ca81f1')
        for(let j=0;j<10;j++){
          const X=s*(fx+9+rnd()*2), Z=fz-8+5.4*j
          const h=-3+rnd()*10
          box(X,-17,Z,6.3,h+17,5.36,pick(['#372550','#251d3d','#402f61']))
          for(let y=h-1;y>-14;y-=1.24)for(let k=0;k<5;k++){
            if(rnd()<.34)box(X-s*3.16,y,Z-2+k,.06,.47,.47,pick(['#ffbb75','#849fee','#ff97bd']))
          }
        }
      }
      box(0,-18,0,140,.5,140,'#412b58')
      box(0,.25,fz-1.93,2*W+6,.12,.1,'#e889ff')
      box(0,1.74,fz-1.93,2*W+6,.07,.08,'#55bff6')
    }
  }

  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  const shell=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  shell.name='Arena'
  scene.add(shell)
}

