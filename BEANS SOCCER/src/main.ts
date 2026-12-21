import './style.css'
import {cfg,save,arenas,players,cams} from './data'
import {home,root,$,shell,row,msg,picker,training,career} from './ui'
import {setup,render} from './world'
import {step,createMatch,type Match,type Options} from './sim'
import {readInput,bindControls,resetControls} from './controls'
import {options} from './options'
import {drills} from './drills'
import {mountHUD,updateHUD} from './hud'
import {wake,quiet,click,soundMatch} from './audio'
import {Network} from './network'
import {renderLobby} from './lobby'
import {refresh,account,showOnline,showAccount} from './online'
import {locker} from './locker'

let state:Match|null=null,seat=0,remote=false,paused=false,drill=-1,rival=-1,page='home',last=0,acc=0
let current:Options
const net=new Network(networkChanged,snapshot)
const invite=new URLSearchParams(location.search)
const code=invite.get('room')||'',watch=invite.get('watch')==='1'
function menu(){
 if(net.status!=='idle')net.leave()
 if(location.search)history.replaceState(null,'',location.pathname)
 resetControls();quiet();state=null;seat=0;paused=remote=false;drill=rival=-1
 page='home';setup();home(account?.name||'')
}
function networkChanged(){
 if(net.status==='idle')return
 if(net.status==='error'){const error=net.error;menu();navigate('online');msg(error);return}
 if(net.status==='playing'){
 if(page==='result'&&net.match?.phase==='final')results(net.match)
 return
 }
 page='room';resetControls();quiet();state=null;remote=true;paused=false;drill=rival=-1
 if(net.status==='lobby'&&location.search)history.replaceState(null,'',location.pathname)
 setup()
 if(net.status==='connecting')shell('Connecting',row('home','X','Cancel'))
 else renderLobby(net,root,menu)
}
function snapshot(match:Match){
 if(location.search)history.replaceState(null,'',location.pathname)
 const newMatch=!state||!remote||page==='room'||page==='result'&&match.phase!=='final'
 state=match;seat=net.seat;remote=true
 if(newMatch){setup(state,seat,net.room?.arena);showHUD()}
 if(state.phase==='final'&&page!=='result'){results(state);void refresh()}
}
function showHUD(){
 if(!state)return
 paused=false;page='game';acc=0;last=performance.now()
 mountHUD(state,seat,remote,drill);bindControls(pause,camera)
}
function camera(){
 cfg.cam=(cfg.cam+1)%3;save();msg(cams[cfg.cam])
}
function pause(){
 if(!state||page==='result')return
 if(paused){showHUD();return}
 paused=true;page='pause';resetControls();quiet()
 shell(remote?'Match continues':'Paused',row('resume','Play','Resume',true)+
 (!remote?row('reset','RotateCcw','Restart'):'')+row('camera','Camera','Camera · '+cams[cfg.cam])+
 row('controls','Keyboard','Controls')+row('settings','Settings','Settings')+row('home','ArrowLeft',remote?'Leave match':'Main menu'),'resume')
}
function launch(){
 state=createMatch(current);seat=0;remote=false;setup(state);wake();showHUD()
}
function local(practice=false,index=-1,ladder=-1){
 drill=index;rival=ladder
 const size=practice?(drills[index]?.size||1):ladder>=0?1:cfg.size
 const roster=Array.from({length:size*2},(_,i)=>(cfg.build+i)%6)
 if(ladder>=0)roster[1]=(ladder+1)%6
 current={size,roster,practice,difficulty:ladder>=0?ladder+1:cfg.difficulty,classic:!practice&&ladder<0&&cfg.classic,
 seed:Math.floor(Math.random()*2147483646)+1,
 upgrades:ladder>=0?[Math.min(20,Math.floor(cfg.xp[cfg.build]/100))]:[],
 builds:ladder<0&&cfg.custom.length===5?[cfg.custom]:[]}
 launch()
}
function results(s:Match){
 const side=seat<s.size?0:1, won=s.scores[side]>s.scores[1-side],tie=s.scores[0]===s.scores[1]
 const stats=s.stats[Math.max(0,seat)]
 let reward=''
 if(!remote&&page!=='result'){
 cfg.played++;if(won)cfg.won++
 const winKey=s.size+'-'+s.difficulty
 if(won&&!cfg.wins.includes(winKey))cfg.wins.push(winKey)
 if(rival>=0){
 if(won&&cfg.ladder===rival)cfg.ladder++
 const xp=(won?85:30)+Math.min(15,stats.goals*5)
 cfg.xp[cfg.build]=Math.min(2900,cfg.xp[cfg.build]+xp)
 reward='<div class="details">+'+xp+' XP · '+players[cfg.build].alias+' · Level '+(1+Math.floor(cfg.xp[cfg.build]/100))+'</div>'
 }
 save()
 }
 page='result';paused=true;quiet();resetControls()
 const voted=net.room?.slots[seat]?.rematch
 shell(seat<0?'Full time':tie?'Draw':won?'Victory':'Defeat',
 '<h3>Gold '+s.scores[0]+' &nbsp;–&nbsp; '+s.scores[1]+' Red</h3>'+
 (seat>=0?'<p>'+stats.goals+' goals · '+stats.shots+' shots · '+stats.passes+' passes · '+stats.steals+' steals</p>':'')+
 reward+(seat>=0?row(voted?'waiting':'rematch','RotateCcw',voted?'Waiting for votes':'Rematch',true):'')+
 (won&&rival>=0&&rival<9?row('rival'+(rival+1),'Trophy','Next rival'):'')+row('home','ArrowLeft','Main menu'))
}
function navigate(a:string){
 if(location.protocol==='file:'&&(a==='online'||a==='account')){
 shell('Offline edition','<p>Open the full website with <b>Start Beans Soccer.cmd</b> from the R1 ZIP for sign-in and online rooms.</p>'+row('cpu','Play','Play vs CPU',true)+row('practice','Target','Training'));return
 }
 if(a==='home')return menu()
 if(a==='mute'){cfg.fx=!cfg.fx;save();wake();return home(account?.name||'')}
 if(a==='full'){
 const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
 p?.catch(()=>msg('Fullscreen unavailable'));return
 }
 if(a==='camera'){camera();if(paused){paused=false;pause()}return}
 if(a==='pause')return pause()
 if(a==='resume')return showHUD()
 if(a==='rematch')return remote?net.rematch():launch()
 if(a==='reset')return launch()
 if(a==='nextDrill')return drill<drills.length-1?local(true,drill+1):menu()
 if(a==='start')return local()
 if(a==='free'||a==='guided')return local(true,a==='free'?-1:0)
 if(a.startsWith('rival')){const n=Number(a.slice(5));if(n<=cfg.ladder)local(false,-1,n);return}
 if(/^size[1-5]$/.test(a)){
 cfg.size=Number(a.slice(4));save()
 if(page==='online'){root.querySelectorAll<HTMLElement>('[data-act^=size]').forEach(el=>el.classList.toggle('selected',el.dataset.act===a));return}
 a='cpu'
 }
 if(a==='classic'||a==='street'){cfg.classic=a==='classic';save();a='cpu'}
 if(a==='prev'||a==='next'||/^venue[0-3]$/.test(a)){
 cfg.arena=a.startsWith('venue')?Number(a.slice(5)):(cfg.arena+(a==='prev'?3:1))%4
 save();setup();return home(account?.name||'')
 }
 if(a==='waiting')return
 page=a
 switch(a){
 case 'cpu':shell('Play vs CPU',picker());break
 case 'practice':shell('Training',training());break
 case 'career':shell('Career',career());break
 case 'online':showOnline(net,menu);break
 case 'account':showAccount(menu);break
 case 'locker':locker();break
 case 'arenas':shell('Choose arena',arenas.map((n,i)=>row('venue'+i,i===cfg.arena?'Check':'MapPin',n,i===cfg.arena)).join(''));break
 case 'settings':case 'controls':case 'learn':
 shell(a==='learn'?'Learn to play':a,'',state?'backPause':'home')
 options(a,$('inside'),navigate,i=>local(true,i));break
 case 'backPause':paused=false;pause();break
 }
}
root.addEventListener('click',e=>{
 const target=e.target as HTMLElement
 if(target.closest('#touch'))return
 const a=target.closest<HTMLElement>('[data-act]')?.dataset.act
 if(!a)return
 wake();click();navigate(a)
})
root.addEventListener('change',e=>{
 const el=e.target as HTMLSelectElement
 if(el.id==='cpuTier'){cfg.difficulty=Number(el.value);save()}
 if(el.id==='venueSelect'){cfg.arena=Number(el.value);save();setup()}
})
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.repeat||page==='game'||page==='home')return
 if(paused&&page!=='result'){e.stopImmediatePropagation();showHUD()}
 else menu()
},true)
function lostFocus(){
 if(page==='game'&&!paused){pause()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()})
window.addEventListener('blur',lostFocus)
let lastPaint=0
function frame(now:number){
 const dt=Math.max(0,Math.min(.15,(now-last)/1000));last=now
 if(state&&!paused){
 acc+=dt
 while(acc>=1/60){
 const input=readInput()
 if(remote)net.input(input)
 else step(state,[input],1/60)
 acc-=1/60
 if(state.phase==='final'){results(state);break}
 }
 if(!paused)soundMatch(state)
 }
 if(!paused&&(state||now-lastPaint>32)){
 render(state,seat,now/1000,dt,remote);lastPaint=now
 if(state)updateHUD(state,seat,net.ping,drill)
 }
 requestAnimationFrame(frame)
}
setup();home('');requestAnimationFrame(frame)
if(location.protocol!=='file:')void refresh().then(()=>{
 if(page!=='home')return
 if(code){page='online';showOnline(net,menu,code,watch)}
 else if(!net.resume())home(account?.name||'')
})
if(import.meta.env.PROD&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
