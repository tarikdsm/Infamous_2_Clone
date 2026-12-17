import { Tile, type Layers } from './geometry.ts'
import type { Site, Style } from './layout.ts'

const steel=0x506069, white=0xffffff, oxide=0xa94b2d
const bronze=0xca8a45, paint=0xe6a644, teal=0x206772, dark=0x283341

/** Flush maintenance panels, conduit clamps and drain grilles share the
 * building's detail batch. They never change roof height in the simulation. */
export function terraceDetails({nearby,detail}: Layers,lot: Site<Style>) {
  const {x,z,w,d,h,type,solid:{id,min,max}}=lot
  const top=max.y
  if(type==='beacon' || type==='clock') return
  if(type==='print') {
    // Metal launch strip and edge lights frame the continuous initial path.
    const py=top+.025
    nearby.floor(-8,py,52.64,1.73,8.23,dark)
    nearby.floor(-8,top+.028,52.64,1.25,8.17,0xc0bbb1,Tile.FlightDeck,1,7)
    for (const side of [-1,1]){
      const u=-8+side*.792
      detail.floor(u,top+.031,52.64,.043,8.02,0x94867a)
      for(let j=0;j<7;j++){
        const v=49.16+j*1.155
        detail.floor(u,top+.034,v,.106,.38,steel)
        detail.floor(u,top+.037,v,.065,.31,0x69ced4,Tile.Luminaire)
        for(const dir of [-1,1]) detail.floor(u,top+.038,v+.265*dir,.057,.057,0xbcb6a3)
      }
      const edge=-8+side*.521
      detail.floor(edge,top+.033,49.46,.064,1.8,0x378384)
    }
    // A second inspection hatch sits beside the launch strip, clear of the
    // player's approach and the transformer service area.
    nearby.floor(-10.84,top+.031,51.76,1.93,2.44,steel)
    detail.floor(-10.84,top+.034,51.76,1.84,2.36,0xb5aba1,Tile.FlightDeck,1,2)
    detail.floor(-10.84,top+.036,51.76,1.56,1.87,teal,Tile.DarkRoof)
    detail.floor(-10.84,top+.041,51.76,1.28,1.29,white,Tile.Service)
    for(const sign of [-1,1]){
      detail.box(-10.05,top+.064,51.76+sign*.78,.15,.067,.25,bronze)
      detail.floor(-11.66,top+.047,51.76+sign*.7,.131,.36,white,Tile.Warning)
    }
    for(let i=0;i<3;i++){
      const u=-10.44+i*.096
      detail.tube([u,top+.051,53.01],[u,top+.051,56.1+i*.096],.041,i===1?oxide:steel,5)
      detail.tube([u,top+.051,56.1+i*.096],[-10.88,top+.051,56.1+i*.096],.041,i===1?oxide:steel,5)
    }
    detail.box(-10.34,top+.092,55.04,.39,.049,.106,bronze)
    detail.box(-10.34,top+.092,53.62,.39,.049,.106,bronze)
    detail.floor(-10.97,top+.044,56.18,.46,.54,dark,Tile.Grid)
    detail.floor(-11.2,top+.038,50.13,1.57,.91,white,Tile.Oil,1,1,-.11)
    detail.floor(-9.31,top+.029,54.94,.73,1.46,white,Tile.Oil,1,1,.16)
    // The same brass service lines continue along the southern plant area.
    for(const s of [-1,1]) {
      const z0=62.72+s*.17
      nearby.tube([-20.5,top+.07,z0],[-16,top+.07,z0],.064,s===1?steel:bronze,6)
      nearby.tube([-16,top+.07,z0],[-16,top+.07,65.9],.064,s===1?steel:bronze,6)
    }
    for(let i=0;i<3;i++) detail.box(-20+i*1.52,top+.127,62.72,.09,.07,.66,steel)
    detail.floor(-18.2,top+.044,52.1,3.11,1.94,0xf3ae81,Tile.Leaves)
    detail.floor(-24.2,top+.036,55.74,4.23,.69,white,Tile.Warning,9)
    return
  }
  if(type==='market') {
    if(min.y>0){
      const rw=w*.49
      for(const sign of [-1,1]){
        const u=x+sign*(w*.5-1.36)
        nearby.floor(u,top+.036,z,1.149,d-1.76,white,Tile.Shingle,1,8,sign===1?Math.PI:0)
        detail.floor(x,top+.036,z+sign*6.38,rw,2.27,0x5c6e70,Tile.FlightDeck,4,1)
        for(let i=0;i<3;i++) {
          const a=x+(i-1)*1.66
          detail.floor(a,top+.047,z+sign*6.38,1.36,1.85,0x87a4ab,Tile.Grid)
        }
      }
      nearby.floor(x,top+.037,z,6.22,6.22,white,Tile.Compass)
    } else {
      for(const sign of [-1,1]){
        const u=x+sign*(w*.5-2.34)
        nearby.floor(u,top+.03,z,2.36,6.8,white,Tile.Ceramic,1,3)
        nearby.floor(u,top+.035,z,2.09,5.92,teal,Tile.Terrace,1,3)
        nearby.floor(u,top+.041,z,5.61,1.78,white,Tile.Market,1,1,sign*Math.PI/2)
        for(let j=0;j<5;j++){
          const a=u+sign*1.45
          detail.floor(a,top+.027,z+(j-2)*3.29,.116,1.64,paint)
        }
      }
    }
    return
  }
  if(h<5 || d<9 || w<9)return
  const work=type==='mill'
  const inset=w*.5-1.16
  if(work || id%3===0) {
    const right=x+inset
    detail.floor(right,top+.033,z,.75,d-1.96,steel,Tile.FlightDeck,1,Math.round(d/1.3))
    detail.floor(right-.47,top+.032,z,.095,d-1.96,paint)
    detail.floor(right+.47,top+.032,z,.095,d-1.96,paint)
    const v=z-d*.5+1.34
    for(let j=0;j<3;j++){
      const u=x-w*.33+j*.166
      const a=v+j*.158
      detail.tube([u,top+.058,a],[u,top+.058,v+1.31],.058,j===1?oxide:steel,5)
      detail.tube([u,top+.058,a],[x+inset-.57,top+.058,a],.058,j===1?oxide:steel,5)
    }
    detail.floor(x+w*.16,top+.036,v+.8,1.94,1.19,white,Tile.Oil)
    if(work){
      nearby.floor(x,top+.035,z,6.7,2.3,0x846659,Tile.FlightDeck,4,2)
      nearby.floor(x,top+.039,z,6.12,1.73,white,Tile.Pier)
      for(const sign of [-1,1]) nearby.floor(x+sign*3.65,top+.035,z,.38,2.3,white,Tile.Warning,1,4)
    }
  }
  if(type==='flat' || type==='shop'){
    for(const s of [-1,1]){
      const u=x+s*(w*.5-1.1),v=z+d*.13
      detail.floor(u,top+.037,v,.71,.81,steel,Tile.Grid)
      detail.floor(u,top+.028,v+.5,1.63,1.32,0xd5ab68,Tile.Leaves,1,1,s*id)
    }
  }
}
