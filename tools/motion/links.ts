/** Evaluate a grid of aimed transfers, including the steep harbour wires. */
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createCityLayout } from '../../src/city/layout.ts'
import { CollisionWorld,HERO_HEIGHT,HERO_RADIUS,MotionController } from '../../src/motion/index.ts'

const city=createCityLayout(),world=new CollisionWorld(city),p=new MotionController(world)
const idle={move:new Vector3(),look:new Vector3(0,0,-1),jumpPressed:false,jumpHeld:false,
  dashPressed:false,slamPressed:false,sprint:false,drop:false}
const feet=new Vector3(),eye=new Vector3(),aim=new Vector3(),contact=new Vector3()
const covered=new Set<number>(),missed:string[]=[]
let found=0,attempts=0
for(const w of city.wires) {
  const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,length=Math.hypot(dx,dz)
  for(const t of [.18,.5,.82]){
    contact.lerpVectors(w.a,w.b,t)
    contact.y-=4*w.sag*t*(1-t)
    for(const side of [-1,1])for(const lift of [-6,0,5]) {
      feet.copy(contact)
      feet.x+=side*9*dz/length
      feet.z-=side*9*dx/length
      feet.y+=lift
      if(!world.canStand(feet,HERO_RADIUS,HERO_HEIGHT))continue
      attempts++
      p.teleport(feet)
      eye.copy(p.pos);eye.y+=1.6
      aim.copy(contact);aim.y-=.084
      aim.sub(eye).normalize()
      eye.addScaledVector(aim,-1.99)
      const target=p.link.find(p.pos,eye,aim,false)?.clone()
      if(!target)continue
      if(contact.distanceTo(target)<.6)covered.add(w.id)
      found++
      p.step({...idle,linkPressed:true,dashPressed:true},1/120)
      const start=p.events.includes('link')
      let clear=true
      for(let i=0;i<140 && p.link.active;i++){
        p.step(idle,1/120)
        if(!world.canStand(p.pos,HERO_RADIUS,HERO_HEIGHT))clear=false
      }
      if(!start || !clear || p.mode!=='wire'|| p.pos.distanceTo(target)>.045) {
        missed.push(`${w.id}@${t}/${side}/${lift} ${p.mode} ${p.pos.distanceTo(target).toFixed(3)}`)
      }
    }
  }
}
console.log({attempts,found,covered:covered.size,missed:missed.length,first:missed.slice(0,9),
  notTargeted:city.wires.filter(w=>!covered.has(w.id)).map(w=>w.id)})
assert.ok(found>1200)
assert.equal(missed.length,0)
