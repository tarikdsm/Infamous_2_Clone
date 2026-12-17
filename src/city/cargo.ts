import { CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { Batch, Tile, type Point } from './geometry.ts'
import { randomStream } from './layout.ts'

// Keep the port's lettering independent of the façade atlas. All six cargo
// lines, the stencils and three weathered hulls fit in one 2048 × 1024 sheet.
type Cell = [x:number,y:number,w:number,h:number]
const width=2048, height=1024, inset=5
const side=(i:number):Cell=>[i%4*384,Math.floor(i/4)*176,384,176]
const door=(i:number):Cell=>[1536+i%2*256,Math.floor(i/2)*240,256,240]
const plate=(i:number):Cell=>[384*i,352,384,160]
const grain=(i:number):Cell=>[512*i,512,512,192]
const sign=(i:number):Cell=>[384*i,704,384,152]
const digit=(i:number):Cell=>[1536+i*48,725,48,72]
const code=(i:number):Cell=>[i*192,856,192,168]
const prow:Cell=[1728,856,320,168]
const hulls=['VENTO NORTE','ESTRELA DO SUL','ALVORADA']
const lines=['ARCO','ESTIVA','FAROL','MARÉ','COSTA','BRISA']
const paint=[0x1a929d,0xd75731,0xf4bd4e,0x3773a0,0xe9e3cb,0x4caaa0]
const chalk='#fff3d3', ink='#153347', yellow='#ffbd39'
const colors=paint.map(rgb=>'#'+rgb.toString(16))

function artwork() {
  const bitmap=document.createElement('canvas')
  bitmap.width=width
  bitmap.height=height
  const c=bitmap.getContext('2d',{alpha:false})!
  const rng=randomStream(8081)
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const round=(color:string,x:number,y:number,r:number)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  const text=(s:string,x:number,y:number,h:number,max:number,color=chalk,font='Arial')=>{
    c.textAlign='center'
    c.font='900 '+h+'px '+font
    c.fillStyle=color
    c.fillText(s,x,y,max)
  }
  const line=(color:string,w:number,...xy:number[])=>{
    c.beginPath()
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.strokeStyle=color
    c.lineWidth=w
    c.stroke()
  }
  const panel=([x,y,w,h]:Cell,base:string,draw:()=>void)=>{
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    rect(base,0,0,w,h)
    draw()
    c.restore()
  }
  const age=(w:number,h:number,drips:number)=>{
    for(let i=0;i<drips;i++){
      const x=rng()*w,y=rng()<.7?11:h-16
      rect('#58271577',x,y,2+rng()*9,1+rng()*4)
      rect('#872e1266',x+2,y,1+rng()*2,5+rng()**3*65)
      rect('#ee8b392f',x+1,y,1+rng()*4,5+rng()**2*84)
    }
    for(let i=0;i<620;i++)rect(i%2?'#46271730':'#fff3d922',rng()*w,rng()*h,1+rng()*2,rng()*4)
  }
  for(const [i,name] of lines.entries()){
    const base=colors[i],fg=i===2 || i===4?ink:chalk
    panel(side(i),base,()=>{
      // Marks are painted across the pressed steel, never on a flat decal
      // floating in front of the ribs.
      const x=80, y=86
      if(i===0 || i===3) {
        round(yellow,x,y-6,29)
        for(let j=0;j<3;j++){
          const v=y+4+j*10
          line(base,11,40,v,64,v-6,93,v+1,118,v-6)
          line(chalk,5,40,v+1,64,v-5,93,v+2,118,v-5)
        }
      } else if(i===1 || i===4) {
        for(let j=0;j<3;j++)line(fg,13,46,111-j*19,86+j*10,111-j*19,98+j*10,99-j*19)
      } else {
        line(fg,6,44,112,85,43,111,112,49,112)
        line(fg,13,79,65,79,109)
      }
      text(name,225,103,59,181,fg)
      rect(fg,137,113,180,3)
      for(let j=0;j<20;j++){
        const k=13+j*18
        rect('#10222f44',k,14,6,148)
        rect('#10222f65',k,14,2,148)
        rect('#ffffec4a',k+6,14,2,148)
      }
      for(const y of [11,162]){
        rect('#0a193455',9,y,367,3)
        for(let j=13;j<380;j+=27)round('#ffedc686',j,y,1.4)
      }
      rect('#ffffff32',12,17,2,140)
      rect('#15222866',369,16,4,144)
      rect(yellow,321,120,34,26)
      text('30 t',338,137,13,29,ink)
      age(384,176,22)
    })
    panel(door(i),base,()=>{
      for(const x of [10,131]){
        rect('#05172281',x,12,115,218)
        rect(base,x+3,15,109,210)
        for(let y=22;y<214;y+=36) {
          rect('#0e252d4c',x+8,y,99,29)
          rect('#fffed641',x+8,y+28,99,2)
        }
        for(const y of [20,115,206]){
          const hinge=x===10?7:224
          rect('#262f35',hinge,y,24,12)
          rect('#d3c7ab',hinge,y,24,7)
        }
      }
      text(name,68,57,20,70,fg)
      for(let k=0;k<4;k++)text(['BRUTO 30 480 kg','TARA    2 180 kg','LÍQ.   28 300 kg','VOL.   33,2 m³'][k],190,85+10*k,9,66,fg,'monospace')
      rect(ink,164,180,51,30)
      text(['AR-U','ES-U','FR-U','MR-U','CS-U','BR-U'][i],190,201,16,46)
      line(yellow,14,45,170,67,148,89,170,67,192,40,165)
      text('!',67,179,26,20,ink)
      for(const x of [33,104,151,222]){
        rect('#12273888',x-3,12,8,214)
        rect('#adaeaa',x-3,14,5,210)
        rect(chalk,x-2,14,1.5,206)
        for(const y of [37,97,154,206])rect('#414648',x-6,y,11,7)
      }
      age(256,240,16)
    })
  }
  // Overlapping steel plates with riveted seams. The upper lip catches
  // light and the oxide streaks stay close to the fasteners.
  panel(side(6),'#e1d6bf',()=>{
    for(let j=0;j<2800;j++){
      rect(j%2?'#fff9e522':'#705d4314',rng()*384,rng()*176,.6+rng()*2,1+rng()**3*12)
    }
    for(const x of [59,184,309]){
      rect('#846c5333',x,0,1,176)
      rect('#745c4328',x+1,0,2,176)
      rect('#fffce379',x+3,0,1,176)
      for(let y=13;y<173;y+=15){
        round('#6b5b4b80',x-4,y+1,1.87)
        round('#fff9d6ce',x-4,y,1.28)
      }
    }
    rect('#785d4752',0,5,384,3)
    rect('#fff7d8a2',0,8,384,1)
    for(let x=12;x<384;x+=15){
      round('#644f3b85',x,13,1.66)
      round('#fcf6e1',x,12,1.28)
      if(rng()<.33)rect('#b46b352e',x-1,12,1+rng()*2,rng()**2*31)
    }
  })
  panel(side(7),'#ffffff',()=>{
    for(let j=0;j<20;j++){
      const k=13+j*18
      rect('#20303958',k,14,7,148)
      rect('#0d222e46',k,14,2,148)
    }
    for(const y of [12,161])rect('#1f384958',9,y,367,3)
    for(let j=0;j<4;j++)rect('#172331a0',28,26+j*6,49-j*5,3)
    age(384,176,28)
  })
  for(let i=0;i<10;i++)panel(digit(i),ink,()=>text(String(i),24,55,52,34,chalk,'monospace'))
  for(let i=0;i<4;i++)panel(plate(i),'#355565',()=>{
    for(let y=8;y<160;y+=73){
      rect('#13243750',0,y,384,2)
      rect('#ffffff20',0,y+2,384,1)
      for(let x=5;x<384;x+=14)round('#151b2b90',x,y+5,1.3)
    }
    for(let j=0;j<125;j++)rect('#18282915',rng()*384,rng()*157,5+rng()*32,1+rng()*27)
    if(i<3) {
      text(hulls[i],192,70,38,330)
      text('P O R T O   Â M B A R',192,103,15,265,yellow)
      for(const x of [42,288])rect(yellow,x,93,54,3)
    } else {
      for(let k=0;k<2;k++) {
        const x=k*190+43
        rect('#1b3949',x,0,3,160)
        rect('#96ada85e',x+3,0,2,160)
        for(let j=0;j<14;j++)round('#ffffff31',x-4,j*12,1.2)
      }
    }
    age(384,160,14)
  })
  for(let i=0;i<3;i++){
    panel(grain(i),['#177578','#c55a34','#275678'][i],()=>{
      for(const y of [11,177])rect(yellow,0,y,512,4)
      for(let j=0;j<4;j++) {
        const x=52+j*12,y=86-j*7
        line(yellow,10,x,y,x+27,y+25,x+27,y+55)
        line(yellow,10,x+55,y,x+27,y+25)
      }
      text('GRÃOS',312,110,81,272)
      text('P O R T O   Â M B A R',311,147,23,245,yellow)
      for(let x=14;x<508;x+=80){
        rect('#091d283d',x,7,2,179)
        for(let y=16;y<180;y+=18)round('#ded8c687',x-4,y,1.6)
      }
      age(512,192,12)
    })
    panel(sign(i),ink,()=>{
      for(const y of [9,138])rect(yellow,0,y,384,4)
      text('TERMINAL',192,47,29,230,yellow)
      text(['NORTE','LESTE','OESTE'][i],192,117,78,320)
      age(384,152,6)
    })
  }
  panel(sign(3),'#527384',()=>{
    for(const x of [9,199]){
      rect('#293846',x,11,175,130)
      rect('#7c99a2',x+3,14,169,123)
      for(const u of [x+9,x+162])for(const v of [20,127])round('#272f3b',u,v,4)
      for(let j=0;j<8;j++){
        rect('#273845',x+29,36+j*10,116,6)
        rect('#c7d5cd',x+29,36+j*10,116,1)
      }
    }
    age(384,152,12)
  })
  for(let i=0;i<9;i++)panel(code(i),i<6?'#264a55':'#a84525',()=>{
    c.scale(192/224,1)
    rect(yellow,5,9,214,6)
    rect(yellow,5,151,214,6)
    text(i<6?'SILO':'CAIS',112,55,32,168)
    text(i<6?'0'+(i+1):['N1','L2','O3'][i-6],112,135,88,165,yellow)
    age(224,168,4)
  })
  panel(prow,'#355565',()=>{
    for(const x of [32,108,210,279]){
      rect('#1026316b',x,0,2,168)
      rect('#adc6c554',x+2,0,1,168)
      for(let y=14;y<165;y+=16)round('#091f335e',x-4,y,1.5)
    }
    // A narrow foreshortened anchor, stretched back to proportion on the bow.
    c.save()
    c.scale(.5,1)
    for(const s of [-1,1]){
      line(yellow,4,320+s*66,80,320+s*154,80)
      line(chalk,3,320+s*72,91,320+s*134,91)
      line(chalk,7,320,126,320+s*21,118,320+s*39,97)
      line(chalk,6,320+s*22,100,320+s*40,95,320+s*43,112)
    }
    line(chalk,7,320,62,320,126)
    line(chalk,7,292,74,348,74)
    round(chalk,320,50,15)
    round('#355565',320,50,8)
    c.restore()
    age(320,168,12)
  })
  const texture=new CanvasTexture(bitmap)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  texture.name='Porto Âmbar · navegação e carga'
  return texture
}

export function cargoMaterial(city:MeshStandardMaterial) {
  const map=typeof document==='undefined'?null:artwork()
  const material=new MeshStandardMaterial({map,vertexColors:true,roughness:.64})
  material.name='Porto Âmbar · pintura naval'
  city.addEventListener('dispose',()=>{
    map?.dispose()
    material.dispose()
  })
  return material
}

// Split the taper into ruled strips. A single quad would shear painted
// details sharply at its triangle diagonal when viewed from sea level.
export function prowStrips(x:number,z:number,s:number,lo:number,hi:number,
  draw:(a:Point,b:Point,c:Point,d:Point,u0:number,u1:number)=>void,offset=0){
  const point=(u:number,y:number):Point=>{
    const t=s>0?u:1-u
    return [x+26.5+(5.5+3*(y+3)/4.61)*t+offset,y,z+s*(6*(1-t)+offset)]
  }
  for(let j=0;j<10;j++){
    const u=j*.1,v=(j+1)*.1
    draw(point(u,lo),point(v,lo),point(v,hi),point(u,hi),u,v)
  }
}

/** One opaque, shadow-receiving overlay per terminal or vessel. The physical
 * hulls in the main batch already cast the appropriate silhouettes. */
export class Cargo {
  private batch=new Batch()
  private uv:number[]=[]
  private curves:{start:number,end:number,x:number,z:number}[]=[]

  private face(cell:Cell,a:Point,b:Point,c:Point,d:Point,base=.82,u0=0,u1=1,color=0xffffff){
    const [x,y,w,h]=cell
    this.batch.quad(a,b,c,d,color,Tile.Plain,1,1,base)
    const left=(x+inset+u0*(w-2*inset))/width,right=(x+inset+u1*(w-2*inset))/width
    const bottom=1-(y+h-inset)/height,top=1-(y+inset)/height
    this.uv.push(left,bottom,right,bottom,right,top,left,top)
  }

  private wall(cell:Cell,x:number,y:number,z:number,w:number,h:number,nx:number,nz:number,color=0xffffff) {
    const dx=nz*w*.5,dz=-nx*w*.5
    this.face(cell,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],.82,0,1,color)
  }

  private serial(id:number,x:number,y:number,z:number,nx:number,nz:number){
    const serial=String(1000+(id*173+613)%9000)
    for(let j=0;j<4;j++){
      const t=(j-1.5)*.15
      this.wall(digit(+serial[j]),x+nz*t,y,z-nx*t,.151,.227,nx,nz)
    }
  }

  container(x:number,y:number,z:number,w:number,h:number,d:number,id:number,front:boolean,back:boolean){
    const brand=(id*5+Math.floor(id/7))%6
    for(const s of [-1,1]){
      if(s>0?front:back){
        const plain=id%11===2 || id>500 && id%5===1
        this.wall(side(plain?7:brand),x,y,z+s*d*.5,w,h,0,s,plain?paint[brand]:0xffffff)
        this.serial(id,x+s*w*.345,y+h*.783,z+s*(d*.5+.009),0,s)
      }
      this.wall(door(brand),x+s*w*.5,y,z,d,h,s,0)
      this.serial(id,x+s*(w*.5+.012),y+h*.741,z-s*d*.24,s,0)
    }
    return paint[brand]
  }

  silo(x:number,z:number,height:number,sector:number,id:number) {
    const start=this.uv.length/2,band=height*.6
    const wrap=(lo:number,hi:number,cell:Cell,span:number,radius:number)=>{
      const step=Math.PI/24
      const point=(a:number,h:number):Point=>[x+radius*Math.cos(a),h,z-radius*Math.sin(a)]
      for(let j=0;j<48;j++){
        const angle=j*step
        this.face(cell,point(angle,lo),point(angle+step,lo),point(angle+step,hi),
          point(angle,hi),1,(j%span)/span,(1+j%span)/span)
      }
    }
    for(const [lo,hi] of [[.987,band],[band+3.28,height-.24]]){
      const n=Math.max(1,Math.round((hi-lo)/2.59))
      for(let j=0;j<n;j++)wrap(lo+(hi-lo)*j/n,lo+(hi-lo)*(j+1)/n,side(6),8,5.328)
    }
    wrap(band,band+3.28,grain(sector),16,5.338)
    this.curves.push({start,end:this.uv.length/2,x,z})
    for(const s of [-1,1])this.wall(code(id),x+s*5.361,1.63,z,1.62,1.23,s,0)
  }

  vents(x:number,z:number,s:number){
    for(let i=-2;i<=2;i++)this.wall(sign(3),x,1.93,z+i*2.9,2.86,.74,s,0)
  }

  terminal(sector:number,x:number,y:number,z:number,nx:number,nz:number,h=1.69){
    this.wall(sign(sector),x,y,z,h*2.7,h,nx,nz)
  }

  apron(sector:number,x:number,y:number,z:number,s:number){
    this.face(code(6+sector),[x-1.48*s,y,z+1.08*s],[x+1.48*s,y,z+1.08*s],
      [x+1.48*s,y,z-1.08*s],[x-1.48*s,y,z-1.08*s])
  }

  hull(x:number,z:number,s:number,id:number){
    for(let j=0;j<7;j++)this.wall(plate(j===6?id:3),x-32.5+(j+.5)*59/7,-1.55,z+s*6.012,59/7,2.71,0,s)
    if(s>0)this.wall(plate(id),x-32.513,-1.55,z,11.97,2.71,-1,0)
    prowStrips(x,z,s,-1.46,1.11,(a,b,c,d,u,v)=>this.face(prow,a,b,c,d,.82,u,v),.011)
  }

  mount(root:Mesh,material:MeshStandardMaterial){
    const geometry=this.batch.finish()!
    geometry.getAttribute('uv').array.set(this.uv)
    const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal')
    for(const {start,end,x,z} of this.curves)for(let i=start;i<end;i++){
      const dx=position.getX(i)-x,dz=position.getZ(i)-z,r=Math.hypot(dx,dz)
      normal.setXYZ(i,dx/r,0,dz/r)
    }
    const mesh=new Mesh(geometry,material)
    mesh.receiveShadow=true
    mesh.name='Estampas · '+root.name
    root.add(mesh)
    root.geometry.addEventListener('dispose',()=>geometry.dispose())
  }
}
