import {createElement,Volume2,VolumeX,Settings,LogIn,UserRound,ChevronLeft,ChevronRight,ChevronsRight,MapPin,Users,Gamepad2,Play,Globe,GraduationCap,Shirt,Keyboard,X,ChevronDown,ArrowLeft,Check,LockKeyhole,Link2,Trophy,Pause,Camera,RotateCcw,Target,SlidersHorizontal,Flag,Maximize,Medal,Plus,Minus,ArrowRight,Eye,Star,Radio} from 'lucide'
import {cfg,arenas,players,tiers} from './data'
export const icons={Volume2,VolumeX,Settings,LogIn,UserRound,ChevronLeft,ChevronRight,ChevronsRight,MapPin,Users,Gamepad2,Play,Globe,GraduationCap,Shirt,Keyboard,X,ChevronDown,ArrowLeft,Check,LockKeyhole,Link2,Trophy,Pause,Camera,RotateCcw,Target,SlidersHorizontal,Flag,Maximize,Medal,Plus,Minus,ArrowRight,Eye,Star,Radio}
export function icon(name:keyof typeof icons,n=20){const el=createElement(icons[name]);el.setAttribute('width',String(n));el.setAttribute('height',String(n));return el.outerHTML}
export const root=document.querySelector<HTMLElement>('#overlay')!
export const $=(id:string)=>document.getElementById(id)!
export function esc(str:string){return str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
export function btn(action:string,label:string,cls='',title=''){return '<button data-act="'+action+'" class="'+cls+'" '+(title?'title="'+title+'" aria-label="'+title+'"':'')+'>'+label+'</button>'}
export const ib=(a:string,i:keyof typeof icons,l:string)=>btn(a,icon(i),'ico',l)
export const row=(a:string,i:keyof typeof icons,l:string,primary=false)=>btn(a,icon(i)+'<span>'+l+'</span>'+icon('ChevronRight'),'action '+(primary?'gold':''))
export function msg(str:string){
 const m=$('message');m.textContent=str;m.classList.add('visible')
 clearTimeout(hide);hide=window.setTimeout(()=>m.classList.remove('visible'),3000)
}
let hide=0
export function shell(title:string,body:string,back='home',side=false){
 root.innerHTML='<div class="scrim '+(side?'side':'')+'"><section role="dialog" aria-modal="true" aria-label="'+title+'" class="panel"><header><h2>'+title+'</h2>'+ib(back,'X','Close')+'</header><div id="inside">'+body+'</div></section></div>'
}
export const badge=`<svg width="68" height="54" class="logo" viewBox="0 0 84 56" aria-label="Beans Soccer" fill="currentColor">
<path d="M0 17h37l-7 7H12zm8 11h22l-1 7H19zm11 11h13l5 7h-9z"/>
<g transform="translate(53 28) rotate(12)"><circle r="25"/><path fill="#11161a" d="M0-10 10-2 6 9H-6L-10-2ZM-10-20 0-14 10-20 0-23ZM-21-6-15-4-12 7-19 11-23 1ZM21-6 15-4 12 7 19 11 23 1ZM-14 17-8 12 5 13 9 21-2 23Z"/><path stroke="#11161a" stroke-width="2" d="M0-16v8M-17-5l9 4M17-5 8-1M-5 7l-5 8M5 7l4 9"/></g></svg>`
const underline=`<svg class="streak" viewBox="0 0 420 40" preserveAspectRatio="none"><path fill="currentColor" d="M12 21Q150-1 415 9L370 13 403 15Q181 15 1 37L38 28 6 29 31 22ZM36 36 208 20 114 31Z"/></svg>`
export function home(name:string){
 root.innerHTML=`<div class="home">
 <nav>${btn('home',badge,'brand','Beans Soccer home')}<div class="links">${btn('home','Play','active')}${btn('locker','Locker')}${btn('career','Career')}${btn('learn','Learn')}</div>
 <div class="tools">${ib('mute',cfg.fx?'Volume2':'VolumeX',cfg.fx?'Mute effects':'Enable effects')}${ib('settings','Settings','Settings')}${btn('account',icon('UserRound',18)+esc(name||'Sign in'),'account')}</div></nav>
 <div class="launch">
 <h1><span>Beans</span><span>Soccer</span>${underline}</h1>
 <div class="menuActions">
 ${btn('cpu',icon('Play',24)+'<span>Play vs CPU</span>'+icon('ChevronsRight',27),'mainPlay')}
 ${btn('online',icon('Globe',23)+'<span>Play online</span>'+icon('ChevronRight',22),'altPlay')}
 ${btn('practice',icon('Target',23)+'<span>Training</span>'+icon('ChevronRight',22),'altPlay')}
 </div></div>
 <footer><div class="footlinks">${btn('controls',icon('Keyboard')+'Controls')}${btn('full',icon('Maximize',17)+'Fullscreen')}</div>
 <div class="venue">${ib('prev','ChevronLeft','Previous arena')}${btn('arenas','<small>'+icon('MapPin',14)+' Arena 0'+(cfg.arena+1)+' / 04</small><b>'+arenas[cfg.arena]+'</b>','location')}${ib('next','ChevronRight','Next arena')}</div></footer>
 </div>`
}
export function sizes(n:number){
 return '<div class="seg">'+Array.from({length:n},(_,i)=>btn('size'+(i+1),(i+1)+'v'+(i+1),cfg.size===i+1?'selected':'')).join('')+'</div>'
}
export function picker(){
 const cpu=tiers.map((t,i)=>'<option '+(cfg.difficulty===i+1?'selected':'')+' value="'+(i+1)+'">'+(i+1)+' · '+t+(cfg.wins.includes(cfg.size+'-'+(i+1))?' ✓':'')+'</option>').join('')
 const a=arenas.map((t,i)=>'<option value="'+i+'" '+(i===cfg.arena?'selected':'')+'>'+t+'</option>').join('')
 return `<label>Team size</label>${sizes(5)}
 <div class="pair"><label>CPU level<select id="cpuTier">${cpu}</select></label><label>Arena<select id="venueSelect">${a}</select></label></div>
 <label>Rules</label><div class="seg">${btn('street','Street check-in',cfg.classic?'':'selected')}${btn('classic','Two goals',cfg.classic?'selected':'')}</div>
 <p>${cfg.classic?'Two goals. The team that concedes kicks off.':'One goal, neutral keeper. Clear the dashed line after a steal. Score to keep the ball.'}</p>
 <div class="details">First to ${Math.min(5,cfg.size+2)} · ${Math.min(5,cfg.size+2)} min${cfg.classic?'':' · '+Math.min(20,8+cfg.size*4)+'s possession'}</div>
 ${row('start','Play','Kick off',true)}`
}
export function training(){
 return row('free','Target','Free practice',true)+row('guided','GraduationCap','Guided drills')+row('controls','Gamepad2','Controls')+'<p>Hold shoot, then release inside the striped zone. Aim left or right to beat the keeper.</p>'
}
export function career(){
 const xp=cfg.xp[cfg.build],lvl=Math.min(30,1+Math.floor(xp/100)),p=players[cfg.build]
 return `<div class="caption">Local career</div><h3>${p.name} · Level ${lvl}</h3><progress value="${lvl===30?100:xp%100}" max="100"></progress><p>${xp} XP · ${cfg.won} wins in ${cfg.played} CPU matches</p><div class="details">Rival ladder · ${cfg.ladder} / 10</div><div class="tiers">${tiers.map((t,i)=>btn('rival'+i,(i<cfg.ladder?icon('Check',16):String(i+1))+' '+t,i===cfg.ladder?'selected':i>cfg.ladder?'locked':'')).join('')}</div><p>Win 1v1 to climb the ladder. Each level improves your control, stamina and tackle reach for career matches.</p>${row('rival'+Math.min(9,cfg.ladder),'Trophy',cfg.ladder===10?'Face Legend again':'Play next rival',true)}`
}
