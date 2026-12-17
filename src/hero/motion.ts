import { Euler, Quaternion, Vector3 } from 'three'
import type { Color } from 'three'
import type { HeroPose } from '../contracts.ts'
import { Striking } from './striking.ts'
import { Rest } from './rest.ts'
import { Flight } from './flight.ts'
import { Footwork } from './footwork.ts'
import { LimbSolver } from './ik.ts'
import { Grip } from './grip.ts'
import { WallStride } from './wallStride.ts'
import { Approach } from './approach.ts'
import { Balance } from './balance.ts'
import { Surf } from './surf.ts'
import { fitBends } from './flex.ts'
import { ShoulderRoll } from './roll.ts'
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
    pitch: 0, yaw: 0, roll: 0, toe:0, wrist: 0, twist: 0, grip: 0, contact:0, wristQ:new Quaternion(),
  }
}

export function animate(rig: Rig, energy: Color) {
  const { root, hip, back, head, blink, sight, hood, limbs, scarf } = rig
  const solver = new LimbSolver()
  const feet = new Footwork()
  const roll = new ShoulderRoll(rig)
  const flight = new Flight()
  const idle = new Rest()
  const strike = new Striking()
  const surf = new Surf()
  const rail = new Balance()
  const grip = new Grip()
  const wall = new WallStride()
  const preview = new Approach()
  const shoulder = new Vector3()
  const velocity = new Vector3(), support = new Vector3(), aim = new Vector3()
  const linkDir = new Vector3()
  const roof = new Vector3(), priorRoof = new Vector3(), load = new Vector3()
  let bracing=0, onVehicle=false
  const inverse = new Quaternion(), chest = new Quaternion(), bootQ = new Quaternion()
  const angles = new Euler(), origin = new Vector3(), temp = new Vector3(), localYaw=new Quaternion()
  const current = [targets(), targets()], goal = targets()
  let previous: HeroPose['mode'] | undefined, previousAction: HeroPose['action'], transition = 0
  const recoveryTime = .169
  let lastLaunch = 0, recovery = recoveryTime, sweepOut = 0
  let lastAge = -1, interrupted = false
  let surfTransfer=1, waterJump=false, surfaceY=0
  let wallExit=0, linked=false, settle=0, reachingWall=false
  let time = 0, cycle = 0, wind = 0, inertia = 0, lastYaw = 0, clothPhase = 0, swirl = 0, moving=false

  return function update(dt: number, pose: HeroPose) {
    dt = Number.isFinite(dt) ? Math.min(.1, Math.max(0,dt)) : 0
    roll.restore(!!pose.cut)
    if(pose.cut) {
      // A map trip, respawn or fresh fitting must also break the visual
      // momentum of the previous pose, even when the first frame is paused.
      previous=previousAction=undefined
      time=cycle=wind=inertia=swirl=clothPhase=transition=0
      lastYaw=root.rotation.y
      bracing=lastLaunch=sweepOut=wallExit=settle=0
      lastAge=-1
      recovery=recoveryTime
      interrupted=linked=waterJump=moving=reachingWall=onVehicle=false
      load.setScalar(0)
      surfTransfer=1
      surf.reset()
      wall.active=false
      grip.release()
      for(const limb of current)limb.foot.setScalar(0)
    }
    const { mode, action } = pose
    const phase = sat(pose.progress), side = pose.side === 'left' ? -1 : 1
    const ground = mode === 'ground', wire = mode === 'wire', down = mode === 'down'
    const climb = mode === 'climb' || mode === 'pole', mantle = mode === 'mantle'
    const runningWall=mode==='climb' && !!pose.wallRunning && !!pose.support
    const changingWall=runningWall!==wall.active
    if(!runningWall) wall.active=false
    const dash = mode === 'dash', glide = mode === 'glide', air = mode === 'air', slam = mode === 'slam'
    if (!climb && !mantle && (previous==='climb' || previous==='pole' || previous==='mantle')) grip.release()
    const link=dash && !!pose.link && pose.link.lengthSq()>.0001
    if (linked && !link) settle=.145
    else settle=Math.max(0,settle-dt)
    linked=link
    if (air && (previous==='climb'||previous==='pole')) wallExit=.12
    else wallExit=air ? Math.max(0,wallExit-dt) : 0
    inverse.copy(root.quaternion).invert()
    velocity.copy(pose.velocity).applyQuaternion(inverse)
    if (link) linkDir.copy(pose.link!).applyQuaternion(inverse).normalize()
    const reachPitch=link ? Math.asin(Math.min(1,Math.max(-1,linkDir.y))) : 0
    const reachYaw=link ? Math.max(-1.28,Math.min(1.28,Math.atan2(-linkDir.x,-linkDir.z))) : 0
    const tow=link ? smooth(.015,.33,phase) : 0
    const catchLine=link ? smooth(.63,1,phase) : 0
    if (pose.support) support.copy(pose.support).applyQuaternion(inverse).normalize()
    else support.set(0,0,-1)
    if (pose.aim) aim.copy(pose.aim).applyQuaternion(inverse).normalize()
    else aim.set(0,0,-1)
    const speed = wire ? velocity.length() : Math.hypot(velocity.x,velocity.z)
    const intensity = smooth(.04,.96,speed)
    const run = smooth(2.16,6.22,speed)
    const skimming=ground && !!pose.skimming
    const waterChange=skimming!==surf.active
    if (waterChange && previous) surfTransfer=0
    if (skimming) {
      surf.update(dt,pose.velocity,speed,previous==='air' || previous==='glide' || previous==='slam')
      surfaceY=root.position.y
    } else {
      waterJump=air && (surf.active || waterJump)
      surf.active=false
    }
    // On a hop across open water square the soles before contact. This
    // anticipation fades away on a ledge, a glide or a change of support.
    const approach=air && waterJump && !action
      ? smooth(-4,-10,velocity.y)*smooth(1.8,.06,root.position.y-surfaceY) : 0
    const walk = ground && !skimming ? intensity : 0
    const riding=ground && !skimming && !!pose.rideVelocity
    const caught=climb && reachingWall
    if (reachingWall && !caught) preview.restore(rig)
    reachingWall=ground && !riding && !skimming && !action && !pose.aim && !!pose.approach
      && preview.prepare(pose.approach,root.position,inverse,speed)
    if (riding) {
      roof.copy(pose.rideVelocity!)
      if (dt>0 && onVehicle) {
        // Lean modestly into a corner. A contact change is not a sudden acceleration.
        temp.subVectors(roof,priorRoof).multiplyScalar(1/dt).clampLength(0,11)
        load.lerp(temp,1-Math.exp(-dt*7.2))
      }
      priorRoof.copy(roof)
      roof.applyQuaternion(inverse)
    } else {
      roof.set(0,0,0)
      load.set(0,0,0)
    }
    onVehicle=riding
    bracing=lerp(bracing,riding ? .51+.49*smooth(.4,7,roof.length()) : 0,1-Math.exp(-dt*14))
    const brace=ground ? bracing*(1-walk) : 0
    const pitch = wire ? Math.asin(Math.max(-1,Math.min(1,support.y))) : 0
    const grade=smooth(.18,.64,Math.abs(pitch))
    const skate = wire ? Math.max(smooth(8,13,speed),intensity*grade) : 0
    const balance = wire ? intensity*(1-skate) : 0
    if(wire)rail.update(dt,pose.support,speed,pose.wireTurn ?? 0,previous!=='wire',!previous)
    const wireYaw = wire && Math.hypot(support.x,support.z)>.1 ? Math.atan2(-support.x,-support.z) : 0
    const stride = lerp(.664,.714,run)
    const freq = speed<2 ? speed/lerp(.88,1.3,smooth(.1,1.92,speed))
      : Math.min(2.55,2/1.3+(speed-2)*.113)
    const rate = climb ? Math.min(2.15,Math.abs(velocity.y)*.48 + speed*.27) : freq
    time += dt
    cycle = (cycle+dt*rate) % 1
    const strideTime = Math.max(.144, Math.min(.61, stride*freq/Math.max(.01,speed)))
    const stepLength=speed*strideTime/Math.max(.001,freq)
    const firstContact=ground && !skimming && !pose.cut && (previous==='air' || previous==='glide') && !action
    const lead=current[0].foot.z<=current[1].foot.z ? -1 : 1
    if(firstContact && speed>.4) {
      // Continue with the leading boot of the descending pose. An arbitrary
      // time-based gait phase could otherwise put both boots in the air.
      cycle=(lead===-1?0:.5)+.194*strideTime
    }
    feet.update(dt,pose,root,velocity,cycle,speed,run,walk,freq,stride,brace)
    idle.sample(dt,pose,ground && !riding && !skimming && !pose.aim && !action && speed<.08)
    flight.prepare(dt,pose,root.position,current[0].foot.z,current[1].foot.z)
    const breath = Math.sin(time*2.68)
    const swing = Math.cos(tau*cycle+.26), bounce = -Math.cos(2*tau*(cycle-strideTime*.5))
    const weight = -Math.cos(tau*(cycle-strideTime*.5))
    // Ascensão belongs to an ordinary airborne frame. Its elapsed time comes
    // from the movement event, so a late frame never repeats the wind-up.
    const age = pose.launch ?? -1
    // The effect timer outlives a short attack. Let that attack end this
    // gesture once and arm it again on a new launch.
    if (!(age>=0) || age<lastAge) interrupted=false
    if (age>=0 && action && action!=='drain') interrupted=true
    lastAge=age
    const launch = air && age>=0 && age<.89 && !interrupted
      ? (1-smooth(.49,.89,age))*smooth(.1,6,velocity.y) : 0
    const drive = launch ? smooth(.028,.206,age) : 0
    const unfold = launch ? smooth(.232,.69,age) : 0
    const sweep = launch ? Math.sin(Math.PI*drive) : 0
    const land = action==='land' ? (1-smooth(.16,1,phase)) : feet.impact
    const absorb=action==='land'?land:feet.followThrough
    const hit = action==='hit' ? 1-smooth(.08,1,phase) : 0
    const active = action==='punch' || action==='kick'
    strike.prepare(dt,pose)
    const {wind:anticipation,extend:reach}=strike
    const punch = action==='punch' ? reach : 0, kick = action==='kick' ? reach : 0
    const pulse = action==='pulse' ? 1-smooth(.23,.91,phase) : 0
    const drain = action==='drain' ? 1-launch : 0
    const shoot = action==='shoot' ? 1-smooth(.53,1,phase) : 0
    const aimPower = pose.aim && !action && !link ? 1-launch : shoot
    const yawAim = Math.max(-1.33,Math.min(1.33,Math.atan2(-aim.x,-aim.z)))
    const pitchAim = Math.asin(Math.max(-1,Math.min(1,aim.y)))

    // Hip translation is visual only. Ground reaction and impulses stay in the controller.
    let h = .914+.003*breath, lean = -.06, turn = -.09, tilt = .012
    let x = .022, z = 0, hipTwist = .075
    if (skimming) {
      // Left foot leads. Drop into the faster line, load the heels under
      // braking, and counter-rotate the shoulders above the angled pelvis.
      const { stance, tuck, bank, brake, swell, sway, impact } = surf
      const weight=stance*(1-kick)
      const crouch=Math.max(impact,land)
      h=.866-.119*weight-.072*tuck*(1-kick)-.046*Math.abs(bank)
        +(.013+.012*weight)*swell-.108*crouch-.082*hit-.064*pulse-.04*anticipation
      x=-.019-.046*weight+.121*bank+.023*sway-.117*kick
      z=.008-.052*weight+.092*brake+.029*crouch
      lean=-.105-.252*weight-.285*tuck*(1-kick)+.21*brake-.278*crouch
        +.029*swell-.14*punch+.28*kick-.16*pulse+.25*hit
      turn=(-.18-.292*weight-.228*bank+.074*sway)*(1-reach)
        -anticipation*side*.51+side*punch*.74+kick*.51+hit*.47
      tilt=.028+.074*weight-.318*bank+.042*sway-kick*.21
      hipTwist=(-.255-.765*weight-.092*bank)*(1-.64*reach)+side*punch*.31+kick*.23
    } else if (ground) {
      h += walk*lerp(-.032-.024*bounce,-.094+.039*bounce,run) - land*.275 - hit*.15 - pulse*.113 - drain*.08 - anticipation*.034 - punch*.022
      h-=.044*strike.guard+.03*strike.brace+.025*strike.recoil
      lean -= walk*(.036+run*.21+.061*smooth(6.5,10.8,speed)) + absorb*(.746-.21*run) - hit*.34 + punch*.16 - kick*.28 + pulse*.23
      x = lerp(x,weight*(.036-.017*run),walk) - strike.brace*.119
      z = .012*walk + .11*land-.066*punch+.015*anticipation
      turn = lerp(turn,swing*(.129+.117*run),walk) - anticipation*side*.329 + side*punch*.746 + kick*.478 + hit*.47
      turn+=.069*side*strike.recoil+.051*strike.brace
      tilt += walk*(-weight*.04+velocity.x*.014) - strike.brace*.156 - side*.094*punch
      hipTwist = lerp(hipTwist,-.171*swing,walk) - side*.151*anticipation + side*strike.drive*.362
      const loose=1-Math.max(reach,anticipation,hit,land)
      const awake=smooth(1.8,4.6,feet.still)
      const restShift=awake*(Math.sin(.96*time)*.022+.012*Math.sin(1.54*time))
      h-=feet.crouch*loose+Math.abs(restShift)*.34
      x+=loose*(.039*feet.bank-.034*feet.pivot)+restShift
      z+=loose*(.049*feet.brake-.036*feet.drive)
      lean+=feet.lean*loose+.021*awake*Math.sin(2.68*time+.55)
      tilt+=loose*feet.bodyRoll+restShift*.73
      turn+=loose*feet.bodyTurn+.064*awake*Math.sin(.81*time-.44)
      hipTwist-=loose*(.089*feet.lead+feet.bodyTurn*.28)+.72*restShift
      x-=.052*idle.shift
      h-=.018*idle.shift
      hipTwist-=.091*idle.shift
      turn+=.217*idle.shift+.198*idle.scan
      tilt+=.059*idle.shift
      lean-=.054*idle.focus
      if(brace>.001) {
        const force=temp.copy(load).applyQuaternion(inverse)
        h-=brace*(.078+.004*Math.sin(time*9.3))
        turn+=.22*brace
        lean+=brace*(-.146+.009*force.z)
        tilt-=brace*(.013*force.x+.026*Math.sin(time*2.8))
        hipTwist+=brace*.22
        x+=.003*force.x*brace
        z+=.008*force.z*brace
      }
    } else if (wire) {
      h = .815-.113*skate+.014*Math.sin(time*5)+balance*(bounce*.026-.011)
        -Math.abs(pitch)*(.102+.218*balance+.052*grade) - .054*Math.abs(Math.sin(wireYaw))
      const {stance,drive,bank,tuck,impact}=rail
      const rock=Math.sin(time*2.79)*(.97-.64*skate)
      x = .029*rock+.067*bank
      z = .038*skate+.033*drive+.031*tuck
      lean = -.142-.451*skate-.21*balance-.109*drive-.174*tuck-.089*impact
      turn = stance*(.21+.28*skate)-.23*bank
      tilt = -.107*rock-.37*bank
      hipTwist = stance*(.37+.22*skate)-.122*bank
      h-=.083*tuck+.071*impact+.057*Math.abs(bank)+.035*Math.abs(drive)
        +.028*Math.sin(Math.PI*settle/.145)
    } else if (runningWall) {
      grip.prepare(pose,root.position,inverse,dt)
      wall.prepare(pose,root.position,support,velocity)
      h=wall.hip.y
      x=wall.hip.x+support.x*grip.relief.lift
      z=wall.hip.z+support.z*grip.relief.lift
      lean=wall.lean
      turn=wall.yaw+wall.turn
      hipTwist=wall.twist
      tilt=wall.bank
    } else if (climb || mantle) {
      grip.prepare(pose,root.position,inverse,dt)
      h = grip.y
      x = grip.x*Math.cos(grip.yaw)+grip.z*Math.sin(grip.yaw)
      z = grip.z*Math.cos(grip.yaw)-grip.x*Math.sin(grip.yaw)
      lean = grip.pitch
      turn = grip.shoulders+grip.yaw
      hipTwist = grip.twist+grip.yaw
      tilt = grip.tilt
    } else if (glide || air) {
      h = flight.hipY-.092*approach
      x = flight.hipX
      lean = flight.lean-.18*approach
      turn = flight.turn-.43*approach
      hipTwist+=flight.hipYaw-.713*approach
      tilt = flight.tilt
      if (launch) {
        // The pelvis leads the uppercut. Raise the right shoulder against
        // the left knee, then let the torso unwind as upward speed bleeds off.
        const extend=smooth(.014,.158,age)
        h=lerp(h,.689+.256*extend-.036*unfold,launch)
        x=lerp(x,.045-.076*extend+.035*unfold,launch)
        z=lerp(z,.061-.064*extend,launch)
        lean=lerp(lean,-.524+.61*drive-.189*unfold,launch)
        turn=lerp(turn,-.421+.718*extend-.41*unfold,launch)
        tilt=lerp(tilt,-.134+.365*drive-.116*unfold,launch)
        hipTwist=lerp(hipTwist,.222-.536*extend+.263*unfold,launch)
      }
    } else if (link) {
      // Right hand takes the line, the far shoulder and right boot trail.
      // Fold the left knee under the body before touching the cable.
      h=.695+.161*tow-.159*catchLine
      x=-.062+.061*catchLine
      z=.072*tow-.081*catchLine
      lean=lerp(-.492-.435*tow+.59*reachPitch,-.482,catchLine)
      tilt=.149+.13*tow-.223*catchLine
      turn=.411+.46*reachYaw-.094*catchLine
      hipTwist=-.221+.228*reachYaw+.593*catchLine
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
    const yaw = lerp(turn,skimming ? .23+yawAim*.41 : .36+yawAim*.57,focus)
    if (skimming && focus) {
      // Let the pelvis follow a target across the front of the stance.
      // The wrist can fire immediately without overtwisting the lower back.
      hipTwist=lerp(hipTwist,-.312+.27*yawAim,focus)
      lean*=1-.3*focus
    }
    lean += focus*(.066+pitchAim*.36)
    const reset = !previous || !!pose.cut
    if (previous && (changingWall || waterChange || mode !== previous || action !== previousAction || moving!==(speed>.38) || (launch && !lastLaunch))) transition = .115
    // A cut to glide, a hit or a knockdown may happen far from the apex.
    // Ease out from the current joints instead of restarting a jump pose.
    if (lastLaunch>.03 && !launch) {
      recovery=0
      sweepOut=smooth(.12,.46,current[1].hand.y)
    } else if (launch) recovery=recoveryTime
    lastLaunch=launch
    moving=speed>.38
    previous = mode
    previousAction = action
    transition = Math.max(0,transition-dt)
    let blend = reset || transition <= 0 || active || strike.guard || shoot || pulse || drain || down ? 1 : 1-Math.exp(-dt*29)
    if (runningWall || (mantle || climb && grip.guarded) && pose.grip) blend=1
    const releasing=recovery<recoveryTime
    let arcOut=0
    if (surfTransfer<1 && !active && !shoot && !pulse && !drain && !down && !wire && !launch && !releasing) {
      // Keep some of the carve on takeoff. Distribute the torso rotation
      // across the transfer rather than snapping the hips under the chest.
      const from=smooth(0,1,surfTransfer)
      surfTransfer=Math.min(1,surfTransfer+dt/.164)
      const to=smooth(0,1,surfTransfer)
      blend=to>=1 ? 1 : (to-from)/(1-from)
    } else surfTransfer=1
    if (releasing) {
      const from=smooth(0,recoveryTime,recovery)
      recovery=Math.min(recoveryTime,recovery+dt)
      const to=smooth(0,recoveryTime,recovery)
      blend=to>=1 ? 1 : (to-from)/(1-from)
      // Carry the raised wrist around the shoulder, clear of the hood.
      arcOut=sweepOut*.888*(to-from)*(1-to)
    } else if (launch && transition>0 && !reset) {
      const rate=lerp(12.5,29,smooth(.003,.043,age))
      blend=lerp(1-Math.exp(-dt*rate),1,smooth(.022,.113,age))
    }
    const torsoBlend=caught ? Math.max(.82,blend)
      : skimming && focus && !reset ? Math.min(blend,1-Math.exp(-dt*26)) : blend
    hip.position.lerp(temp.set(x+feet.hipX,h,z+feet.hipZ),feet.onParked ? 1 : climb ? Math.max(caught ? .93 : .72,blend) : blend)
    hip.quaternion.slerp(bootQ.setFromEuler(angles.set(0,hipTwist,-tilt*.21)),torsoBlend)
    chest.setFromEuler(angles.set(lean,yaw,tilt,'YXZ'))
    back.quaternion.slerp(bootQ.copy(hip.quaternion).invert().multiply(chest),torsoBlend)
    chest.multiplyQuaternions(hip.quaternion,back.quaternion)
    if (reachingWall) preview.brace(rig,chest)
    const gaze = Math.sin(time*.92)+.29*Math.sin(time*2.11)
    const rest = ground ? (1-(skimming ? surf.stance : walk))*(1-focus) : 0
    const gazeYaw=runningWall ? wall.turn : climb || mantle ? grip.shoulders+.24*grip.side : yaw
    const lookAhead=wire ? -.57*rail.glance*(1-focus) :
      ground && !skimming && !action && !focus ? feet.lead*.182-.161*feet.bank : 0
    head.quaternion.slerp(bootQ.setFromEuler(angles.set(-lean*.78 + (climb && !runningWall ? grip.glance : 0)
      + pitchAim*.56*focus - idle.lookDown + .017*breath + (down ? -.61 : 0) - (slam ? .67 : 0)
      + launch*(.18+.294*drive-.207*unfold)+(skimming ? .072*surf.tuck : 0)
      +(link ? .615*reachPitch*(1-.67*catchLine) : 0),
      -.79*gazeYaw + lookAhead + idle.scan - (.358+.082*idle.flick)*idle.focus + yawAim*.57*focus + rest*.078*gaze-.169*launch+.432*reachYaw
        -(skimming ? .182*surf.bank*(1-focus) : 0),-.72*tilt+.023*rest*Math.sin(1.41*time),'YXZ')),torsoBlend)
    const blinkAt=time%8.69
    const eyeOpen=smooth(.012,.098,Math.min(Math.abs(blinkAt-2.69),Math.abs(blinkAt-6.23),Math.abs(blinkAt-6.54)))
    blink.scale.y=.064+(.857-.12*focus-.39*hit-.69*Number(down))*eyeOpen
    const glance=rest*(.56*Math.tanh(6*Math.sin(time*1.37))+.27*Math.sin(time*.73))
    sight.position.set(.00116*(glance*(1-idle.focus)-yawAim*focus*.67+idle.focus-.7*idle.scan),.00033*(pitchAim*focus+.47*Math.sin(time*1.7)+launch-1.6*idle.focus),0)
    const c = sat(pose.charge)
    energy.setScalar(.43+c*1.31+idle.spark*1.14 + (shoot+drain+pulse)*.89+.065*breath+launch*(.53+.66*sweep)
      +(link ? 1.27-.46*catchLine : 0))

    for (let i=0; i<2; i++) {
      const limb = limbs[i]
      const { s, thigh, shin, boot, sleeve, cuff, hand, fingers, braid, brow } = limb
      brow.position.y=.00105*rest*(.6*Math.sin(time*2.1+s)+s*.59)-.0024*(focus+hit+.7*launch)-.00141*(1-eyeOpen)
      const gait = (cycle+i*.5)%1
      const { foot, hand: palm, pole, knee } = goal
      goal.pitch = 0
      goal.roll = 0
      goal.toe = 0
      goal.yaw = -.14*s
      goal.wrist = 0
      goal.twist = -.1*s
      goal.grip = .34
      goal.contact = 0
      foot.set(.151*s, .09, .075*s)
      knee.set(s*.143,0,-1)
      palm.set(.065*s,-.531,-.104-.035*s + .016*breath)
      pole.set(.145*s,-.19,1)

      // Shorten contact at higher speeds instead of letting the planted foot slide.
      const planted = gait < strideTime
      const swingTime = sat((gait-strideTime)/(1-strideTime))
      const arc = Math.sin(Math.PI*swingTime)
      const contact=sat(gait/strideTime)
      const push = planted ? contact-.5 : .5-smooth(.083,.92,swingTime)+arc*(.143+.315*run)*(1-swingTime)
      const travel = push*stepLength
      const rise = arc*(1.16-.72*swingTime)
      if (skimming) {
        const { stance, tuck, bank, brake, swell, sway } = surf
        // Flat soles share the contact plane. Let the knees and ankles
        // take the swell so neither leg falls into an alternating stride.
        foot.set(s*(.195+.033*stance),.09,s*(.066+.222*stance+.042*tuck))
        goal.yaw=lerp(-.221*s,s===1 ? -1.28 : -.38,stance)
        knee.set(lerp(.32*s,s===1 ? .941 : .058,stance)+.18*bank,-.055,
          s===1 ? -1+.58*stance : -1)
        const height=-.419+.266*stance-.099*tuck+.047*sway*s-.18*s*bank+.035*swell
        palm.set(s*(.218+.213*stance-.049*tuck)-.042*bank,height-.046*s*stance,
          -.094+stance*(.274*s+.084)+.051*tuck-.107*brake)
        pole.set(s*.113,-.484,.971)
        goal.grip=.133+.096*tuck
        goal.wrist=-s*(.097+.035*stance)
        goal.twist+=s*.227*stance
      } else if (ground) {
        const step=feet.legs[i]
        goal.pitch=step.pitch
        const ankle=.09*Math.cos(step.pitch)+Math.max(.085*Math.sin(step.pitch),-.187*Math.sin(step.pitch))
        foot.set(step.x,ankle+step.lift+step.level,step.z)
        goal.yaw=step.yaw
        const arm = Math.cos(tau*gait+.214)
        const armArc=Math.sin(tau*gait-.17)
        const bend=feet.bank*s
        const stagger=armArc*run*.047
        palm.lerp(temp.set((.063+.019*run+.036*armArc*run-.05*bend)*s,
          -.496+.284*run-(.049+.11*run)*arm+stagger-.073*bend-.09*feet.brake,
          (.198+.114*run)*arm-.092-.023*run+.069*feet.drive+.044*feet.brake),walk)
        palm.x+=s*(.058*feet.brake+.031*Math.abs(feet.pivot))
        goal.grip += walk*(.172+.77*run-.139*armArc-.096*Math.abs(bend))
        goal.wrist+=.108*s*armArc*walk
        pole.set(s*(.21+.061*run-.045*bend),-.61-.16*run,1)
        knee.x+=.107*velocity.x/Math.max(1,speed)
        idle.gesture(s,goal)
        if(brace>.001) {
          palm.lerp(temp.set(.278*s,-.382+.031*s*Math.sin(time*3),-.117+.114*s),brace)
          goal.grip*=1-.77*brace
        }
      } else if (wire) {
        const {order,bank,tuck,drive,impact}=rail
        const lift = .09+balance*rise*.321
        // The sole socket sits two centimetres ahead of the ankle. Keep
        // its centre on the cable as the boot turns into a fast slide.
        goal.toe=-.055*s+.23*skate*rail.stance+rail.toe
        const forward=lerp(order*s*(.165+.112*skate)*(1-.36*Math.abs(bank)),travel,balance)
          +.02*Math.cos(goal.toe)*(1-balance)
        const width=s*(.003+.054*arc*balance)+.02*Math.sin(goal.toe)
        const along=forward*Math.cos(pitch)+lift*Math.sin(pitch)
        foot.set(width*Math.cos(wireYaw)+along*Math.sin(wireYaw),lift*Math.cos(pitch)-forward*Math.sin(pitch),
          along*Math.cos(wireYaw)-width*Math.sin(wireYaw))
        goal.pitch = pitch-arc*balance*.54
        goal.yaw = wireYaw
        knee.set(.34*s+.25*bank,0,-1)
        palm.set(s*(.526-.098*skate-.066*balance-.085*tuck)-.047*bank,
          -.113-.11*skate+.105*s*Math.sin(time*2.6)*(1-Math.abs(bank))-.212*s*bank-.071*tuck+.094*impact,
          .082*s*rail.stance+.152*skate+.157*balance*Math.cos(tau*gait)+.103*drive+.114*tuck)
        pole.set(s*.15,-.47-.23*bank*s,1)
        goal.wrist=-.123*bank+.07*s*drive
        goal.grip = .26*tuck+.096*Math.abs(bank)
      } else if (climb || mantle) {
        shoulder.copy(sleeve.position).applyQuaternion(chest).add(hip.position)
          .add(temp.copy(back.position).applyQuaternion(hip.quaternion))
        if(runningWall) wall.limb(s,shoulder,goal)
        else grip.limb(s,shoulder,goal)
      } else if (glide || air) {
        if(launch<1)flight.limb(s,goal,glide)
        if (approach) {
          foot.lerp(temp.set(.211*s,.127,.29*s),approach)
          goal.pitch*=1-approach
          goal.yaw=lerp(goal.yaw,s===1 ? -1.16 : -.36,approach)
          knee.lerp(temp.set(s===1 ? .91 : .08,-.055,s===1 ? -.44 : -1),approach)
          palm.y-=.36*approach
        }
        if (launch) {
          goal.twist=lerp(goal.twist,-.1*s,launch)
          goal.wrist*=1-launch
          knee.lerp(temp.set(s*.143,0,-1),launch)
          const lift=smooth(.012,.18,age)
          if (s===1) {
            foot.lerp(temp.set(.178,.141+.058*lift+.095*unfold,.209+.096*lift+.069*unfold),launch)
            goal.pitch=lerp(goal.pitch,-.34-.783*lift,launch)
            palm.lerp(temp.set(.087+.063*drive+.212*sweep+.151*unfold,
              -.317+.837*drive-.166*unfold,-.241+.121*drive-.123*sweep+.21*unfold),launch)
            pole.lerp(temp.set(.693,-.36,.86-.468*drive),launch)
            goal.wrist=.183*drive*launch
            goal.twist+=.41*drive*launch
            goal.grip=lerp(goal.grip,1.19*(1-smooth(.073,.192,age))+.033,launch)
          } else {
            foot.lerp(temp.set(-.173-.066*lift,.163+.436*lift-.134*unfold,-.201+.097*lift-.086*unfold),launch)
            knee.lerp(temp.set(-.454,-.071,-1),launch)
            goal.pitch=lerp(goal.pitch,-.16-.588*lift,launch)
            palm.lerp(temp.set(-.275-.141*drive-.057*sweep,-.144-.085*drive-.094*unfold,
              -.307+.562*drive-.171*unfold),launch)
            pole.lerp(temp.set(-.164,-.749,.86),launch)
            goal.wrist=.298*drive*launch
            goal.grip=lerp(goal.grip,.204+.29*unfold,launch)
          }
        }
      } else if (link) {
        const trail=s===1
        const lift=trail ? .176+.206*tow : .273+.295*tow
        foot.set(s*(.168-.153*catchLine),lerp(lift,.101,catchLine),
          lerp(trail ? .341+.291*tow : -.163+.314*tow,.209*s,catchLine))
        goal.pitch=lerp(trail ? -1.23 : -.81,-.094,catchLine)
        knee.set(s*.269,0,-1)
        if (trail) {
          const length=.527+.027*tow-.128*catchLine
          palm.copy(linkDir).multiplyScalar(length)
          palm.x+=.033+.187*catchLine
          palm.y+=.062*catchLine
          pole.set(.83,-.713,.466)
          goal.grip=.107+.617*Math.sin(Math.PI*phase)
          goal.wrist=.32+.217*tow
          goal.twist=.29
        } else {
          palm.set(-.166-.297*catchLine,-.232-.056*Math.sin(phase*Math.PI),
            .179+.258*tow-.324*catchLine)
          pole.set(-.27,-.64,.92)
          goal.grip=.217
          goal.wrist=.294
        }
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

      if (ground && (absorb || hit)) {
        const follow=absorb*(1-.38*run)
        palm.lerp(temp.set(s*(.23+.06*run),-.36-.089*follow,-.29+.124*s*swing*run),follow+hit)
        goal.grip*=1-.58*follow
      }
      if(ground && action==='kick')strike.boot(s,goal,skimming || feet.onParked,velocity,feet.legs[i].level)
      if(ground && action==='kick' && s===1 && feet.onParked)feet.stopKick(goal)
      strike.hand(s,goal,action==='punch')
      if (drain || pulse) {
        palm.lerp(temp.set((drain ? .171 : .47)*s,drain ? .151 : .03,drain ? -.476 : -.206),Math.max(drain,pulse))
        pole.lerp(temp.set(s*.49,-.74,.78),launch ? drain : 1)
        goal.grip *= launch
      }
      if (focus && !down) {
        if (s===1) {
          palm.lerp(temp.copy(aim).multiplyScalar(.558).addScaledVector(origin.set(-.065,-.014,0),1),focus)
          goal.grip = lerp(.02,goal.grip,launch)
          goal.wrist = goal.wrist*launch+.58*focus
          pole.lerp(temp.set(.47,-.89,.42),1-launch)
        } else {
          palm.lerp(temp.set(-.08,-.28,-.313),focus)
        }
      }
      const now = current[i]
      const plant=wire || caught || feet.onParked || firstContact && feet.legs[i].planted ? 1 : Math.max(blend,kick,climb ? .64 : 0)
      const armBlend=caught || (shoot || link) && s===1 ? 1 : Math.max(blend,punch,climb ? .94 : 0)
      now.foot.lerp(foot,plant)
      // Catch the wall in depth first. Let the palms slide up into their
      // first holds, avoiding a sudden reach from a low running arm.
      if (climb && (!caught || preview.contact<.6) && transition>0 && !action && !focus && blend<1)
        palm.y=lerp(now.hand.y,palm.y,blend/armBlend)
      now.hand.lerp(palm,armBlend)
      if (s===1 && !action) now.hand.x+=arcOut
      now.pole.lerp(pole,armBlend)
      now.knee.lerp(knee,plant)
      now.pitch = lerp(now.pitch,goal.pitch,plant)
      now.yaw = lerp(now.yaw,goal.yaw,plant)
      now.roll = lerp(now.roll,goal.roll,plant)
      now.toe = lerp(now.toe,goal.toe,plant)
      now.wrist = lerp(now.wrist,goal.wrist,armBlend)
      now.twist = lerp(now.twist,goal.twist,armBlend)
      now.grip = lerp(now.grip,goal.grip,armBlend)
      now.contact = lerp(now.contact,action || focus ? 0 : goal.contact,armBlend)
      if (goal.contact) now.wristQ.copy(goal.wristQ)
      if (wallExit && !launch && !action) {
        shoulder.copy(sleeve.position).applyQuaternion(chest).add(hip.position)
          .add(temp.copy(back.position).applyQuaternion(hip.quaternion))
        grip.detach(shoulder,now.hand,root.position,inverse)
      }
      origin.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
      if (climb && grip.relief.active) {
        // Probe after blending. On transfer from an awning the displayed
        // palm can be several centimetres above or below its next hold.
        grip.relief.feet(origin,now.foot,now.knee)
        if (goal.contact && !action && !focus)grip.relief.hands(s,shoulder,now.hand,now.pole)
      }
      if (skimming && !(strike.chamber && s===1)) {
        // During touchdown the airborne pelvis may still be above its
        // surfing height. Plant each boot within the available leg reach.
        now.pitch=now.toe=0
        now.foot.y=.09
        const reach=-shin.position.y-boot.position.y-.001
        const radiusSq=reach**2-(origin.y-.09)**2
        const dx=now.foot.x-origin.x,dz=now.foot.z-origin.z
        const d2=dx*dx+dz*dz
        if (d2>radiusSq && d2>0) {
          const ratio=Math.sqrt(Math.max(0,radiusSq)/d2)
          now.foot.x=origin.x+dx*ratio
          now.foot.z=origin.z+dz*ratio
        }
      }
      if (reachingWall) {
        shoulder.copy(sleeve.position).applyQuaternion(chest).add(hip.position)
          .add(temp.copy(back.position).applyQuaternion(hip.quaternion))
        preview.overlay(s,shoulder,now)
      }
      const visible=reachingWall ? preview : now
      temp.copy(visible.foot).sub(origin)
      bootQ.setFromEuler(angles.set(now.pitch,now.yaw,now.roll,'YXZ'))
      if(now.toe) bootQ.multiply(localYaw.setFromEuler(angles.set(0,now.toe,0)))
      solver.solve(hip.quaternion,thigh,shin,boot,temp,visible.knee,false,bootQ)
      solver.solve(chest,sleeve,cuff,hand,visible.hand,visible.pole,true)
      hand.rotation.set(0,now.twist,now.wrist)
      if (visible.contact>.001) {
        bootQ.copy(chest).multiply(sleeve.quaternion).multiply(cuff.quaternion).invert().multiply(visible.wristQ)
        hand.quaternion.slerp(bootQ,visible.contact)
      }
      fingers.rotation.z = -s*visible.grip
      const braidPitch = -.052*Math.sin(time*3.2+s) - .116*walk*swing + .117*lean-.048*wind
      braid.rotation.x = launch || releasing || surfTransfer<1 ? lerp(braid.rotation.x,braidPitch,blend) : braidPitch
      braid.rotation.z = .052*s+.057*Math.cos(time*3.69+s)-.254*swirl
    }

    // A critically damped wind response drives a six-joint cloth strip.
    const airspeed=riding ? Math.hypot(velocity.x+roof.x,velocity.z+roof.z) : speed
    const breeze = Math.min(1,airspeed*.114 + Math.abs(velocity.y)*.061 + (glide || dash ? .32 : 0))
    const change = wind-breeze
    const decay = Math.exp(-10*dt)
    const speedTerm = inertia+10*change
    wind = breeze+(change+speedTerm*dt)*decay
    inertia = (inertia-10*speedTerm*dt)*decay
    const swivel = reset || !dt ? 0 : Math.max(-.4,Math.min(.4,Math.sin(root.rotation.y-lastYaw)*.07/dt))
    swirl = lerp(swirl,swivel,1-Math.exp(-12*dt))
    lastYaw = root.rotation.y
    clothPhase = (clothPhase + dt*(4.1+4.6*wind))%tau
    hood.rotation.set(.027*breath+.055*walk*bounce-.112*wind,-.19*swirl+.028*wind*Math.sin(clothPhase),-.079*swirl)
    for (let i=0; i<scarf.length; i++) {
      const joint = scarf[i], wave = clothPhase-i*.94
      if (!i) {
        const angle=.17+.11*Math.sin(wave)-.19*wind-lean*.69+.54*launch*drive
        joint.rotation.set(launch || releasing || surfTransfer<1 ? lerp(joint.rotation.x,angle,blend) : angle,-.93+.11*wind+swirl*.29,.51)
      }
      else joint.rotation.set((.32-.301*wind)*Math.exp(-.37*(i-1)) + (.071+.115*wind)*Math.sin(wave),
        .023+(.088+.093*wind)*Math.cos(wave)+swirl*.11, (.15+.073*wind)*Math.sin(wave+.39))
    }
    roll.apply(pose.roll,lead,firstContact || reset)
    for(const limb of limbs) fitBends(limb)
  }
}
