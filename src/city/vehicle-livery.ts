import { Tile } from './geometry.ts'
import { chrome, enamel, glass } from './vehicle-finish.ts'
import { bright, cream, gold, iron, mix, panel, rubber, seal, sides, teal, type Shape } from './vehicle-shape.ts'

/** Distinguish the coachwork at rooftop angles as well as street level.
 * The only raised pieces sit against the outboard rain channels. */
export function roofDetails(a:Shape) {
  const {van,bus,model,fleet,paint,highW,h,front,rear,nearby,detail,p,flat,box}=a
  if(bus)return
  const f=front-.191,b=-rear+.196
  if(van){
    // Lapped aluminium skin. The transverse seam sits between the two
    // rear hinges. Small recessed ventilation grilles clear the centre.
    for(const s of sides){
      const u=s*(highW-.183)
      flat(nearby,u,h+.004,(f+b)*.5,.029,f-b,iron)
      if(fleet===0||fleet===2){
        flat(detail,u*.675,h+.012,b+.399,.349,.413,iron)
        flat(detail,u*.675,h+.013,b+.399,.311,.378,bright,Tile.Louvre)
      }
    }
    flat(detail,0,h+.004,f-.454,1.204,.022,iron)
    return
  }

  // Fixed and sliding glazing use the same opaque reflection as the back
  // window. The painted edges overlap the seal by a few millimetres.
  const sunroof=(left:number,right:number,w:number)=>{
    const glassAt=(t:number,q:number)=>p(w*(t-.5),h+.005,mix(right,left,q))
    panel(nearby,glassAt,seal,0,.069,.091,1)
    panel(detail,(t,q)=>p(w*.947*(t-.5),h+.01,mix(right-.023,left+.023,q)),0x142736,glass,.067,.081,1)
  }
  for(const s of sides){
    const u=s*(highW-.159)
    flat(detail,u,h+.004,(f+b)*.5,.016,f-b,iron)
    if(model===1){
      // Two low runners follow the shoulder. No cargo or transverse bars
      // across the top, where a standing foot could hit a raised profile.
      const center=(b+f)*.5
      box(nearby,u,h+.004,center,.058,.011,f-b,seal)
      const rail=(t:number,q:number)=>p(u+.042*(t-.5),h+.019-.008*(2*t-1)**2,mix(f-.094,b+.094,q))
      detail.surface(2,1,(i,j)=>rail(i*.5,j),bright,chrome)
      for(const v of [f-.072,b+.072])box(detail,u,h+.008,v,.069,.019,.145,iron)
      const v=b+(f-b)*.55
      flat(detail,s*.382,h+.003,v,.023,(f-b)*.699,0xbeaf93)
      flat(detail,s*.364,h+.005,v,.015,(f-b)*.699,cream)
    }else{
      flat(detail,s*(highW-.14),h+.003,(f+b)*.5,.015,f-b,bright,Tile.Plain,chrome)
    }
  }
  if(model===0){
    sunroof(b+.062,f-.046,1.041)
    flat(detail,0,h+.012,f-.748,1.039,.043,seal)
    flat(detail,0,h+.013,f-.762,.974,.008,bright)
  }else if(model===2 && fleet%2){
    sunroof(f-.78,f-.038,1.097)
    flat(detail,0,h+.012,f-.689,1.039,.036,iron)
  }else if(model===2){
    // Body-coloured drip strip across the backlight.
    flat(detail,0,h+.006,b+.051,1.086,.039,paint,Tile.Plain,enamel)
  }
}

export function flankDetails(a:Shape,s:number){
  const {nearby,detail,side,model,axle,well,sill,waist,van,car}=a
  const gap=axle-well-.063
  const band=(v:number,y:number,w:number,h:number,d:number)=>(
    (t:number,q:number)=>side(s,v+s*w*(.5-t),y+h*q,d))
  if(car && model===0){
    // Fluted extractor between the front wheel and the long door.
    panel(nearby,band(gap-.148,waist-.303,.247,.107,.012),iron,0,.129,.18)
    for(let i=0;i<4;i++){
      const v=gap-.093-.048*i
      panel(detail,(t,q)=>side(s,v+s*.025*(.5-t)+q*.035,waist-.293+.082*q,.017),bright,chrome)
    }
    panel(detail,band(0,sill+.074,gap*1.967,.061,.014),rubber)
    panel(detail,band(0,sill+.109,gap*1.888,.013,.017),gold)
  }else if(car && model===1){
    const at=(t:number,q:number)=>{
      const u=2*t-1
      return side(s,-s*u*(gap+.044),sill+.059+.164*q+.037*u*u*q,.021)
    }
    panel(nearby,at,rubber,0,.024,.23,3)
    panel(detail,(t,q)=>{
      const u=2*t-1
      return side(s,-s*u*(gap-.066),sill+.127+.039*q+.027*u*u,.024)
    },bright,chrome,0,0,3)
  }else if(van){
    // Recessed rail, guide and amber cargo markers.
    panel(nearby,band(-.516,waist-.064,2.326,.049,.016),iron)
    panel(detail,band(-.516,waist-.057,2.304,.013,.019),bright,chrome)
    for(const k of sides)panel(nearby,band(k*2.158,.548,.091,.045,.018),0xffa225,0,0,0,1,Tile.Luminaire)
    panel(detail,band(-.592,sill+.069,1.167,.063,.013),rubber)
    panel(detail,band(-.592,sill+.093,1.102,.027,.018),teal)
  }
}
