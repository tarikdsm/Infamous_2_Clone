import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// The twill and the brushed metal use the same metre scale in the bind pose.
// Coarse abrasion survives the mip chain while individual threads fade at game distance.
const size = 256

export function surfaceMap(metal:boolean) {
  let seed=metal ? 3911 : 7819
  const random=()=>((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296)
  const field=new Float32Array(size*size)
  const octave=(step:number,gain:number)=>{
    const n=size/step,mask=n-1
    const grid=new Float32Array(n*n)
    for(let i=0;i<grid.length;i++) grid[i]=random()-.5
    for(let y=0;y<size;y++) {
      const row=Math.floor(y/step),a=row*n,b=((1+row)&mask)*n
      let v=(y%step)/step
      v=v*v*(3-2*v)
      for(let x=0;x<size;x++) {
        const i=Math.floor(x/step),j=(i+1)&mask
        let u=(x%step)/step
        u=u*u*(3-2*u)
        field[y*size+x]+=gain*((grid[a+i]*(1-u)+grid[a+j]*u)*(1-v)+(grid[b+i]*(1-u)+grid[b+j]*u)*v)
      }
    }
  }
  octave(32,32)
  octave(16,31)
  octave(8,34)
  octave(4,26)
  octave(2,21)
  const paint=new Uint8Array(size*size*4)
  function write(i:number,value:number) {
    const v=Math.min(255,Math.max(30,value))
    paint[i]=paint[i+1]=paint[i+2]=v
    paint[i+3]=255
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const k=y*size+x
    const thread=metal
      ? 6*Math.sin(Math.PI*y*.5)
      : (((x+y)&3)<2 ? 13 : -12)+(x%16===0 || y%16===0 ? -16 : 0)
    const grain=(random()-.5)*(metal ? 18 : 33)
    const wear=field[k]
    write(k*4,223+grain+thread+wear*.92-(wear < -25 ? (metal ? 21 : 26) : 0))
  }
  const n=metal ? 266 : 139
  for(let i=0;i<n;i++){
    const x=random()*size, y=random()*size, angle=(random()-.5)*(metal ? .83 : 5.9)
    const count=1+Math.floor((metal ? 17 : 8)*random()**2)
    const tone=random()<.38 ? 1.32 : .45+random()*.4
    for(let j=0;j<count;j++){
      const col=Math.round(x+Math.cos(angle)*j)&255
      const row=Math.round(y+Math.sin(angle)*j)&255
      const index=(row*size+col)*4
      write(index,paint[index]*tone)
    }
  }
  const tex=new DataTexture(paint,size,size)
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.magFilter=LinearFilter
  tex.minFilter=LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.anisotropy=4
  tex.needsUpdate=true
  return tex
}
