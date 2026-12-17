import { sides, type Rig } from './rig.ts'
import type { Joint, Pt, Sculpt } from './sculpt.ts'
import type { HeadBraid } from './headBraid.ts'

const tau=Math.PI*2
const black=0x19131e, umber=0x35212b, copper=0xc87544
const cloth=0x202737
const power=(v:number,p:number)=>Math.sign(v)*Math.abs(v)**p

// The lowered hood rests on the back above the emblem. Leave room for the
// knot of the orange neck scarf on the left shoulder.
function collar(m:Sculpt,rig:Rig,roll:Joint) {
  // Back panel of the mask, exposed only once the hood is down.
  m.on(rig.head).mat('cloth').loft(0x202432,[[5.2,5.71,3.58,3.07],
    [8.72,7.89,5.68,4.11],[11.14,8.55,5.64,5.1],[12.87,8.25,4.44,5.36]],20,
    undefined,[.39,.92,.8,.27])
  m.mat('hard').strap(0x4b505d,[[-2.2,10.4,10.12],[0,10.53,10.65],[2.2,10.4,10.12]],
    [0,-.12,1],1.57,.46)
  m.mat('lit').tube(0x68d9e8,[[-.78,10.44,10.87],[.78,10.44,10.87]],.104,4)
  m.on(rig.back,roll,(y,_x,z)=>Math.max(0,Math.min(1,(y-38.5)/6.2,(z+1.3)/11))).mat('cloth')
  const rows=[
    [38.3,8,4.1,8.3],[39.3,12.3,6.5,8.5],[40.78,13.7,7.7,8.2],
    [42.46,13.28,7.34,8.1],[44.33,14.41,8.26,7.98],[45.07,14.26,8.1,7.93],
    [45.74,12.99,7.84,7.81],[44.08,11.8,6.26,7.23],[42.84,9.7,4.4,7.4],
  ]
  const at=(i:number,a:number,d=0):Pt=>{
    const [y,xr,zr,z]=rows[i],s=Math.sin(a),c=Math.cos(a)
    const f=.64*Math.sin(5*a+i*.47)+.63*Math.cos(3*a-i*.11)
    const knot=Math.max(0,-s)**3
    return [1.11+(xr+d+f)*s+1.63*knot,y+.61*f+1.94*s*s-1.68*knot,z-(zr+d+f)*c]
  }
  const shade=[.4,.71,.97,.57,.94,1.07,.81,.42,.21]
  m.rings('jacket',26,rows.length,(i,a)=>at(i,a),false,i=>shade[i])
  const seam=Array.from({length:21},(_,i)=>at(5,1.42+i*.17,.15))
  m.tube('fold',seam,.154,5)
  m.stitch('trim',seam,1.16,.077)
}

// Roots sweep gently towards the parting and gather again at the nape.
// Each row runs continuously from inside the hairline to the tie. Leave
// the crown untied and under the lining when the work hood is raised.
export function comb(m:Sculpt,rig:Rig,tied:boolean,covered=false) {
  m.on(rig.head).mat('cloth','hair')
  const roots=[
    // x, hairline, crown x, crown y, radius, sweep
    [-6.91,18.43,-8.17,24.4,1.09,-.17],
    [-5.13,18.81,-6.11,26.14,1.14,.06],
    [-3.64,19.19,-4.27,27.11,1.37,.39],
    [-1.86,19.46,-2.14,27.81,1.26,1.42],
    [.09,19.24,.17,28.07,1.24,1.64],
    [1.8,19.34,2.86,27.72,1.36,1.12],
    [4.13,19.26,5.39,26.81,1.44,.79],
    [6.32,18.53,7.82,24.88,1.23,.44],
  ]
  for(const [i,[x0,y0,crown,top,radius,sweep]] of roots.entries()) {
    const side=Math.sign(crown)
    const path:Pt[]=[],width:number[]=[]
    for(let j=0;j<=7;j++) {
      const t=j/7,a=t*Math.PI*.5
      const x=x0+(crown-x0)*t+sweep*Math.sin(t*Math.PI)
      const y=y0+(top-y0)*Math.sin(a)
      const depth=Math.sqrt(1-(x/9.69)**2)
      const z=-depth*(11.56*Math.cos(a)**.711+1.07*Math.sin(a*2))
      path.push([x,y,z+(j===0?1.09:0)])
      width.push(radius*[.06,.442,.659,.806,.917,.99,1.062,1][j])
    }
    if(covered) {
      const p=path[5]
      path.splice(6,2,[p[0]*.92,p[1]-.77,p[2]+2.68])
      width.splice(6,2,.28)
    } else {
      const tie=tied?2.34+.47*crown:side*(4.17+.63*Math.abs(crown))
      const end=tied?22.71-.16*Math.abs(crown):19.84-.57*Math.abs(crown)
      for(let j=1;j<=6;j++) {
        const t=j/6,turn=t*Math.PI*.5
        const x=crown*(1-t*t)+tie*t*t
        const y=top+(end-top)*(1-Math.cos(turn))
        const d=11.67-.061*x*x+.61*Math.sin(turn*2)
        path.push([x,y,d*Math.sin(turn)])
        width.push(radius*(1-.68*t**5))
      }
    }
    const hue=[0x231520,0x321e25,0x291923,0x362029][i%4]
    m.lock(hue,path,width,(i%2 ? -1.51 : 1.67)+.27*Math.cos(i),9)
    // Shorter rooted wisps fill tiny steps in the hairline without
    // forcing the braids themselves to spread across the forehead.
    for(let k=0;k<2;k++) {
      const x=x0+.164*(k-.5),y=y0+.44*Math.sin(1.61*i)
      const wisp=(l:number,h:number,d:number):Pt=>{
        const xx=x+l
        return [xx,y+h,-11.36*Math.sqrt(1-(xx/9.36)**2)-d]
      }
      m.tube(0x291923,[
        wisp(.43*sweep,1.74,.54),wisp(.13*sweep+.08,.76,.48),
        wisp(-.11,.17,.26),wisp(-.49,-.19,.17),wisp(-.79,-.49-k*.17,.19),
        wisp(-.69,-.863-k*.067,.16)],
        [.11,.139,.097,.074,.053,.004],4)
    }
  }
  for(const s of sides) {
    m.lock(0x291b23,[[8.02*s,18.73,-5.17],[8.9*s,19.11,-4.93],[9.38*s,19.77,-4.25],
      [9.88*s,20.89,-2.84],[10.05*s,21.91,-.35],[9.79*s,22.01,2.51],
      [9.14*s,21.81,4.18],[7.61*s,20.68,6.89],[6.27*s,19.96,8.84]],
      [.19,.56,.79,1.06,1.22,1.24,1.16,1.17,.71],-1.72,8)
    m.lock(0x281b23,[[8.02*s,17.35,-5.89],[8.94*s,17.64,-4.28],[9.62*s,17.88,-2.46],
      [10.03*s,18.17,-.81],[9.99*s,18.42,1.32],[9.64*s,18.71,3.61],
      [8.74*s,18.93,6.11],[5.44*s,19.61,8.61]],[.09,.48,.91,1.14,1.34,1.41,1.36,.51],1.4,8)
    if(tied) {
      m.lock(0x281923,[[8.19*s,15.71,-5.03],[8.68*s,16.94,-4.67],[9.45*s,17.32,-2.78],
        [9.88*s,17.09,.25],[9.86*s,17.13,2.46],[9.41*s,17.44,4.7],
        [8.15*s,17.98,6.92],[6.05*s,19.22,8.81],[3.82*s,20.91,10.12],[2.73,22.11,10.66]],
        [.036,.39,.65,.74,.84,.92,.96,.89,.74,.4],-1.32,6)
    }
    m.tube(black,[[9.12*s,16.93,1.47],[8.54*s,17.21,5.28],[7.31*s,17.96,8.26],
      [4.91*s,18.41,10.16],[1.98*s,19.54,11.46]],[.84,1.23,1.51,1.47,1.32],7)
  }
}

export function trancas(m:Sculpt,rig:Rig,tail:HeadBraid,roll:Joint) {
  collar(m,rig,roll)
  comb(m,rig,true)
  tail.sculpt(m)
}

export function lenco(m:Sculpt,rig:Rig,roll:Joint) {
  collar(m,rig,roll)
  comb(m,rig,false,true)
  m.on(rig.head).mat('cloth','hair')
  // A row of gathered braids runs into a compact off-centre bun. Braids
  // follow a closed spiral over a core, with a small tuck at the centre.
  m.oval(black,[-1.45,23.37,10.63],[7.11,6.34,5.35],16,10)
  for(let i=0;i<6;i++) {
    const path:Pt[]=[]
    for(let k=0;k<=14;k++) {
      const t=k/14,a=4.72*t+tau*i/6
      const r=6.56*Math.sin(2.18*t+.71)
      path.push([-1.46+r*Math.sin(a),23.24+r*.9*Math.cos(a),9.36+t*7.51+.38*Math.sin(a*3)])
    }
    m.tube(i%2 ? umber : 0x271823,path,path.map((_,j)=>1.28-.48*(j/14)**3),6)
  }
  m.oval(0x2f1d26,[-1.31,23.54,16.34],[1.61,1.52,.93],9,5)
  m.mat('cloth')
  const band=[
    [18.65,10.41,12.1],[18.85,10.75,12.69],[19.36,10.98,12.89],[20.38,10.73,12.96],
    [20.92,11.21,13.48],[21.66,11.07,13.18],[22.72,11.33,13.4],[23.44,11.07,12.98],
    [24.24,10.91,12.87],[25.34,10.36,12.01],[25.82,9.74,11.36],[26.1,8.28,10.23],
  ]
  const at=(i:number,a:number,d=0):Pt=>{
    const [y,xr,zr]=band[i],s=Math.sin(a),c=Math.cos(a)
    const r=.19*Math.sin(5*a+i*.57)+.19*Math.sin(7*a-i*.82)+d
      +(1.27+.79*s*s)*Math.max(0,c)**.5
    return [(xr+r)*s,y-2.16+2.66*c+.84*s+.53*Math.sin(3*a+i*.22),-.33-(zr+r)*c]
  }
  const tones=[.26,.68,.98,.63,.99,.68,1,.76,1.07,.88,1.03,.46]
  m.rings('jacket',28,band.length,(i,a)=>at(i,a),false,i=>tones[i])
  for(const row of [2,8]) {
    const border=Array.from({length:29},(_,i)=>at(row,tau*i/28,.13))
    m.tube('fold',border,.157,4)
    m.stitch('trim',border.map(([x,y,z])=>[x,y+.294,z]),1.14,.082)
  }
  m.oval('jacket',[10.26,19.63,.65],[2.47,2.87,2.99],12,7)
  m.strap('fold',[[10.61,17.2,1.39],[12.2,18.74,.96],[12.38,20.11,.31],[11.06,21.86,-.21]],
    [1,0,0],1.34,.42)
  m.mat('hard').strap(copper,[[11.96,18.48,.34],[12.71,19.57,-.1],[12.43,20.65,-.49]],
    [1,0,0],1.72,.44)
  m.mat('lit').tube(0x58f3ff,[[12.84,19.15,.14],[12.96,19.93,-.23]],.144,5)
  m.mat('cloth')
  for(const s of sides) {
    m.strap(s===1 ? 'jacket' : 'fold',[[10.81,19.35,1.87],[11.14,18.61,4],[10.94+s,17.32+s,6.87],
      [9.83+1.53*s,15.85+1.68*s,9.87],[9.31+1.34*s,14+1.28*s,11.12+.49*s],
      [8.67+1.1*s,12.56+1.21*s,12.83+.6*s]], [1,0,0],2.94,.46)
  }
}

export function visor(m:Sculpt,rig:Rig,roll:Joint) {
  collar(m,rig,roll)
  comb(m,rig,false)
  m.on(rig.head).mat('cloth')
  // A broad adjustable webbing strap and a clasp are visible from the
  // gameplay camera. Two tucked braids frame the clasp at the nape.
  const band=Array.from({length:21},(_,i):Pt=>{
    const a=(i/20-.5)*4.52
    return [10.41*Math.sin(a),15.84+.51*Math.cos(a),.31+11*Math.cos(a)]
  })
  m.tube(cloth,band,1.49,8)
  m.tube('trim',band.map(([x,y,z])=>[x*1.105,y+.87,z*1.12]),.132,5)
  m.mat('hard').strap(0x354455,[[-3.1,16.31,12.02],[0,16.52,12.76],[3.1,16.31,12.02]],[0,0,1],3.34,.84)
  m.mat('lit').tube(0x4cfcff,[[-1.49,16.31,13.05],[0,16.48,13.23],[1.49,16.31,13.05]],.152,6)
  for(const s of sides) {
    m.on(rig.head,rig.hood,y=>Math.min(.66,Math.max(0,(17-y)/18))).mat('cloth','hair')
    for(let k=0;k<2;k++) {
      const path=Array.from({length:14},(_,j):Pt=>[
        (5.01+.92*Math.cos(k*Math.PI+j*1.55)+j*.154)*s,
        17.84-j*.93,10.28+.69*Math.sin(k*Math.PI+j*1.55)+j*.076])
      m.tube(k ? umber : 0x271923,path,path.map((_,i)=>1.16-.031*i),6)
    }
    m.mat('hard').tube(copper,[[6.55*s,7.44,11.2],[6.87*s,6.25,11.28]],1.61,9)
    m.on(rig.head).mat('cloth')
    const lens=(a:number,r=1,d=0):Pt=>{
      const u=power(Math.cos(a),.63),v=power(Math.sin(a),.68)
      const x=5.22+r*(4.62*u+.31*v)
      const y=15.16+r*(2.36*v+.34*u+.24*u*v)
      return [x*s,y,-14.42+.052*x*x+.044*(y-15)**2+d]
    }
    m.mat('hard','glass').rings(0x12617b,20,5,(i,a)=>lens(a,i*.25),s===1,
      (i,a)=>.49+(i/4)*(1.37*Math.max(0,Math.sin(a))+.14*Math.sin(3*a)))
    const rim=Array.from({length:21},(_,i)=>lens(i*tau/20))
    m.mat('cloth').tube(black,rim,.427,6)
    m.tube(copper,rim.map(([x,y,z])=>[x,y,z-.23]),.24,5)
    m.mat('hard').strap(0x354658,[[9.46*s,15.89,-9.81],[10.88*s,15.82,-7.67],
      [11.26*s,15.31,-3.01],[11.21*s,15.53,.18]],[s,0,0],2.28,.77)
    m.mat('lit').tube(0x2aeffb,[[10.47*s,15.84,-9],[11.34*s,15.73,-7.23],
      [11.61*s,15.5,-4.43]],[.11,.196,.128],5)
    // Thin painted reflection across the curved top edge. Keep the centre
    // dark so that the high-voltage accents stand out, even at night.
    m.mat('hard').tube(0x48adba,Array.from({length:7},(_,i)=>lens(.49+i*.344,.826,-.072)),
      [.018,.101,.126,.159,.108,.086,.01],4)
  }
  m.mat('hard').strap(0x434550,[[-1.12,15.74,-14.41],[0,15.58,-14.83],[1.12,15.74,-14.41]],
    [0,0,-1],1.04,.69)
}
