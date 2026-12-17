import type { Vector3 } from 'three'
import { Tile, type Layers, type Point } from './geometry.ts'
import { anchor, axis, cables, crown, dockStart, fall, jetty, level, outer, parts, refuge,
  suspensionCount, towers, tread } from './bridge-plan.ts'
import { bridgeDeck } from './bridge-deck.ts'
import { brass, bridgeSteel, bulb, enamel, gold, light, navy, pearl, red, steel } from './bridge-steel.ts'

export { extendBridge } from './bridge-plan.ts'

/** The playable conductor is drawn by drawWire. A second insulated steel
 * bundle beneath it carries the hangers and agrees at each sampled splice. */
function suspension({solid,nearby,detail}:Layers) {
  for (const {a,b,sag} of cables.slice(0,suspensionCount)) {
    const side=Math.sign(a.x-axis)
    const cable=(t:number):Point=>[a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-4*sag*t*(1-t)-.304,a.z+(b.z-a.z)*t]
    for(let i=0;i<16;i++) {
      const t=i/16
      const start=cable(t), [x,y,z]=start
      solid.tube(start,cable((i+1)/16),.172,navy,7)
      if(i%2) continue
      if(i>0) nearby.tube(cable(t-.0045),cable(t+.0045),.21,brass,7,.21,true)
      if(z < -115 || z>72 || towers.some(tower=>Math.abs(tower.z-z)<3.1) ||
        Math.abs(z-refuge(side))<2.2) continue
      const descent=z>dockStart
      const edge=axis+side*(descent ? 3.2 : 4)
      const h=descent ? level-fall*(1+Math.floor((z-dockStart)/tread)) : level
      const attach=edge+.271*side, lower=h-.319
      // An angled hanger on the main span, a fan of stays over the southern
      // ramp. Always terminate outside the balustrade and the running lane.
      const rod=(u:number):Point=>[attach+(x-attach)*u,lower+(y-lower)*u,z]
      const sleeve=(height:number)=>rod(height/(y-lower))
      solid.tube(rod(0),rod(1),.059,steel,6)
      nearby.tube(sleeve(.136),sleeve(.979),.116,brass,7,.092)
      solid.tube(sleeve(1.132),sleeve(1.83),.093,i%4?pearl:bulb,7,.093,false,i%4?Tile.Plain:light)
      solid.box(edge+side*.18,lower,z,.432,.412,.483,enamel,Tile.Stucco)
      nearby.box(edge+side*.368,lower,z,.119,.292,.331,gold)
      detail.tube([edge+side*.41,lower,z],[edge+side*.48,lower,z],.085,navy,6,.085,true)
      solid.box(x,y-.018,z,.492,.429,.32,gold)
      nearby.box(x,y-.327,z,.15,.274,.116,red)
      detail.tube([x-.29,y,z],[x+.29,y,z],.089,steel,6,.089,true)
    }
  }
}

function insulator({solid,nearby,detail}:Layers,p:Vector3,jettyMast=false) {
  const {x,y,z}=p, low=y-(jettyMast ? .65 : .85)
  solid.tube([x,low,z],[x,y-.092,z],.139,steel,8,.126,true)
  const count=jettyMast?3:4
  for(let i=0;i<count;i++) {
    const h=low+.09+i*.142
    nearby.tube([x,h,z],[x,h+.076,z],.254,i%2 ? enamel : pearl,8,.189,true)
  }
  solid.box(x,y-.174,z,.51,.161,.457,brass,Tile.Plain,1,1,true)
  for(const s of outer)detail.box(x+.24*s,y-.177,z,.071,.135,.366,bulb,light)
  // The service lines are offset by 93 cm in drawWire's local frame. Cap
  // those actual ends with a fork and a diagonal brace on each saddle.
  const arms: [number,number][]=[]
  for(const cable of cables) {
    if(!cable.a.equals(p) && !cable.b.equals(p))continue
    const dx=cable.b.x-cable.a.x,dz=cable.b.z-cable.a.z,len=Math.hypot(dx,dz)
    const u=dz/len,w=-dx/len
    if(arms.some(([a,b])=>Math.abs(a*u+b*w)>.991))continue
    arms.push([u,w])
    for (const s of outer) {
      const point=(d:number,h:number):Point=>[x+s*u*d,y-h,z+s*w*d]
      nearby.tube(point(.151,.35),point(1.023,.35),.065,steel,5,.056,true)
      nearby.tube(point(.14,.638),point(.844,.351),.032,enamel,4)
      nearby.tube(point(.93,.367),point(.93,.185),.082,gold,6,.067,true)
    }
  }
}

/** All streams use the municipal atlas and the ordinary static city material. */
export function drawBridge(layers:Layers) {
  for(const part of parts)bridgeSteel(layers,part)
  bridgeDeck(layers,parts)
  layers.solid.cable = layers.nearby.cable = layers.detail.cable = true
  suspension(layers)
  for(const s of outer) {
    insulator(layers,anchor(s))
    insulator(layers,jetty(s),true)
    for(let i=0;i<towers.length;i++)insulator(layers,crown(s,i))
  }
  layers.solid.cable = layers.nearby.cable = layers.detail.cable = false
}
