import { CanvasTexture, SRGBColorSpace } from 'three'

// Four columns of artwork per vehicle, arranged two across and two down.
// The last 80 pixels hold a shared stencil for a car's own registration.
const rows=[[0,88],[176,112],[400,176],[752,96]]
const ink='#102e46',cream='#fff2cf',white='#fffdf4',sun='#ffb628'

export function lettering() {
  if(typeof document==='undefined')return null
  const image=document.createElement('canvas')
  image.width=image.height=1024
  const c=image.getContext('2d')!
  const box=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const circle=(color:string,x:number,y:number,r:number)=>{
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,2*Math.PI)
    c.fill()
  }
  const path=(color:string,d:string)=>{
    c.fillStyle=color
    c.fill(new Path2D(d))
  }
  const poly=(color:string,...pts:number[])=>{
    c.fillStyle=color
    c.beginPath()
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.fill()
  }
  const label=(color:string,text:string,x:number,y:number,height:number,width:number)=>{
    c.font='900 '+height+'px Arial, sans-serif'
    c.textAlign='center'
    c.fillStyle=color
    c.fillText(text,x,y,width)
  }
  function panel(kind:number,i:number,draw:()=>void) {
    const [row,h]=rows[kind]
    c.save()
    c.translate((i%2)*512+4,row+(i>>1)*h+4)
    c.scale(504/512,(h-8)/h)
    c.beginPath()
    c.rect(0,0,512,h)
    c.clip()
    draw()
    c.restore()
  }
  // The courier's familiar sea bird on an indigo rolling swell.
  panel(2,0,()=>{
    box('#123950',0,0,512,176)
    circle(sun,107,84,51)
    path('#078287','M-4 90 Q76 147 222 119 T516 118 V180 H-4Z')
    path('#165268','M-4 121 Q76 161 216 136 T516 133 V180 H-4Z')
    path(sun,'M-4 118 Q80 167 216 135 T516 131 V138 Q367 111 218 143 T-4 125Z')
    path(white,'M20 69 Q69 42 112 86 Q140 46 198 55 Q139 73 112 117 Q73 80 20 69')
    path(ink,'M28 70 Q73 61 111 102 Q154 60 192 57 Q151 73 112 121 Q81 85 28 70')
    path(white,'M129 30 Q147 21 161 30 Q172 19 194 21 L161 40Z')
    label(white,'MARÉ',342,85,75,229)
    label('#91e6d5','E N T R E G A S',342,109,17,216)
    box(cream,9,160,494,3)
  })
  // Emergency power service. A lightning bolt cut through a broken ring.
  panel(2,1,()=>{
    box('#242e3b',0,0,512,176)
    for(let i=0;i<7;i++){
      const x=i*34-22
      poly('#36434e',x,0,x+14,0,x-65,176,x-79,176)
    }
    circle(sun,109,87,68)
    circle('#242e3b',109,87,58)
    poly('#242e3b',137,6,162,6,88,171,56,171)
    poly('#ffd769',118,9,153,9,113,74,154,74,68,168,95,101,68,101)
    label(sun,'FAROL',331,93,72,227)
    label(white,'E N E R G I A',331,125,23,218)
    for(let j=0;j<18;j++){
      const u=188+j*20
      poly(j%2?sun:'#dc7040',u,157,u+11,157,u+3,172,u-8,172)
    }
    box(sun,493,0,19,176)
  })
  // Fresh fruit vans use a lime wheel instead of a checker or service stripe.
  panel(2,2,()=>{
    box('#14624f',0,0,512,176)
    path('#93b34d','M-4 145 Q137 85 292 142 T535 103 V179 H-4Z')
    path('#f8ae37','M-4 153 Q154 112 248 161 T525 127 V184 H-4Z')
    circle('#ffc13d',111,92,68)
    circle(cream,111,92,58)
    for(let a=0;a<8;a++){
      c.save()
      c.translate(111,92)
      c.rotate(a*Math.PI/4+.07)
      path(a%3?'#ff9b28':'#f0782c','M9 -3 L48 -16 Q56 -1 48 16 L9 3Z')
      c.restore()
    }
    path('#aad557','M114 29 Q131 -6 192 9 Q161 48 114 29')
    path('#275546','M114 29 Q156 11 177 13 L117 33Z')
    label(cream,'LIMA',336,89,84,212)
    label('#d7f59e','F E I R A   D A   M A R É',336,118,17,226)
  })
  panel(2,3,()=>{
    box('#153c63',0,0,512,176)
    for(let j=0;j<9;j++){
      const u=j*71-11
      poly('#125780',u-52,176,u+24,79+(j%3)*19,u+74,176)
    }
    box('#73def0',0,0,512,6)
    box('#73def0',0,170,512,6)
    for(let a=0;a<6;a++){
      c.save()
      c.translate(111,86)
      c.rotate(a*Math.PI/3+Math.PI/6)
      poly(white,-4,5,0,-4,4,5,4,29,10,23,14,29,4,39,4,49,16,37,21,43,4,60,4,69,-4,69,-4,60,-21,43,-16,37,-4,49,-4,39,-14,29,-10,23,-4,29)
      c.restore()
    }
    circle('#65ddeb',111,86,12)
    label(white,'GELO',340,98,77,214)
    label('#9ee7f2','D O   C A I S',340,127,24,183)
  })

  // A yellow sedan is always a taxi. Keep a common checker, vary dispatch
  // colours and centre medallions, leaving the edges of each door visible.
  for(const [i,dark] of [ink,'#114c4a','#2a3651','#642235'].entries())panel(1,i,()=>{
    box(dark,0,29,512,40)
    box(dark,0,24,512,2)
    box(dark,0,73,512,2)
    const n=24,w=512/n
    for(let j=0;j<n;j++)box(i===2?sun:cream,j*w,29+(j%2)*20,w+.2,20)
    circle(dark,256,52,51)
    circle(cream,256,52,46)
    circle(dark,256,52,42)
    label(white,'TÁXI',256,55,26,73)
    label(sun,['PORTO','ORLA','CENTRO','CAIS'][i],256,75,13,55)
    box(cream,238,27,37,2)
  })

  // A fine sports stripe, a vintage double line, a diagonal rally panel
  // and an understated rocker graphic for the compact.
  panel(0,0,()=>{box('#172e3b',0,62,512,11);box('#82b9bd',0,77,512,3)})
  panel(0,1,()=>{
    poly(cream,0,63,350,63,512,24,512,46,352,75,0,75)
    poly(ink,0,79,359,79,512,52,512,57,359,83,0,83)
  })
  panel(0,2,()=>{
    box(ink,0,51,512,31)
    for(let j=0;j<4;j++){
      const u=267+j*47
      poly(j===3?'#f59537':white,u,7,u+31,7,u-59,78,u-90,78)
    }
    box(white,0,83,512,3)
  })
  panel(0,3,()=>{
    for(let j=0;j<9;j++) {
      const u=18+j*50
      poly(ink,u,76,u+27,76,u+59,36-j*3,u+32,36-j*3)
    }
    box('#dad8bf',0,81,512,3)
  })
  for(let i=0;i<4;i++)panel(3,i,()=>{
    const dark=[ink,'#12313c','#532c27','#283239'][i]
    const light=[cream,'#76d4be','#ffb042','#dfd7bf'][i]
    const y=i===0?20:35
    box(dark,0,y-4,512,54)
    box(light,0,y,512,32)
    if(i===0)box(light,0,y+42,512,4)
    if(i===1||i===3)for(let j=0;j<10;j++){
      const x=j*24+248
      poly(dark,x,24,x+17,24,x-21,79,x-38,79)
    }
    if(i===2){
      box('#e55023',0,y+14,512,18)
      for(let j=0;j<5;j++){
        const x=j*58+177
        poly(dark,x,13,x+34,13,x-57,80,x-91,80)
      }
    }
  })
  for(let i=0;i<10;i++)label(white,String(i),24+i*52,1010,74,49)
  const texture=new CanvasTexture(image)
  texture.name='Pinturas de Porto Âmbar'
  texture.colorSpace=SRGBColorSpace
  texture.flipY=false
  texture.anisotropy=4
  return texture
}

// Project the art on the painted surface, so it follows hinges, pressed
// returns and the curved roof without adding polygons or changing the grip.
export const graphics=`
  uniform sampler2D fleetSheet;
  vec4 marking(vec2 uv,vec2 row,float variant){
    vec2 tile=vec2(mod(variant,2.)*512.,row.x+floor(variant*.5)*row.y);
    vec2 inside=vec2(504.,row.y-8.)*uv;
    return texture2D(fleetSheet,(tile+vec2(4.)+inside)/1024.);
  }
  float fleetNumber(vec2 uv,float serial){
    vec2 q=vec2(uv.x*3.,uv.y);
    float place=clamp(floor(q.x),0.,2.);
    float digit=mod(floor(serial/(place<.5?100.:place<1.5?10.:1.)),10.);
    vec2 center=vec2(24.+digit*52.,983.);
    vec2 x=(center+vec2(47.,72.)*(q-vec2(place+.5,.5)))/1024.;
    // Derive the footprint from continuous coordinates. A change of
    // digit must not select a blurry mip level on the next glyph.
    vec2 slope=q*vec2(47.,72.)/1024.;
    return textureGrad(fleetSheet,x,dFdx(slope),dFdy(slope)).a;
  }
  bool insideMark(vec2 uv) {
    return all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)));
  }
  vec3 livery(vec3 paint,vec3 p,vec3 badge,out float vinyl) {
    vinyl=0.;
    float kind=floor(badge.x+.5);
    float variant=floor(badge.y+.5);
    float serial=floor(badge.z+.5);
    bool hatch=kind==0.,taxi=kind==1.,van=kind==2.,pickup=kind==3.;
    float across=abs(p.x);
    if(across>.683){
      // Keep letters upright and readable on both sides of the vehicle.
      vec4 panel=hatch ? vec4(0.,.498,1.39,.234) : taxi ? vec4(-.105,.573,1.707,.376) :
        van ? vec4(.951,1.544,2.301,.711) : vec4(.007,.634,1.819,.343);
      vec2 uv=(p.zy-panel.xy)*vec2(-sign(p.x),-1.)/panel.zw+.5;
      if(insideMark(uv)) {
        vec2 row=hatch?vec2(0.,88.):taxi?vec2(176.,112.):van?vec2(400.,176.):vec2(752.,96.);
        vec4 mark=marking(uv,row,variant);
        vinyl=mark.a;
        paint=mix(paint,mark.rgb,mark.a);
      }
    }
    // The last three digits identify the same service vehicle from the
    // overhead wire as from either bumper. The ribs remain visible.
    if((taxi&&p.y>1.336)||(van&&p.y>2.044)) {
      vec2 st=taxi ? (p.xz-vec2(0.,.356))/vec2(.72,.342) :
        (p.xz-vec2(0.,.933))/vec2(.847,.419);
      if(insideMark(st+.5)){
        vec3 ink=van&&variant==2. ? vec3(.018,.135,.068) : vec3(.013,.038,.062);
        vinyl=.93*fleetNumber(st+.5,serial);
        paint=mix(paint,ink,vinyl);
      }
      if(van&&p.z>-.23&&p.z<2.046) {
        float strip=1.-smoothstep(.012,.019,abs(across-.49));
        paint=mix(paint,vec3(.021,.091,.124),.78*strip);
      }
    }
    if(hatch&&variant==2.&&p.y>.62&&p.z<1.39) {
      float band=abs(p.x+.268);
      float pair=1.-smoothstep(.058,.062,band);
      pair+=1.-smoothstep(.009,.013,abs(band-.098));
      paint=mix(paint,vec3(.92,.887,.743),.89*pair);
    }
    return paint;
  }
`
