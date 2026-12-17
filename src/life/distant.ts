import { hair, leather, linen, Sculpt, shirt, skin, trousers } from './sculpt.ts'

// Preserve the outfit and strongest silhouette features at street distances.
export function distant(kind:number) {
  const s=new Sculpt()
  const slim=kind===0 || kind===2, worker=kind===1, sport=kind===3
  const w=slim?17.55:worker?21.26:19.93
  s.part=1
  s.rings(skin,0,[[143,5.4,6.14],[151,6.24,7.12,-3],[161,9.33,10.72,-1],[171,7.11,6.12]],6)
  if(slim) {
    s.rings(hair,0,[[kind===0?154:145,10,5.63,5.86],[164,10.76,11.64,.73],[172,8.47,9.12],[174,.17,.17]],6)
    if(kind===0) s.rings(hair,0,[[165,6.42,7.41,8],[173,8.1,8.49,8],[179,.24,.24,8]],5)
  } else {
    const cap=worker?0xeea32d:0x324b6c
    s.rings(hair,0,[[155,8.57,6.71,4.42],[164.31,9.79,9.37,1.37]],6)
    s.rings(cap,0,[[164,10.54,11.98,-.39],[170,9.84,10.66],[175,1.11,1.11]],6)
    s.grid(cap,3,1,(i,j)=>[(i-1.5)*5.7,164-j*.45,-5.41-j*12.15+(i-1.5)**2])
  }
  s.part=0
  s.rings(shirt,0,[[slim?92:89,19,12.75],[108,slim?14.8:18.2,11.36],[128,w,13.32,-.69],[138,w,10.92],[146,6,6]],6)
  s.rings(trousers,0,[[81,13.48,9.26],[90,18.39,11.92],[96,15.54,10.26]],5)
  if(sport || worker) s.rings(worker?0xffdc68:0x2b4363,0,[[120,21.89,13.93,-.77],[124,21.95,14.05,-.86]],6)
  else if(kind===0) s.rings(leather,0,[[99,11,5.76,14],[127,14.42,8.55,14],[136,4,2,12]],6)
  else s.rings(leather,-14,[[80,6.52,5.62,-5],[95,6.96,6.39,-5]],5)
  for(const a of [-1,1]) {
    const x=9.1*a
    s.part=2*a
    s.rings(shirt,w*a,[[117,6.14,6.5],[137,7.31,7.32],[143,.2,.2,0,-a*3.11]],4)
    s.rings(skin,w*a,[[72,2.51,3.47,-1],[103,4.15,4.55],[122,5.31,5.22]],4)
    s.part=3*a
    s.rings(trousers,x,[[sport?51:10,sport?8:5.72,sport?8:6.1],[sport?69:50,7.48,7.66],[87,9.7,10.34],[94,7.88,8.47]],5)
    if(sport) s.rings(skin,x,[[7,4.11,4.68],[29,6.37,6.58,.74],[54,5.72,6.12]],4)
    s.part=4*a
    s.rings(worker?leather:linen,x,[[0,6.11,13.56,-5],[5.1,6.44,13.45,-5],[12,5.51,6.58]],5)
  }
  return s.finish()
}
