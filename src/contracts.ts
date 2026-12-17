import type { Group, Object3D, Vector3 } from 'three'

/** Shared between drawing and simulation. Distances in metres, time in seconds, feet at origin. */
export type Quality = 'low' | 'medium' | 'high' | 'ultra'
export type SolidKind = 'ground' | 'building' | 'roof' | 'vehicle' | 'prop' | 'tree' | 'bridge' | 'water' | 'facade'
/** Shallow, visual climbing contacts. The horizontal coordinate is
 * x*nz - z*nx in world space. Depth starts at the facade itself. */
export interface Relief {
  nx:number
  nz:number
  u0:number
  u1:number
  y0:number
  y1:number
  depth:number
}
export interface Solid {
  id: number
  min: Vector3
  max: Vector3
  kind: SolidKind
  climbable: boolean
  /** Outdoor relay or transformer with the yellow voltage sign. */
  energized?: boolean
  relief?: Relief[]
}
export interface Pole {
  /** A longer insulated saddle leaves foot clearance on steep lines. */
  cap?: number
  /** IDs for solids and poles belong to the same namespace. */
  id: number
  base: Vector3
  height: number
  radius: number
}
export interface Wire {
  id: number
  a: Vector3
  b: Vector3
  /** y(t) = lerp(a.y,b.y,t) - 4 * sag * t * (1-t) */
  sag: number
}
export interface Landmark {
  id: string
  name: string
  pos: Vector3
  radius: number
  kind: 'arena' | 'lookout' | 'district' | 'start' | 'port' | 'park'
}
export interface CityLayout {
  solids: Solid[]
  poles: Pole[]
  wires: Wire[]
  spawn: Vector3
  waterY: number
  /** Street grid and its quay. Port structures extend into the navigable bay. */
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number }
  landmarks: Landmark[]
  /** Flush induction coils. They charge the player only on this exact floor. */
  inductors?: Vector3[]
}
export interface City extends CityLayout {
  ferryX: number
  ferrySpeed: number
  root: Group
  sight: import('./motion/visibility.ts').CableVisibility
  setWeather(storm: number, night: number): void
  overload(at: Vector3 | null, time: number, reduced: boolean): void
  update(time: number, cameraPosition: Vector3, quality: Quality): void
  dispose(): void
}

export type MotionMode = 'ground' | 'air' | 'glide' | 'wire' | 'climb' | 'pole' | 'mantle' | 'dash' | 'slam'
export interface MotionInput {
  move: Vector3
  look: Vector3
  jumpPressed: boolean
  launchPressed?: boolean
  jumpHeld: boolean
  dashPressed: boolean
  linkPressed?: boolean
  /** Available only during free traversal, with a clear lateral input. */
  wallRunEnabled?: boolean
  /** Walk slowly or lower from a ledge during free exploration. */
  careful?: boolean
  /** Allow an intentional pull-up on the side of a traffic cabin. */
  boardingEnabled?: boolean
  slamPressed: boolean
  sprint: boolean
  /** Hold to drop from or avoid grabbing vertical surfaces and wires. */
  drop: boolean
}
export type MotionEvent = 'jump' | 'link' | 'launch' | 'dash' | 'land' | 'slam' | 'wire' | 'wireSwitch' | 'climb' | 'mantle' | 'glide' | 'pole'
export interface MotionState {
  pos: Vector3
  vel: Vector3
  /** Horizontal unit vector in world space, initially (0,0,-1). */
  facing: Vector3
  mode: MotionMode
  /** Wall outward normal, or tangent of the wire in direction of travel. */
  support: Vector3
  /** Action phase (0..1), including mantle and dash. */
  progress: number
  wireId: number | null
  readonly wallRunning?: boolean
  /** Turn at the lip and step down to a hanging position. */
  readonly lowering?: boolean
  /** Downward speed in m/s on the unique tick of a fall or slam contact. */
  readonly landingSpeed?: number
  /** Metres descended from the airborne peak, only on the slam contact tick. */
  slamDrop: number
  /** Cleared at the start of each fixed step. */
  events: MotionEvent[]
  step(input: MotionInput, dt: number): void
  teleport(pos: Vector3): void
  knockback(impulse: Vector3): void
}
export interface RayHit {
  distance: number
  point: Vector3
  normal: Vector3
  solidId: number
}
export interface Queries {
  raycast(origin: Vector3, dir: Vector3, maxDistance: number, radius?: number, ignoreId?: number): RayHit | null
  groundAt(x: number, z: number, ceilingY: number, radius?: number): { y: number; solidId: number } | null
  canStand(pos: Vector3, radius: number, height: number): boolean
  /** Swept collision, mutates pos. Returns true if any solid blocked the motion. */
  moveBody(pos: Vector3, delta: Vector3, radius: number, height: number): boolean
}

export type Palette = 'ambar' | 'mare' | 'brasa' | 'nevoa'
export type HeroAction = 'shoot' | 'punch' | 'kick' | 'pulse' | 'land' | 'hit' | 'drain'
/** Read-only visual contact queries. The animation never moves the physical body. */
export interface HeroTerrain {
  supportAt(x:number,z:number,ceiling:number,radius:number):{
    max:Vector3
    kind?:SolidKind
    id:number
    parked?:import('./city/vehicle-profile.ts').ParkedProfile
  }|null
  step(side:number,speed:number,floor?:SolidKind):void
}

export interface HeroPose {
  /** Speed of first contact, supplied only on the rendered landing frame. */
  landingSpeed?: number
  /** Interpolated phase of a running shoulder roll on open ground. */
  roll?: number
  terrain?: HeroTerrain
  /** A quiet moment in the city or a loop in the fitting room. */
  rest?: 'free' | 'inspect'
  /** A discontinuous change of location, such as a map trip. */
  cut?: boolean
  /** Rain intensity on clothing, independent of time of day. */
  storm?: number
  mode: MotionMode | 'down'
  velocity: Vector3
  /** Elapsed seconds since Ascensão started, omitted during ordinary jumps. */
  launch?: number
  /** World velocity of the support, kept separate from the walking cadence. */
  rideVelocity?: Vector3
  /** Visual roof height at a sole offset from the avatar, in world axes. */
  rideFloor?(dx:number,dz:number): number | undefined
  /** Boots skim the surface on contact with the bay. */
  skimming?: boolean
  /** Signed preview of a wire junction, positive for an exit to the right. */
  wireTurn?: number
  /** Along a vertical face, progressing sideways instead of up. */
  wallRunning?: boolean
  /** Climbing support in world space. Borrowed, read-only for this frame. */
  grip?: Pick<import('./motion/collision.ts').Collider,'min'|'max'|'radius'|'kind'|'local'|'relief'> | null
  /** Preview before wall contact. Posing only, no effect on motion. */
  approach?: { min: Vector3; max: Vector3; radius: number; kind?: SolidKind } | null
  /** Unit direction from the body towards the selected wire during a magnetic dash. */
  link?: Vector3
  aim?: Vector3
  action?: HeroAction
  /** Current action phase, otherwise motion phase (mantle/dash). */
  progress: number
  side?: 'left' | 'right'
  charge: number
  /** Blended moon and storm light on the suit, from 0 for day to 1 for night. */
  dusk?: number
  support?: Vector3
}
export type Socket = 'leftHand' | 'rightHand' | 'chest' | 'head' | 'leftFoot' | 'rightFoot'
export interface Hero {
  root: Group
  sockets: Record<Socket, Object3D>
  update(dt: number, pose: HeroPose): void
  setPalette(id: Palette): void
  readonly faceStyle: import('./wardrobe.ts').FaceStyle
  setFaceStyle(id: import('./wardrobe.ts').FaceStyle): void
  readonly headStyle: import('./wardrobe.ts').HeadStyle
  setHeadStyle(id: import('./wardrobe.ts').HeadStyle): void
  setPattern(id: import('./wardrobe.ts').Pattern): void
  dispose(): void
}

export type MachineKind = 'hunter' | 'wasp' | 'warden'
export type MachineAction = 'idle' | 'windup' | 'attack' | 'stun' | 'destroyed'
export interface MachinePose {
  time: number
  speed: number
  action: MachineAction
  progress: number
  health: number
  /** Brief normalized hit flash. */
  hit: number
}
export interface Machine {
  root: Group
  muzzle: Object3D
  update(dt: number, pose: MachinePose): void
  dispose(): void
}
