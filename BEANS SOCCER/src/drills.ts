import type {Match} from './sim'

type Drill = {
  label:string, description:string, size:number,
  completed:(s:Match)=>boolean
}

export const drills:Drill[]=[
  {
    label:'First touch',size:1,
    description:'Use WASD, arrows or the stick to dribble past the clear line toward goal.',
    completed:s=>s.ball.owner===0&&s.players[0].z<s.clearZ-.6
  },
  {
    label:'Pick up speed',size:1,
    description:'Hold sprint (Shift) while running. Watch the stamina bar.',
    completed:s=>Math.hypot(s.players[0].vx,s.players[0].vz)>5.5&&s.players[0].stamina<.97
  },
  {
    label:'Sell the shot',size:1,
    description:'Tap shoot (Space) quickly to fake a kick and keep the ball.',
    completed:s=>s.players[0].move==='fake'&&s.ball.owner===0
  },
  {
    label:'Take a shot',size:1,
    description:'Hold shoot (Space) until the meter fills halfway, then release.',
    completed:s=>s.stats[0].shots>0
  },
  {
    label:'Find the window',size:1,
    description:'Release inside the marked zone. Try a little earlier or later if you miss.',
    completed:s=>s.feedback.index===0&&s.feedback.timing==='PERFECT'
  },
  {
    label:'Change lanes',size:1,
    description:'Pick a side and use feint (J) to shift the ball across your body.',
    completed:s=>s.players[0].move==='feint'
  },
  {
    label:'Cutback',size:1,
    description:'Use cutback (K) to pull the ball back and open a new angle.',
    completed:s=>s.players[0].move==='cutback'
  },
  {
    label:'Burst touch',size:1,
    description:'Use burst (L) to push the ball into space. Run after it before a defender can.',
    completed:s=>s.players[0].move==='burst'&&s.ball.owner===-1
  },
  {
    label:'Find a teammate',size:2,
    description:'Tap pass (E) to feed your teammate. Hold it longer to lead their run.',
    completed:s=>s.stats[0].passes>0
  },
  {
    label:'Beat the keeper',size:1,
    description:'Dribble closer, then aim left or right as you release. Score one goal.',
    completed:s=>s.stats[0].goals>0
  }
]

export function checkDrill(index:number,s:Match):boolean {
  return drills[index]?.completed(s)??false
}

