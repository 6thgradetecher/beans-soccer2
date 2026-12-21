import {spawn} from 'node:child_process'
import {makeServer} from './beans-server.mjs'
import {networkInterfaces} from 'node:os'
const lan=process.argv.includes('--wifi')
const adapters=Object.entries(networkInterfaces()).flatMap(([name,ips])=>(ips||[]).filter(i=>i.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)).map(i=>({name,address:i.address})))
const preferred=adapters.find(i=>/wi-?fi|wireless/i.test(i.name))||adapters.find(i=>!/virtual|vpn|wsl|docker/i.test(i.name))||adapters[0]
if(lan&&!preferred){console.error('Connect to your home Wi-Fi or Ethernet first.');process.exit(1)}
const host=lan?preferred.address:'127.0.0.1',port=lan?8788:8787,address='http://'+host+':'+port+'/'
function open(){
 console.log('Beans Soccer R1  '+address)
 if(lan)console.log('Friends on your Wi-Fi can open '+address+' and enter the six-character room code.')
 if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',address],{windowsHide:true,stdio:'ignore'}).unref()
}
let running=false
try{running=(await (await fetch(address,{signal:AbortSignal.timeout(1200)})).text()).includes('<title>Beans Soccer</title>')}catch{}
if(!running){
 const server=makeServer()
 server.listen(port,host,()=>{console.log('Keep this window open while playing.');open()})
}else open()
