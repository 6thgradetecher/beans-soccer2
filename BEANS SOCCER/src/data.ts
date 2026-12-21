export const arenas=['Hillside Quadra','Stadium Cup','Underpass Night','Skyline Rooftop']
export const players=[
 {name:'Niko Vale',alias:'Silk',style:'Playmaker',stats:[3,5,3,2,3],foot:'Right',num:10},
 {name:'Imani Okafor',alias:'Jet',style:'Winger',stats:[5,3,3,2,3],foot:'Right',num:7},
 {name:'Rafa Duarte',alias:'Curve',style:'Finisher',stats:[2,4,5,2,3],foot:'Left',num:9},
 {name:'Mina Park',alias:'Lock',style:'Stopper',stats:[3,3,2,5,3],foot:'Right',num:4},
 {name:'Leila Haddad',alias:'Anchor',style:'Sweeper',stats:[2,3,3,4,4],foot:'Left',num:5},
 {name:'Theo Cruz',alias:'Tempo',style:'Box to box',stats:[3,3,3,3,4],foot:'Right',num:8}]
export const tiers=['Rookie','Local','Prospect','Regular','Starter','Veteran','Pro','Captain','All-star','Legend']
export const cams=['Broadcast','Courtside','Top down']
export const keys:Record<string,string>={up:'KeyW',left:'KeyA',down:'KeyS',right:'KeyD',shoot:'Space',sprint:'ShiftLeft',pass:'KeyE',placed:'KeyQ',j:'KeyJ',k:'KeyK',l:'KeyL',c:'KeyC'}
export const labels:Record<string,string>={up:'Move up',left:'Move left',down:'Move down',right:'Move right',shoot:'Shoot / fake',sprint:'Sprint / jockey',pass:'Short / through pass',placed:'Placed shot',j:'Feint / tackle',k:'Cutback',l:'Burst',c:'Skill modifier'}
export const defaults={name:'Guest',arena:0,build:0,cam:0,difficulty:1,size:1,classic:false,fx:true,ambient:false,motion:true,captions:true,assist:0.7,sensitivity:1,kit:0,number:10,keys,wins:[] as string[],xp:[0,0,0,0,0,0],ladder:0,played:0,won:0,drills:[] as number[],boots:0,celebration:0}
export const cfg=Object.assign({band:true,sleeve:true,custom:[] as number[],ball:0},defaults,JSON.parse(localStorage.getItem('beans.v1')||'{}') as Partial<typeof defaults>)
export function save(){localStorage.setItem('beans.v1',JSON.stringify(cfg))}
