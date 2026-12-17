import type { Model } from './drivers.ts'
import { carbon, daytime, headlamp, paint, Shell, signal, silver, tail, trim, type Point3 } from './shapes.ts'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const arc=(u:number)=>.04*u*u+.196*Math.pow(clamp((Math.abs(u)-.68)/.32),2)
const sections=[0,.22,.43,.645,.732,.809,.879,.934,.974,.993,1]

/** Continuous pressed side panels with open wheel wells. These share the same
 * shoulder and sill stations as the bumpers to avoid holes at the corners. */
export function chassis(s:Shell,m:Model,kind:number) {
  const w=m.width/2,l=m.length/2,b=m.bonnet,r=m.wheel
  const van=kind===2, pickup=kind===3,taxi=kind===1
  const edge=l-arc(1),base=.201,R=r+.058
  const mid=m.axle-R-.02
  const rows=[0,.065,.151,.217,.615,.757,.825,.926,1]
  const xs=[-.051,-.028,-.018,-.024,-.006,.002,.001,-.014,-.054]
  const inset=[.05,.016,.002,.002,.007,.013,.016,.024,.067]
  const belt=(z:number)=>b+.056-.043*clamp((Math.abs(z)-m.axle+.33)/(edge-m.axle+.33))
  const pillar=van ? -.37 : pickup ? .356 : .219
  const points:[number,number][]=[[-edge,base]]
  const segments=16
  for(const axle of [-m.axle,m.axle]) {
    for(const gap of [.177,.084,.019]) if(axle-R-gap>-edge) points.push([axle-R-gap,base])
    for(let i=0;i<=segments;i++){
      const a=Math.PI*i/segments
      points.push([axle-R*Math.cos(a),r+R*Math.sin(a)])
    }
    for(const gap of [.019,.084,.177]) if(axle+R+gap<edge) points.push([axle+R+gap,base])
    if(axle<0) points.push([pillar,base])
  }
  points.push([edge,base])
  function width(z:number,y:number) {
    const t=clamp((y-base)/(belt(z)-base))
    let j=1
    while(rows[j]<t) j++
    const x=mix(xs[j-1],xs[j],(t-rows[j-1])/(rows[j]-rows[j-1]))
    const d=Math.hypot(Math.abs(z)-m.axle,y-r)-R
    const fade=clamp(1-d/.113)*clamp((edge-Math.abs(z))/.064)
    return w+mix(x,.036,fade*fade*(3-2*fade)*clamp((1-t)/.164))
  }
  for(const a of [-1,1]) {
    const side=(z:number,start:number,j:number,d=0):Point3=>{
      const y=mix(start,belt(z),rows[j])
      return [a*(width(z,y)+d),y,z]
    }
    s.surface(paint,points.length-1,rows.length-1,(i,j)=>side(...points[i],j),false,a>0)
    for(const axle of [-m.axle,m.axle]) {
      // The black arch has a rolled lip, an inset wall and a dark recess behind the wheel.
      const arch=(i:number,dr:number,dx:number):Point3=>[
        a*(w+dx),r+(R+dr)*Math.sin(Math.PI*i/segments),axle-(R+dr)*Math.cos(Math.PI*i/segments),
      ]
      s.surface(trim,segments,2,(i,j)=>arch(i,[-.038,-.012,.003][j],[.029,.044,.035][j]))
      s.surface(0x0d131a,segments,1,(i,j)=>arch(i,-.038,j ? .029 : -.224))
      s.face(carbon,Array.from({length:segments+1},(_,i)=>arch(i,-.035,-.218)))
      for(const t of [-1,1]) {
        const z=axle+t*R
        s.face(trim,[[a*(w+.033),r,z],[a*(w+.031),r,z-t*.04],
          [a*(w+.018),base,z-t*.04],[a*(w-.047),base,z+t*.019]])
      }
    }
    // Sill, split line and the deep pressed recess under the door handles.
    const sill=[-mid,-mid+.065,-mid+.157,mid-.157,mid-.065,mid]
    s.surface(trim,5,2,(i,j)=>side(sill[i],base,j,.005))
    s.surface(silver,1,1,(i,j)=>{
      const y=base+.081+j*.014
      return [a*(w-.012),y,i ? mid-.097 : -mid+.097]
    })
    for(const z of [pillar,-mid+.143]) {
      s.surface(carbon,1,6,(i,j)=>side(z+i*.008,base,j+2,.003))
    }
    const handles=pickup ? [pillar] : [pillar,van ? .26 : mid]
    for(const z of handles) {
      const y=mix(base,belt(z),.785)
      s.rod(trim,[(w+.002)*a,y-.012,z-.193],[(w+.002)*a,y-.012,z-.031],.025,6)
      s.rod(silver,[(w+.018)*a,y+.002,z-.184],[(w+.018)*a,y+.002,z-.047],.015,6)
    }
    if(taxi) {
      const n=22,d=(mid-.082)*2/n
      for(let i=0;i<n;i++) {
        const z=-mid+.082+i*d
        const y=mix(base,belt(z),.537)
        s.face(0x184160,[[a*w,y,z],[a*w,y,z+d],[a*w,y+.085,z+d],[a*w,y+.085,z]])
        const p=y+(i%2)*.042
        s.face(0xf4d792,[[a*(w+.001),p,z],[a*(w+.001),p,z+d],[a*(w+.001),p+.042,z+d],[a*(w+.001),p+.042,z]])
      }
    }
    for(const end of [-1,1]) {
      const n=sections.length-1
      s.surface(paint,n,8,(i,j)=>{
        const u=sections[i]
        return [a*(w+xs[j])*u,mix(base,belt(edge),rows[j]),end*(l-arc(u)-inset[j]*(1-u))]
      },false,a!==end)
      // Rolled bonnet curves up from the headlight surround to the base of the glass.
      const top=(u:number,v:number,d=0):Point3=>[
        a*(w-.054)*u,mix(belt(edge),belt(0),v)+(.021*(1-u*u)+.019*Math.exp(-((u-.74)**2)*94))*v*(1-v)*4+d,
        end*mix(l-arc(u)-inset[8]*(1-u),m.axle-.33,v),
      ]
      s.surface(paint,n,3,(i,j)=>top(sections[i],j/3),false,a!==end)
      if(end<0) s.surface(0x394352,1,3,(i,j)=>top(.731+i*.006,j/3,.004))
    }
    // Narrow seam along the waist, where the glass seals sit.
    s.surface(trim,1,1,(i,j)=>[a*(w-.046-.025*j),b+.049+.018*j,i ? m.axle-.32 : .32-m.axle])
    // Rolled return edge underneath the bonnet.
    s.surface(paint,points.length-1,1,(i,j)=>{
      const z=points[i][0]
      return [a*(w-.054-.014*j),belt(z)-.01*j,z]
    })

  }
  s.box(carbon,0,.218,0,2*w-.436,.126,2*l-.437)
  s.box(paint,0,b+.032,0,2*w-.106,.047,2*m.axle-.61)
  ends(s,m,kind)
}

// Sloped fascia inserts follow the curvature of the bumper. Keep lens, bezel
// and projector as separate surfaces so each material has its own response.
function ends(s:Shell,m:Model,kind:number) {
  const w=m.width/2,l=m.length/2,b=m.bonnet
  const van=kind===2,pickup=kind===3,taxi=kind===1
  const y=van ? .806 : pickup ? .715 : .602
  for(const end of [-1,1]) {
    const front=end<0
    const face=(c:number,lo:number,hi:number,bot:number,top:number,depth:number,taper=0,slope=0)=>{
      const count=Math.max(2,Math.ceil(Math.abs(hi-lo)*9))
      s.surface(c,count,1,(i,j)=>{
        const t=i/count,x=mix(lo,hi,t)+taper*(j-.5)*(.5-t)*2
        return [x,mix(bot,top,j)+slope*t,end*(l-arc(x/w)+depth)]
      },false,Math.sign(hi-lo)!==end)
    }
    const skirt=pickup ? .407 : van ? .385 : .293
    face(carbon,-w+.054,w-.054,.198,skirt,.015,.06)
    face(trim,-w+.144,w-.144,.278,.31,.02)
    if(front) {
      const width=pickup ? .422 : taxi ? .382 : .361
      const bottom=van||pickup ? .49 : .466
      const taper=pickup ? .051 : taxi ? .096 : -.068
      face(trim,-width,width,bottom-.032,y+.07,.014,taper)
      face(0x0c141d,-width+.019,width-.019,bottom-.02,y+.051,.023,taper)
      for(let j=0;j<4;j++){
        const level=mix(bottom,y+.05,j/4)
        const size=width-.044+(1.5-j)*taper*.22
        if(pickup) {
          const x=(j-1.5)*.169
          face(0x70828c,x-.016,x+.016,bottom,y+.046,.029)
        } else {
          face(taxi || j===3 ? silver : 0x465761,-size,size,level,level+.014,.03)
        }
      }
      face(carbon,-w*.589,w*.589,.305,bottom-.064,.019,.031)
      face(0x536576,-w*.512,w*.512,.371,.383,.026)
      if(pickup) {
        face(silver,-.49,.49,.208,.287,.024,-.112)
        for(let i=-3;i<=3;i++) face(trim,i*.117-.031,i*.117+.031,.223,.263,.028)
        face(trim,-.462,.462,y+.091,y+.135,.012)
        for(const x of [-.127,0,.127]) face(0xf29c4d,x-.031,x+.031,y+.102,y+.122,.017)
      } else if(van) {
        face(0x146477,-w+.17,w-.17,.958,1.019,.016)
        face(0xffb448,-w+.176,w-.176,.928,.945,.016)
      }
      // Original split diamond badge.
      for(const a of [-1,1]) {
        s.face(silver,[[a*.008,y+.032,-l-.038],[a*.078,y-.018,-l-.038],
          [a*.008,y-.068,-l-.038],[a*.014,y-.018,-l-.051]])
      }
    } else {
      face(trim,-w+.131,w-.131,b-.276,b-.142,.014)
      face(silver,-w+.235,w-.235,b-.215,b-.196,.022)
      face(0x202f38,-.186,.186,b-.056,b-.014,.008,.036)
      face(tail,-.131,.131,b-.045,b-.031,.011)
    }
    for(const a of [-1,1]) {
      const x=front ? w-.457 : w-.443
      const level=front ? y : b-.221
      const slope=front ? .044 : .027
      face(carbon,a*x,a*(w-.057),level-.091,level+.061,.018,.015*a,slope)
      face(front ? 0x394959 : 0x6e1723,a*(x+.015),a*(w-.071),level-.076,level+.048,.024,0,slope)
      if(front) {
        const center=x+.108
        const lens=(i:number,r:number,d:number):Point3=>{
          const t=Math.PI*i/6
          const px=center+Math.cos(t)*r
          return [a*px,level-.012+Math.sin(t)*r*.864,-l+arc(px/w)-d]
        }
        s.surface(silver,12,1,(i,j)=>lens(i,.062-.013*j,.026+.009*j),true,a>0)
        s.surface(0x819bae,12,1,(i,j)=>lens(i,.049-.015*j,.035+.004*j),true,a>0)
        s.face(headlamp,Array.from({length:12},(_,i)=>lens(i,.034,.039)))
        face(daytime,a*(x+.025),a*(w-.115),level+.018,level+.041,.04,0,slope)
        if(taxi || pickup) {
          s.rod(silver,[a*(x+.247),level,-l+.014],[a*(x+.247),level,-l-.008],.046,10)
          s.rod(headlamp,[a*(x+.247),level,-l-.008],[a*(x+.247),level,-l-.015],.032,10)
        } else face(daytime,a*(x+.195),a*(w-.117),level-.042,level-.024,.034,0,slope*.55)
        const h=pickup || van ? .435 : .319
        face(carbon,a*(w-.287),a*(w-.093),h,h+.103,.021,.012*a,.012)
        face(silver,a*(w-.251),a*(w-.113),h+.008,h+.03,.027,0,.012)
        face(headlamp,a*(w-.227),a*(w-.134),h+.031,h+.065,.026,0,.012)
      } else {
        for(let i=0;i<2;i++) face(tail,a*(x+.014),a*(w-.093),level-.061+i*.071,level-.029+i*.071,.037,0,slope)
        face(silver,a*(x+.056),a*(x+.159),level-.012,level+.004,.034)
        face(tail,a*(w-.273),a*(w-.122),.347,.379,.014)
      }
      face(signal,a*(w-.12),a*(w-.069),level-.032,level+.069,.046)
    }
  }
}
