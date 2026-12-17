/** The renderer and the collision grid use these same measurements. Keep
 * this module independent of the renderer and world construction. */
export type ParkedModel = 'car' | 'bus' | 'van'

/** +Z or +X facing, with right-hand parking relative to each road centreline. */
export function laneSign(x: number,z: number,w: number,d: number) {
  const offset = d>w ? x : z
  return (d>w ? -1 : 1)*Math.sign(offset-40*Math.round(offset/40))
}

export function cabinProfile(type: ParkedModel,id: number,end: number,h: number) {
  const bus=type==='bus', van=type==='van', model=id%3
  const waist=bus?1.142:van?.982:.859
  const top=h-(bus?.195:van?.141:.089)
  const belt=waist+(bus?.075:.063)
  const nose=end-(bus?.144:van?.516:[.727,.609,.781][model])
  const tail=end-(bus?.122:van?.125:[.391,.146,.259][model])
  const front=nose-(bus?.119:van?.49:[.564,.421,.549][model])
  const rear=tail-(bus?.054:van?.034:[.451,.182,.328][model])
  return {waist,top,belt,nose,tail,front,rear}
}

/** Shared by all the physical tiers of one parked car. Distances run
 * towards the nose, across either world axis. */
export interface ParkedProfile extends ReturnType<typeof cabinProfile> {
  axis:'x'|'z'
  center:number
  across:number
  facing:number
  roof:number
  van:boolean
}

/** Height of the envelope over the curved pane, painted rail and crown.
 * Bridge the abrupt edge of the rubber seal with a short smooth incline. */
export function parkedHeight(p:ParkedProfile,v:number,u:number) {
  if(v<0 && p.van)return p.roof
  const low=v>0?p.nose:p.tail,high=v>0?p.front:p.rear
  const at=Math.abs(v)
  if(at<high-.095)return p.roof
  if(at<high)return p.top+(p.roof-p.top)*Math.min(1,(high-at)*14.3)
  const bow=Math.max(0,.088-.147*u*u)
  const rise=(low-at+bow)/(low-high)
  if(rise<=0)return p.belt+.012
  const glass=Math.min(.918,rise)
  const frame=(low-at)/(low-high)
  return p.belt+Math.max(.012,(p.top-p.belt)*Math.max(glass,frame))
}
