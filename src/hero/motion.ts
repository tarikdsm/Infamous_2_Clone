import { Euler, Quaternion, Vector3 } from 'three'
import type { Color } from 'three'
import type { HeroPose } from '../contracts.ts'
import { LimbSolver } from './ik.ts'
import type { Rig } from './rig.ts'

const tau = 2*Math.PI
const sat = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number, t: number) => a+(b-a)*t
const smooth = (a: number, b: number, x: number) => {
  const t = sat((x-a)/(b-a))
  return t*t*(3-2*t)
}

function targets() {
  return {
    hand: new Vector3(), foot: new Vector3(), pole: new Vector3(), knee: new Vector3(),
    pitch: 0, yaw: 0, wrist: 0, twist: 0, grip: 0,
  }
}

export function animate(rig: Rig, energy: Color) {
  const { root, hip, back, head, blink, limbs, scarf } = rig
  const solver = new LimbSolver()
  const velocity = new Vector3(), support = new Vector3(), aim = new Vector3()
  const inverse = new Quaternion(), chest = new Quaternion(), bootQ = new Quaternion()
  const angles = new Euler(), origin = new Vector3(), temp = new Vector3()
  const current = [targets(), targets()], goal = targets()
  let previous: HeroPose['mode'] | undefined, previousAction: HeroPose['action'], transition = 0
  let time = 0, cycle = 0, wind = 0, inertia = 0, lastYaw = 0, clothPhase = 0, swirl = 0

  return function update(dt: number, pose: HeroPose) {
    dt = Number.isFinite(dt) ? Math.min(.1, Math.max(0,dt)) : 0
    const { mode, action } = pose
    const phase = sat(pose.progress), side = pose.side === 'left' ? -1 : 1
    const ground = mode === 'ground', wire = mode === 'wire', down = mode === 'down'
    const climb = mode === 'climb' || mode === 'pole', mantle = mode === 'mantle'
    const dash = mode === 'dash', glide = mode === 'glide', air = mode === 'air', slam = mode === 'slam'
    inverse.copy(root.quaternion).invert()
    velocity.copy(pose.velocity).applyQuaternion(inverse)
    if (pose.support) support.copy(pose.support).applyQuaternion(inverse).normalize()
    else support.set(0,0,-1)
    if (pose.aim) aim.copy(pose.aim).applyQuaternion(inverse).normalize()
    else aim.set(0,0,-1)
    const speed = Math.hypot(velocity.x,velocity.z)
    const intensity = smooth(0,2.12,speed)
    const run = smooth(1.8,6.9,speed)
    const walk = ground ? intensity : 0
    const skate = wire ? smooth(8,13,speed) : 0
    const balance = wire ? intensity*(1-skate) : 0
    const pitch = Math.max(-.38,Math.min(.38,Math.asin(support.y)))
    const stride = lerp(.542,.688,run)
    const freq = Math.min(2.55, speed / lerp(1.01,3.23,run))
    const rate = climb ? Math.min(2.15,Math.abs(velocity.y)*.48 + speed*.27) : freq
    time += dt
    cycle = (cycle+dt*rate) % 1
    const strideTime = Math.max(.156, Math.min(.6, stride*freq/Math.max(.01,speed)))
    const breath = Math.sin(time*2.68)
    const swing = Math.cos(tau*cycle+.56), bounce = Math.sin(2*tau*(cycle-strideTime*.5)-Math.PI*.5)
    const fall = smooth(3,-4,velocity.y)
    const land = action==='land' ? (1-smooth(.16,1,phase)) : 0
    const hit = action==='hit' ? 1-smooth(.08,1,phase) : 0
    const active = action==='punch' || action==='kick'
    const anticipation = active ? Math.sin(sat(phase/.3)*Math.PI) : 0
    const reach = active ? smooth(.17,.42,phase)*(1-smooth(.5,.93,phase)) : 0
    const punch = action==='punch' ? reach : 0, kick = action==='kick' ? reach : 0
    const pulse = action==='pulse' ? 1-smooth(.23,.91,phase) : 0
    const drain = action==='drain' ? 1 : 0
    const shoot = action==='shoot' ? 1-smooth(.53,1,phase) : 0
    const aimPower = pose.aim && !action ? 1 : shoot
    const yawAim = Math.max(-1.33,Math.min(1.33,Math.atan2(-aim.x,-aim.z)))
    const pitchAim = Math.asin(Math.max(-1,Math.min(1,aim.y)))
    const mantleRise = smooth(.04,.62,phase)*(1-smooth(.67,1,phase))

    // Hip translation is visual only. Ground reaction and impulses stay in the controller.
    let h = .914+.003*breath, lean = -.06, turn = -.09, tilt = .012
    let x = .022, z = 0, hipTwist = .075
    if (ground) {
      h += walk*(-.078+.038*bounce) - land*.275 - hit*.15 - pulse*.113 - drain*.08 - anticipation*.077 - punch*.047
      lean -= walk*(.13+run*.19) + land*.79 - hit*.34 + punch*.16 - kick*.28 + pulse*.23
      x = lerp(x,.028*Math.cos(tau*cycle),walk) - kick*.115
      z = .025*walk + .11*land
      turn += walk*swing*.24 - anticipation*side*.51 + side*punch*.74 + kick*.51 + hit*.47
      tilt += walk*(swing*.042+velocity.x*.014) - kick*.21
      hipTwist += -.21*walk*swing + side*punch*.31 + kick*.23
    } else if (wire) {
      h = .815-.113*skate+.017*Math.sin(time*5)+balance*bounce*.026
      x = .038*Math.sin(time*2.79)
      z = .038*skate
      lean = -.142-.48*skate-.21*balance
      turn = .21+.28*skate
      tilt = -.13*Math.sin(time*2.79)
      hipTwist = .37+.22*skate
    } else if (climb || mantle) {
      h = .884+.023*bounce-.17*mantleRise
      x = .044*swing
      z = .104+.08*mantleRise
      lean = -.24-.47*mantleRise
      turn = .13*swing
      hipTwist = -.14*swing
      tilt = .095*swing
    } else if (glide) {
      h = .88+.026*Math.sin(time*2.9)
      lean = -.91
      turn = .06
      tilt = .043*Math.sin(time*3.13)
    } else if (air) {
      h = .89
      lean = -.28-.036*fall
      turn = -.26+.5*fall
      tilt = .1
    } else if (dash || slam) {
      h = dash ? .64+.05*Math.sin(phase*Math.PI) : .77
      lean = dash ? -1.18 : -.69
      turn = dash ? .36 : .61
      tilt = -.153
    } else if (down) {
      h = .383
      lean = -1.14
      x = -.054
      tilt = .27
    }
    const focus = Math.max(shoot, aimPower*.76)
    const yaw = lerp(turn,.36+yawAim*.57,focus)
    lean += focus*(.066+pitchAim*.36)
    const reset = !previous
    if (previous && (mode !== previous || action !== previousAction)) transition = .108
    previous = mode
    previousAction = action
    transition = Math.max(0,transition-dt)
    const blend = (reset || transition <= 0 || active || shoot || pulse || drain || down) ? 1 : 1-Math.exp(-dt*29)
    hip.position.lerp(temp.set(x,h,z),blend)
    hip.quaternion.slerp(bootQ.setFromEuler(angles.set(0,hipTwist,-tilt*.21)),blend)
    chest.setFromEuler(angles.set(lean,yaw,tilt,'YXZ'))
    back.quaternion.slerp(bootQ.copy(hip.quaternion).invert().multiply(chest),blend)
    chest.multiplyQuaternions(hip.quaternion,back.quaternion)
    head.rotation.set(-lean*.73 + (climb ? .36 : 0) + pitchAim*.56*focus + .017*breath + (down ? -.61 : 0) - (slam ? .67 : 0),
      -.73*yaw + yawAim*.57*focus + .056*Math.sin(time*1.27),-.66*tilt,'YXZ')
    blink.scale.y = .05+.95*smooth(.016,.087,Math.abs(time%3.74-2.69))
    const c = sat(pose.charge)
    energy.setScalar(.43+c*1.31 + (shoot+drain+pulse)*.89+.065*breath)

    for (let i=0; i<2; i++) {
      const limb = limbs[i]
      const { s, thigh, shin, boot, sleeve, cuff, hand, fingers, braid } = limb
      const gait = (cycle+i*.5)%1
      const { foot, hand: palm, pole, knee } = goal
      goal.pitch = 0
      goal.yaw = -.14*s
      goal.wrist = 0
      goal.twist = -.1*s
      goal.grip = .34
      foot.set(.151*s, .09, .075*s)
      knee.set(s*.143,0,-1)
      palm.set(.065*s,-.531,-.104-.035*s + .016*breath)
      pole.set(.145*s,-.19,1)

      // Shorten contact at higher speeds instead of letting the planted foot slide.
      const planted = gait < strideTime
      const swingTime = sat((gait-strideTime)/(1-strideTime))
      const arc = Math.sin(Math.PI*swingTime)
      const push = planted ? gait/strideTime-.5 : .5-smooth(.15,.9,swingTime)+.36*run*arc
      const travel = push*stride
      const rise = arc*(1.16-.72*swingTime)
      if (ground) {
        const speedInv = 1 / Math.max(.01,speed)
        foot.lerp(temp.set(.105*s - velocity.x*speedInv*travel, .09 + rise*(.112+run*.31),
          -velocity.z*speedInv*travel),walk*(1-kick))
        goal.pitch = -arc*(.45+run*.95)*(1-swingTime)*walk
        goal.yaw *= 1-.76*walk
        const arm = Math.cos(tau*gait+.23)
        palm.lerp(temp.set(.087*s,-.481+.195*run-.168*run*arm,.279*arm-.144-.033*run),
          walk)
        goal.grip += walk*.66
        pole.set(s*.21,-.61,1)
        if (land || hit || down) palm.lerp(temp.set(s*.23,-.36,-.29),land+hit)
        if (kick && s===1) {
          foot.lerp(temp.set(.104,1.049,-.79),kick)
          goal.pitch = .61*kick
        }
      } else if (wire) {
        const forward = lerp(s*(.165+.112*skate),travel,balance)
        const lift = .09+balance*rise*.321
        foot.set(s*(.012+.035*balance),lift*Math.cos(pitch)-forward*Math.sin(pitch),
          forward*Math.cos(pitch)+lift*Math.sin(pitch))
        goal.pitch = pitch-arc*balance*.54
        goal.yaw = -.13*s+.32*skate
        knee.set(.34*s,0,-1)
        palm.set(s*(.526-.098*skate-.066*balance),-.113-.11*skate+.105*s*Math.sin(time*2.6),
          .082*s+.152*skate+.157*balance*Math.cos(tau*gait))
        pole.set(s*.15,-.47,1)
        goal.grip = 0
      } else if (climb || mantle) {
        const poleClimb = mode==='pole'
        const t = Math.cos(tau*gait)
        foot.set(s*(poleClimb ? .066 : .151),.247-.152*t+.194*mantleRise*(s===1 ? 1 : .18),-.159)
        goal.pitch = -.35
        knee.set(s*.68,-.13,-.79)
        palm.set((poleClimb?-.122:.014)*s,.184+.252*t,-.291+s*.026*swing)
        pole.set(s*.91,-.81,.21)
        if (mantle) palm.set(.067*s,-.193-.246*mantleRise,-.31+.135*mantleRise)
        goal.grip = .01
      } else if (glide) {
        foot.set(.19*s, .44+s*.105,.525-.081*s)
        goal.pitch = -1.13
        palm.set(.392*s,-.266+.022*breath,.26)
        goal.grip = .01
        goal.wrist = -.53*s
      } else if (air) {
        foot.set(.173*s,.456+.081*s-.146*fall,.047+.274*s)
        goal.pitch = -.85+.23*fall
        palm.set(s*(.287+.166*fall),.234*s+.21*fall-.059,.273*s)
        pole.set(.43*s,-.82,.76)
        goal.grip = .09
      } else if (dash || slam) {
        foot.set(s*.187,.402+s*.086,.225+.34*s)
        goal.pitch = -.93
        if (dash) palm.set(s*.122,s===1?-.157:.107,.498)
        else palm.set(s*.186,s===1?-.538:.257,s===1?-.101:.387)
        goal.grip = 1.24
      } else if (down) {
        foot.set(s*.141,.089,.28)
        knee.set(s*.25,-.53,-.79)
        palm.set(.16*s,-.375,-.11)
      }

      if (active) {
        palm.lerp(temp.set(.024*s,-.022,-.317),.74)
        pole.set(.53*s,-.91,.31)
        goal.grip = 1.61
        if (action==='punch' && s===side) {
          palm.lerp(temp.set(.09*s,-.14,-.16),anticipation)
          palm.lerp(temp.set(-.075*s,-.031,-.551),reach)
        }
      }
      if (drain || pulse) {
        palm.lerp(temp.set((drain ? .171 : .47)*s,drain ? .151 : .03,drain ? -.476 : -.206),Math.max(drain,pulse))
        pole.set(s*.49,-.74,.78)
        goal.grip = 0
      }
      if (focus && !down) {
        if (s===1) {
          palm.lerp(temp.copy(aim).multiplyScalar(.558).addScaledVector(origin.set(-.065,-.014,0),1),focus)
          goal.grip = .02
          goal.wrist = .58*focus
          pole.set(.47,-.89,.42)
        } else {
          palm.lerp(temp.set(-.08,-.28,-.313),focus)
        }
      }
      const now = current[i]
      now.foot.lerp(foot,blend)
      now.hand.lerp(palm,blend)
      now.pole.lerp(pole,blend)
      now.knee.lerp(knee,blend)
      now.pitch = lerp(now.pitch,goal.pitch,blend)
      now.yaw = lerp(now.yaw,goal.yaw,blend)
      now.wrist = lerp(now.wrist,goal.wrist,blend)
      now.grip = lerp(now.grip,goal.grip,blend)
      origin.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
      temp.copy(now.foot).sub(origin)
      bootQ.setFromEuler(angles.set(now.pitch,now.yaw,0,'YXZ'))
      solver.solve(hip.quaternion,thigh,shin,boot,temp,now.knee,false,bootQ)
      solver.solve(chest,sleeve,cuff,hand,now.hand,now.pole,true)
      hand.rotation.set(0,goal.twist,now.wrist)
      fingers.rotation.z = -s*now.grip
      braid.rotation.x = -.042*Math.sin(time*3.2+s) - .084*walk*swing + .12*lean
      braid.rotation.z = .041*s+.063*Math.cos(time*3.69+s)
    }

    // A critically damped wind response drives a six-joint cloth strip.
    const breeze = Math.min(1,speed*.114 + Math.abs(velocity.y)*.061 + (glide || dash ? .32 : 0))
    const change = wind-breeze
    const decay = Math.exp(-10*dt)
    const speedTerm = inertia+10*change
    wind = breeze+(change+speedTerm*dt)*decay
    inertia = (inertia-10*speedTerm*dt)*decay
    const swivel = reset || !dt ? 0 : Math.max(-.4,Math.min(.4,Math.sin(root.rotation.y-lastYaw)*.07/dt))
    swirl = lerp(swirl,swivel,1-Math.exp(-12*dt))
    lastYaw = root.rotation.y
    clothPhase = (clothPhase + dt*(4.1+4.6*wind))%tau
    for (let i=0; i<scarf.length; i++) {
      const joint = scarf[i], wave = clothPhase-i*.94
      if (!i) joint.rotation.set(.14+.13*Math.sin(wave)-.13*wind-lean*.73,-.83+.012*wind+swirl*.34,.46)
      else joint.rotation.set((.31-.287*wind)*Math.exp(-.37*(i-1)) + (.08+.076*wind)*Math.sin(wave),
        .046+(.08+.067*wind)*Math.cos(wave)+swirl*.13, .16*Math.sin(wave))
    }
  }
}
