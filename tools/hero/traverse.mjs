import * as T from 'three'
import { MotionController, CollisionWorld } from '/src/motion/index.ts'
import { Presentation } from '/src/render/pose.ts'
import { angleDelta } from '/src/camera.ts'
import { box, floor, layout, v, idle, north, east } from '/tests/motion.fixtures.ts'

export function stage(scene,sun) {
  const props=new T.Group()
  scene.add(props)
  const slab=new T.BoxGeometry(1,1,1),shaft=new T.CylinderGeometry(1,1,1,48)
  const finish=new T.MeshStandardMaterial({color:0x547890,roughness:.77})
  const trim=new T.MeshStandardMaterial({color:0xb8c7c4})
  const block=(geometry,mat,x,y,z,w,h,d)=>{
    const m=new T.Mesh(geometry,mat)
    m.receiveShadow=true
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    props.add(m)
    return m
  }
  const frame=(hero,mode,speed,angle,n)=>{
    props.clear().position.set(0,0,0)
    sun.position.set(3,4,-4)
    if(mode==='cable') {
      const support=v(0,Math.sin(angle),-Math.cos(angle))
      const tangent=support.clone().multiplyScalar(speed)
      for(let i=0;i<30;i++) hero.update(1/60,{mode:'wire',support,velocity:tangent,progress:0,charge:.85})
      block(shaft,finish,0,-.022,0,.024,8,.024).quaternion.setFromUnitVectors(v(0,1),support)
      return true
    }
    if (!['wall','shaft','lip','outer','inner','link'].includes(mode))return false
    sun.position.set(2.6,4,3)
    const pole={id:1,base:v(),height:9,radius:.17}
    const face=box(1,v(-2,0,-4),v(2,11,0))
    const side=box(2,v(.8,0,0),v(4,11,2))
    const awning={...box(2,v(-1.8,2.35,0),v(1.8,2.88,.7)),kind:'facade'}
    const wire={id:2,a:v(0,9,0),b:v(0,9,-24),sag:1.05}
    const target={id:3,a:v(-16,11,-15),b:v(16,11,-15),sag:1.05}
    const city = mode==='shaft'?layout([floor],v(0,0,.8),[wire],[pole])
      :mode==='link'?layout([floor],v(),[target])
      :layout([floor,face,...(mode==='lip'?[awning]:mode==='inner'?[side]:[])],v(0,0,mode==='lip'?1.25:.5))
    for(const solid of city.solids) {
      const {min:a,max:b}=solid
      const w=b.x-a.x,h=b.y-a.y,d=b.z-a.z
      block(slab,solid===awning?trim:finish,a.x+w*.5,a.y+h*.5,a.z+d*.5,w,h,d)
      if(solid===face) block(slab,trim,a.x+w*.5,b.y-.053,b.z,.999*w,.09,.004)
    }
    if(mode==='shaft') {
      block(shaft,finish,0,4.425,0,.17,8.85,.17)
      block(shaft,trim,0,8.63,-2,.022,4.06,.022).rotation.x=Math.PI/2-.173
    }
    if(mode==='link') block(shaft,finish,0,9.93,-15,.022,10,.022).rotation.z=Math.PI/2
    const world=new CollisionWorld(city)
    const p=new MotionController(world), view=new Presentation(p)
    const eye=v(0,1.62,3)
    if(mode==='link' && !p.link.find(p.pos,eye,v(0,9.866,-15).sub(eye).normalize(),false))
      throw new Error('No cable target')
    let spin=0
    for(let i=0;i<=n;i++){
      const move=mode==='link'||((mode==='inner'||mode==='outer')&&i>=24)?east:north
      for(let j=0;j<2;j++) {
        view.beforeTick()
        const linkPressed=mode==='link'&&!i&&!j
        p.step({...idle,move,sprint:true,linkPressed,dashPressed:linkPressed},1/120)
      }
      const shown=view.sample(0)
      spin+=angleDelta(spin,Math.atan2(-p.facing.x,-p.facing.z))*(1-Math.exp(-28/60))
      hero.root.rotation.y=spin
      hero.root.position.copy(shown.pos)
      hero.update(1/60,{mode:p.mode,support:p.support,grip:p.grip,velocity:p.vel,progress:p.progress,
        link:p.link.active?p.link.direction:undefined,charge:.85})
    }
    props.position.copy(hero.root.position).negate()
    hero.root.position.set(0,0,0)
    return true
  }
  return frame
}
