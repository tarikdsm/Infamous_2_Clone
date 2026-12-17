import { amber, carbon, ivory, piano, Shell, trim } from './shapes.ts'
import { models, type Model } from './catalog.ts'
import { chassis } from './body.ts'
import { cabin } from './cabin.ts'
import { distant } from './distant.ts'
import { cockpit } from './cockpit.ts'
import { profiles } from './profile.ts'
import { wheels } from './wheels.ts'

function roofSign(s:Shell,m:Model,detail:boolean) {
  const h=m.roof
  if(!detail) {
    s.box(0xffce55,0,h+.093,-.24,.536,.185,.195)
    s.box(trim,0,h+.083,-.24,.41,.123,.201)
    return
  }
  s.rounded(trim,[[h-.079,.256,-.331,-.149,.039],[h-.013,.268,-.338,-.142,.045],
    [h+.004,.259,-.33,-.15,.037]],4)
  s.rounded(amber,[[h,.259,-.333,-.147,.041],[h+.111,.243,-.329,-.151,.037],
    [h+.145,.211,-.307,-.173,.046],[h+.164,.182,-.284,-.196,.032]],4)
  const strokes=[
    [[.023,.894],[.795,.894]],[[.415,.894],[.415,.071]],
    [[1.02,.063],[1.34,.88],[1.479,.88],[1.789,.063]],[[1.16,.393],[1.66,.393]],
    [[1.39,1.014],[1.569,1.165]],[[2.024,.067],[2.705,.894]],[[2.05,.894],[2.738,.067]],
    [[3.084,.894],[3.675,.894]],[[3.379,.885],[3.379,.067]],[[3.084,.067],[3.675,.067]],
  ]
  for(const end of [-1,1]){
    const z=-.24+end*.096
    s.box(piano,0,h+.071,z,.387,.119,.013)
    s.box(ivory,0,h+.072,z+end*.008,.371,.106,.008)
    for(const row of strokes){
      for(let i=0;i<row.length-1;i++){
        const [x1,y1]=row[i],[x2,y2]=row[i+1],step=.085
        const k=.079/Math.hypot(x2-x1,y2-y1)
        const u=(x2-x1)*k,v=(y2-y1)*k
        const point=(x:number,y:number):[number,number,number]=>[
          (x-1.86)*step*end,h+.029+y*step,z+end*.014,
        ]
        s.face(carbon,[point(x1-u+v,y1-v-u),point(x1-u-v,y1-v+u),
          point(x2+u-v,y2+v+u),point(x2+u+v,y2+v-u)])
      }
    }
  }
}

export function vehicle(kind:number,quality:boolean|'street') {
  const m=models[kind],s=new Shell(),detail=quality===true
  if(quality) {
    chassis(s,kind,detail)
    cabin(s,kind,detail)
    cockpit(s,profiles[kind],detail)
  } else distant(s,profiles[kind])
  if(kind===1)roofSign(s,m,detail)
  wheels(s,m,kind,detail,quality==='street')
  return s.finish()
}
