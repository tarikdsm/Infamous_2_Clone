import { Batch, Tile, TAU, type Point } from './geometry.ts'
import { surface } from './bridge-steel.ts'

export const navy=0x0d2940, ink=0x10212c, lagoon=0x137477, mint=0x47bbaa, shell=0xf8e5bb
export const enamel=0xf6c245, copper=0xb77036, coral=0xdc4528, hullRed=0x9e3025
export const amber=0xffbd64, glow=Tile.Luminaire, green=0x48ceaa, white=0xffffff
type Frame=ReturnType<typeof surface>

// Stencil paths for the municipal name and the fleet code. The small
// radius at each junction covers the joints in the enamelled strokes.
const glyph:Record<string,string[]> = {
  A:['003860','1454'],B:['00084867554404','4453614000'],
  D:['00084867614000'],E:['68080060','0454'],G:['67581807011050616333'],L:['080060'],M:['0008346860'],
  S:['681807051453625100'],T:['0868','3830'],
  R:['00085867655404','3460'],U:['080110506168'],Z:['08680060'],
  '-':['0464'],'1':['163830','1050'],'2':['0718586765540060'],
}
export function letters(g:Batch,f:Frame,label:string,u:number,y:number,h:number,d:number,colour=amber,lit=true) {
  const scale=h/8
  let x=u-(9*label.length-3)*scale/2
  for(const ch of label) {
    let depth=d
    function draw(a:number,b:number,c:number,t:number) {
      const k=.57/Math.hypot(c-a,t-b),dx=(c-a)*k,dy=(t-b)*k
      const point=(s:number,r:number)=>f.p(x+s*scale,y+(r-4)*scale,depth)
      g.quad(point(a-dx+dy,b-dy-dx),point(c+dx+dy,t+dy-dx),
        point(c+dx-dy,t+dy+dx),point(a-dx-dy,b-dy+dx),colour,lit?glow:Tile.Plain)
      depth+=.002
    }
    for(const path of glyph[ch==='É'?'E':ch]??[])for(let i=2;i<path.length;i+=2)
      draw(+path[i-2],+path[i-1],+path[i],+path[i+1])
    if(ch==='É')draw(2.3,9.6,4.7,10.8)
    x+=9*scale
  }
}

/** Pressed quarter-round metal trim, with a recessed coloured centre. */
function ring(g:Batch,f:Frame,u:number,y:number,r:number,d:number,width:number,color:number,steps=16) {
  const p=(a:number,t:number)=>f.p(u+Math.cos(a)*t,y+Math.sin(a)*t,d)
  for(let i=0;i<steps;i++) {
    const a=i*TAU/steps,b=(i+1)*TAU/steps
    g.quad(p(a,r-width),p(a,r),p(b,r),p(b,r-width),color)
  }
}

export function portlight(hull:Batch,detail:Batch,f:Frame,x:number,y:number,r:number) {
  // The bevel, glass and reflection read at distinct ranges. Keep fittings
  // low enough for hands and feet to clear while climbing the moving ship.
  const p=(a:number,t:number,d:number)=>f.p(x+Math.cos(a)*t,y+Math.sin(a)*t,d)
  for(let i=0;i<12;i++){
    const a=i*TAU/12,b=(i+1)*TAU/12
    hull.quad(p(a,r,.012),p(b,r,.012),p(b,r*.905,.05),p(a,r*.905,.05),i<6?enamel:copper)
    hull.quad(p(a,r*.014,.047),p(a,r*.91,.047),p(b,r*.91,.047),p(b,r*.014,.047),navy)
    if(i>=6 && i<=9)
      detail.quad(p(a,r*.592,.054),p(a,r*.704,.054),p(b,r*.704,.054),p(b,r*.592,.054),mint,glow)
  }
  ring(detail,f,x,y,r*.877,.055,r*.142,ink,12)
  f.panel(detail,x,y+r*.294,r*.92,r*.139,.063,amber,glow)
}

export function lifebuoy(hull:Batch,detail:Batch,f:Frame,u:number,y:number,r:number) {
  const p=(a:number,t:number,d:number)=>f.p(u+t*Math.cos(a),y+t*Math.sin(a),d)
  ring(hull,f,u,y,r*1.27,.04,r*.44,ink)
  for(let i=0;i<20;i++){
    const a=i*TAU/20,b=(i+1)*TAU/20
    hull.tube(p(a,r,.082),p(b,r,.082),r*.233,i%5===0?shell:coral,6)
    detail.tube(p(a,r*1.343,.069),p(b,r*1.343,.069),.011,shell,4)
  }
}

export function boarding(hull:Batch,detail:Batch,x:number,y:number,z:number,w:number,angle:number) {
  const s=Math.sin(angle),c=Math.cos(angle)
  const point=(a:number,b:number,h:number):Point=>[x+a*c+b*s,y+h,z+b*c-a*s]
  // Double chevrons point out towards the quay. A paired inlay on each
  // end also identifies the landing when looking down from another roof.
  hull.floor(x,y+.014,z,w,.49,navy,Tile.Stucco,2,1,angle)
  detail.floor(x,y+.018,z,w-.18,.369,white,Tile.Grate,w*1.07,.48,angle)
  for(let i=-2;i<=2;i++)for(const side of [-1,1]) {
    const a=(w-.62)*i/5
    const led=(u:number,v:number)=>point(a+u*side,v,.031)
    const q=[led(0,.147),led(.139,-.028),led(.139,-.119),led(0,.052)] as const
    const color=i%2?amber:green
    if(side<0)hull.quad(q[3],q[2],q[1],q[0],color,glow)
    else hull.quad(...q,color,glow)
  }
  for (const side of [-1,1]) {
    const q=point((w/2-.063)*side,-.526,.016)
    hull.floor(...q,.094,1.682,enamel,Tile.Stucco,1,2,angle)
    detail.floor(...point((w/2-.063)*side,-.427,.024),.035,.783,amber,glow,1,1,angle)
  }
}

/** Eight-point compass composed in brass and blue enamel. */
export function compass(hull:Batch,detail:Batch,x:number,y:number,z:number,r:number) {
  const p=(a:number,t:number,h:number):Point=>[x+Math.sin(a)*r*t,y+h,z+Math.cos(a)*r*t]
  for(let i=0;i<32;i++) {
    const a=i*TAU/32,b=(i+1)*TAU/32
    hull.quad(p(a,.02,.011),p(a,1,.011),p(b,1,.011),p(b,.02,.011),navy)
    detail.quad(p(a,.91,.016),p(a,.966,.016),p(b,.966,.016),p(b,.91,.016),i%4===0?amber:copper,i%4===0?glow:Tile.Plain)
    detail.quad(p(a,.28,.017),p(a,.82,.017),p(b,.82,.017),p(b,.28,.017),i%4<=1?lagoon:mint)
    if(i%4===0)
      hull.quad(p(a,.17,.022),p(a-.239,.357,.022),p(a,i%8?.7:.899,.022),p(a+.239,.357,.022),i%8?shell:enamel)
  }
  detail.floor(x,y+.032,z,r*.511,r*.511,white,Tile.Rosette,1,1,Math.PI/4)
}
