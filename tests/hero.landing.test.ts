import test from 'node:test'
import assert from 'node:assert/strict'
import { createHero } from '../src/hero/index.ts'
import { CollisionWorld, MotionController } from '../src/motion/index.ts'
import { floor, idle, layout, near, north, v } from './motion.fixtures.ts'

test('o contato mede a descida antes de zerar a velocidade, uma vez mesmo com salto em fila',()=>{
  const world=new CollisionWorld(layout([floor],v(0,4)))
  const player=new MotionController(world)
  for(const k of ['queda','mergulho','planar','saltar']) {
    player.teleport(v(0,9))
    let once=false
    for(let i=0;i<600&&!once;i++) {
      const buffer=k==='saltar' && player.pos.y<.24
      const dy=player.vel.y
      player.step({...idle,jumpPressed:buffer,jumpHeld:k==='planar',slamPressed:k==='mergulho' && i===0},1/120)
      const event=player.events.includes(k==='mergulho'?'slam':'land')
      if(!event){assert.equal(player.landingSpeed,0);continue}
      once=true
      assert.ok(Math.abs(player.landingSpeed+dy)<.23)
      if(k==='planar')near(player.landingSpeed,2.65)
      else assert.ok(player.landingSpeed>19)
      if(buffer)assert.ok(player.vel.y>8)
      else near(player.vel.y,0)
    }
    assert.ok(once,k)
    player.step(idle,1/120)
    assert.equal(player.landingSpeed,0)
  }
})

test('o peso chega depois das solas e se dissipa sem cruzar o piso nem depender da taxa de quadros',()=>{
  const hero=createHero()
  const hip=hero.root.getObjectByName('pelve')!
  const leg=hero.sockets.leftFoot
  const other=hero.sockets.rightFoot
  try {
    for(const hz of [30,60,120,165]) {
      const dips=[]
      for(const speed of [2.65,10.7,22,36]) {
        const dt=1/hz
        for(let i=0;i<Math.round(.2*hz);i++) {
          hero.root.position.y=.2*speed-i*dt*speed
          hero.update(dt,{mode:speed<3?'glide':'air',charge:1,progress:0,velocity:v(0,-speed),cut:!i,
            terrain:{supportAt:()=>floor,step(){}}})
        }
        hero.root.position.y=0
        let low=1.5,when=0
        for(let i=0;i<=hz*.66;i++) {
          hero.update(dt,{mode:'ground',charge:1,progress:0,velocity:v(),landingSpeed:i===0?speed:undefined})
          if(hip.position.y<low){low=hip.position.y;when=(i+.5)*dt}
          if(i*dt>.06) {
            assert.ok(leg.getWorldPosition(v()).y>-.006)
            assert.ok(other.getWorldPosition(v()).y>-.006)
          }
        }
        near(hip.position.y,.914,.009)
        assert.ok(when>=.025&&when<=.147,'peak '+when)
        dips.push(.914-low)
      }
      assert.ok(dips[0]<.115&&dips[1]>dips[0]+.045&&dips[2]>dips[1]+.047,dips.join(','))
      assert.ok(dips[3]>=dips[2]-.002&&dips[3]<.34)
    }
  }finally{hero.dispose()}
})

test('a corrida segue o primeiro apoio mesmo nos dois lados de 6 m/s, sem disparar reação depois de um corte',()=>{
  const hero=createHero()
  const hip=hero.root.getObjectByName('pelve')!
  try {
    for(const speed of [5.99,6.01,10.8]){
      let planted=0
      const vel=north.clone().multiplyScalar(speed)
      for(let i=0;i<13;i++)hero.update(1/60,{mode:'air',charge:1,progress:0,velocity:vel.clone().setY(-16),cut:!i})
      for(let i=0;i<28;i++) {
        hero.root.position.addScaledVector(vel,1/60)
        hero.update(1/60,{mode:'ground',charge:1,progress:0,velocity:vel,landingSpeed:i?undefined:16})
        if(i<4&&Math.min(hero.sockets.leftFoot.getWorldPosition(v()).y,hero.sockets.rightFoot.getWorldPosition(v()).y)<.036)planted++
        if(i===5)assert.ok(hip.position.y<.756,'lag in first stride '+hip.position.y)
      }
      assert.ok(planted>=2,'first stride '+speed+' supports='+planted)
      hero.update(1/60,{mode:'air',charge:1,progress:0,velocity:v(0,-24)})
      hero.update(0,{mode:'ground',charge:1,progress:0,velocity:v(),cut:true})
      hero.update(.09,{mode:'ground',charge:1,progress:0,velocity:v()})
      near(hip.position.y,.914,.005)
    }
  }finally{hero.dispose()}
})
