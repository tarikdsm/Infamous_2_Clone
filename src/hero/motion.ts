import { Euler, Quaternion, Vector3 } from 'three'
import type { Color } from 'three'
import type { HeroPose } from '../contracts.ts'
import { LimbSolver } from './ik.ts'
import { Surf } from './surf.ts'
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
    pitch: 0, yaw: 0, toe:0, wrist: 0, twist: 0, grip: 0,
  }
}

export function animate(rig: Rig, energy: Color) {
  const { root, hip, back, head, blink, sight, hood, limbs, scarf } = rig
  const solver = new LimbSolver()
  const surf = new Surf()
  const velocity = new Vector3(), support = new Vector3(), aim = new Vector3()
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
  let time = 0, cycle = 0, wind = 0, inertia = 0, lastYaw = 0, clothPhase = 0, swirl = 0, moving=false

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
    const skate = wire ? smooth(8,13,speed) : 0
    const balance = wire ? intensity*(1-skate) : 0
    const pitch = Math.max(-.38,Math.min(.38,Math.asin(Math.max(-1,Math.min(1,support.y)))))
    const wireYaw = wire && Math.hypot(support.x,support.z)>.1 ? Math.atan2(-support.x,-support.z) : 0
    const stride = lerp(.664,.714,run)
    const freq = speed<2 ? speed/lerp(.88,1.3,smooth(.1,1.92,speed))
      : Math.min(2.55,2/1.3+(speed-2)*.113)
    const rate = climb ? Math.min(2.15,Math.abs(velocity.y)*.48 + speed*.27) : freq
    time += dt
    cycle = (cycle+dt*rate) % 1
    const strideTime = Math.max(.144, Math.min(.61, stride*freq/Math.max(.01,speed)))
    const stepLength=speed*strideTime/Math.max(.001,freq)
    const breath = Math.sin(time*2.68)
    const swing = Math.cos(tau*cycle+.26), bounce = -Math.cos(2*tau*(cycle-strideTime*.5))
    const weight = -Math.cos(tau*(cycle-strideTime*.5))
    const fall = smooth(3,-4,velocity.y)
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
    const land = action==='land' ? (1-smooth(.16,1,phase)) : 0
    const hit = action==='hit' ? 1-smooth(.08,1,phase) : 0
    const active = action==='punch' || action==='kick'
    const anticipation = active ? Math.sin(sat(phase/.3)*Math.PI) : 0
    const reach = active ? smooth(.17,.42,phase)*(1-smooth(.5,.93,phase)) : 0
    const punch = action==='punch' ? reach : 0, kick = action==='kick' ? reach : 0
    const pulse = action==='pulse' ? 1-smooth(.23,.91,phase) : 0
    const drain = action==='drain' ? 1-launch : 0
    const shoot = action==='shoot' ? 1-smooth(.53,1,phase) : 0
    const aimPower = pose.aim && !action ? 1-launch : shoot
    const yawAim = Math.max(-1.33,Math.min(1.33,Math.atan2(-aim.x,-aim.z)))
    const pitchAim = Math.asin(Math.max(-1,Math.min(1,aim.y)))
    const mantleRise = smooth(.04,.62,phase)*(1-smooth(.67,1,phase))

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
      h += walk*lerp(-.032-.024*bounce,-.094+.039*bounce,run) - land*.275 - hit*.15 - pulse*.113 - drain*.08 - anticipation*.077 - punch*.047
      lean -= walk*(.036+run*.21+.061*smooth(6.5,10.8,speed)) + land*.79 - hit*.34 + punch*.16 - kick*.28 + pulse*.23
      x = lerp(x,weight*(.036-.017*run),walk) - kick*.115
      z = .012*walk + .11*land
      turn = lerp(turn,swing*(.129+.117*run),walk) - anticipation*side*.51 + side*punch*.74 + kick*.51 + hit*.47
      tilt += walk*(-weight*.04+velocity.x*.014) - kick*.21
      hipTwist = lerp(hipTwist,-.171*swing,walk) + side*punch*.31 + kick*.23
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
        -Math.abs(pitch)*(.102+.218*balance) - .054*Math.abs(Math.sin(wireYaw))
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
      h = .89-.092*approach
      lean = -.28-.036*fall-.18*approach
      turn = -.26+.5*fall-.43*approach
      hipTwist-=.713*approach
      tilt = .1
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
    const reset = !previous
    if (previous && (waterChange || mode !== previous || action !== previousAction || moving!==(speed>.38) || (launch && !lastLaunch))) transition = .115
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
    let blend = reset || transition <= 0 || active || shoot || pulse || drain || down ? 1 : 1-Math.exp(-dt*29)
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
    } else if (launch && transition>0) {
      const rate=lerp(12.5,29,smooth(.003,.043,age))
      blend=lerp(1-Math.exp(-dt*rate),1,smooth(.022,.113,age))
    }
    const torsoBlend=skimming && focus && !reset ? Math.min(blend,1-Math.exp(-dt*26)) : blend
    hip.position.lerp(temp.set(x,h,z),blend)
    hip.quaternion.slerp(bootQ.setFromEuler(angles.set(0,hipTwist,-tilt*.21)),torsoBlend)
    chest.setFromEuler(angles.set(lean,yaw,tilt,'YXZ'))
    back.quaternion.slerp(bootQ.copy(hip.quaternion).invert().multiply(chest),torsoBlend)
    chest.multiplyQuaternions(hip.quaternion,back.quaternion)
    const gaze = Math.sin(time*.92)+.29*Math.sin(time*2.11)
    const rest = ground ? (1-(skimming ? surf.stance : walk))*(1-focus) : 0
    head.quaternion.slerp(bootQ.setFromEuler(angles.set(-lean*.78 + (climb ? .36 : 0)
      + pitchAim*.56*focus + .017*breath + (down ? -.61 : 0) - (slam ? .67 : 0)
      + launch*(.18+.294*drive-.207*unfold)+(skimming ? .072*surf.tuck : 0),
      -.79*yaw + yawAim*.57*focus + rest*.078*gaze-.169*launch
        -(skimming ? .182*surf.bank*(1-focus) : 0),-.72*tilt+.023*rest*Math.sin(1.41*time),'YXZ')),torsoBlend)
    const blinkAt=time%8.69
    const eyeOpen=smooth(.012,.098,Math.min(Math.abs(blinkAt-2.69),Math.abs(blinkAt-6.23),Math.abs(blinkAt-6.54)))
    blink.scale.y=.064+(.857-.12*focus-.39*hit-.69*Number(down))*eyeOpen
    const glance=rest*(.56*Math.tanh(6*Math.sin(time*1.37))+.27*Math.sin(time*.73))
    sight.position.set(.00116*(glance-yawAim*focus*.67),.00033*(pitchAim*focus+.47*Math.sin(time*1.7)+launch),0)
    const c = sat(pose.charge)
    energy.setScalar(.43+c*1.31 + (shoot+drain+pulse)*.89+.065*breath+launch*(.53+.66*sweep))

    for (let i=0; i<2; i++) {
      const limb = limbs[i]
      const { s, thigh, shin, boot, sleeve, cuff, hand, fingers, braid, brow } = limb
      brow.position.y=.00105*rest*(.6*Math.sin(time*2.1+s)+s*.59)-.0024*(focus+hit+.7*launch)-.00141*(1-eyeOpen)
      const gait = (cycle+i*.5)%1
      const { foot, hand: palm, pole, knee } = goal
      goal.pitch = 0
      goal.toe = 0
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
        const speedInv = 1 / Math.max(.01,speed)
        const lateral=velocity.x*speedInv,forward=-velocity.z*speedInv
        const sideStep=Math.abs(lateral)
        const roll=.311+.29*run
        // Rock about the heel on landing, then about the toe at push off.
        const flex=planted ? .136*(1-smooth(0,.182,contact))-roll*smooth(.664,1,contact)
          : -roll*(1-smooth(.09,.71,swingTime))-(.157+.51*run)*arc*(1-smooth(.26,.75,swingTime))+.136*smooth(.64,.95,swingTime)
        goal.pitch=flex*walk*Math.max(0,forward)
        const ankle=.09*Math.cos(goal.pitch)+Math.max(.085*Math.sin(goal.pitch),-.187*Math.sin(goal.pitch))
        foot.lerp(temp.set((.093+.101*sideStep)*s - lateral*travel*(1-.465*sideStep),
          ankle+rise*(.086+run*.29),forward*travel+.138*s*sideStep),walk*(1-kick))
        goal.yaw *= 1-.76*walk
        const arm = Math.cos(tau*gait+.214)
        palm.lerp(temp.set((.063+.019*run)*s,-.496+.284*run-(.049+.11*run)*arm,
          (.198+.114*run)*arm-.092-.023*run),walk)
        goal.grip += walk*(.172+.77*run)
        pole.set(s*.21,-.61-.16*run,1)
        if(brace>.001) {
          foot.x+=.048*brace*s
          foot.z+=.075*brace*s
          palm.lerp(temp.set(.278*s,-.382+.031*s*Math.sin(time*3),-.117+.114*s),brace)
          goal.grip*=1-.77*brace
        }
      } else if (wire) {
        const forward = lerp(s*(.165+.112*skate),travel,balance)
        const lift = .09+balance*rise*.321
        const width=s*(.003+.054*arc*balance), along=forward*Math.cos(pitch)+lift*Math.sin(pitch)
        foot.set(width*Math.cos(wireYaw)+along*Math.sin(wireYaw),lift*Math.cos(pitch)-forward*Math.sin(pitch),
          along*Math.cos(wireYaw)-width*Math.sin(wireYaw))
        goal.pitch = pitch-arc*balance*.54
        goal.yaw = wireYaw
        goal.toe=-.055*s+.23*skate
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
        if (approach) {
          foot.lerp(temp.set(.211*s,.127,.29*s),approach)
          goal.pitch*=1-approach
          goal.yaw=lerp(goal.yaw,s===1 ? -1.16 : -.36,approach)
          knee.lerp(temp.set(s===1 ? .91 : .08,-.055,s===1 ? -.44 : -1),approach)
          palm.y-=.36*approach
        }
        if (launch) {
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

      if (ground && (land || hit)) palm.lerp(temp.set(s*.23,-.36,-.29),land+hit)
      if (ground && kick && s===1) {
        foot.lerp(temp.set(.104,1.049,-.79),kick)
        goal.pitch = .61*kick
        if (skimming) goal.yaw=lerp(goal.yaw,-.14,kick)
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
      const plant=wire ? 1 : Math.max(blend,kick)
      const armBlend=shoot && s===1 ? 1 : Math.max(blend,punch)
      now.foot.lerp(foot,plant)
      now.hand.lerp(palm,armBlend)
      if (s===1 && !action) now.hand.x+=arcOut
      now.pole.lerp(pole,armBlend)
      now.knee.lerp(knee,blend)
      now.pitch = lerp(now.pitch,goal.pitch,plant)
      now.yaw = lerp(now.yaw,goal.yaw,plant)
      now.toe = lerp(now.toe,goal.toe,plant)
      now.wrist = lerp(now.wrist,goal.wrist,armBlend)
      now.twist = lerp(now.twist,goal.twist,armBlend)
      now.grip = lerp(now.grip,goal.grip,armBlend)
      origin.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
      if (skimming && !(kick && s===1)) {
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
      temp.copy(now.foot).sub(origin)
      bootQ.setFromEuler(angles.set(now.pitch,now.yaw,0,'YXZ'))
      if(now.toe) bootQ.multiply(localYaw.setFromEuler(angles.set(0,now.toe,0)))
      solver.solve(hip.quaternion,thigh,shin,boot,temp,now.knee,false,bootQ)
      solver.solve(chest,sleeve,cuff,hand,now.hand,now.pole,true)
      hand.rotation.set(0,now.twist,now.wrist)
      fingers.rotation.z = -s*now.grip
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
  }
}
