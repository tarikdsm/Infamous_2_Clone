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
  // Pack height, roughness, dye and a sparse water film into the same
  // mipmapped tile. Dark wear must not turn into mirror-polished holes.
  const film=new Uint8Array(size*size)
  for(let i=0;i<197;i++) {
    const x=Math.floor(random()*size),y=Math.floor(random()*size)
    const r=.72+random()**3*1.78,h=r*(1+.81*random()**5)
    for(let j=-4;j<=4;j++)for(let k=-3;k<=3;k++) {
      const q=1-(j/h)**2-(k/r)**2
      if(q<=0)continue
      film[((y+j)&255)*size+((x+k)&255)]=Math.floor(231*Math.sqrt(q))
    }
  }
  for(let j=0;j<field.length;j++) {
    const i=4*j,x=j&255,y=j>>8
    const d=paint[i],wear=field[j]
    const weft=((x+2*y)&7)<3 ? 1 : -1
    paint[i]=Math.max(9,Math.min(255,(metal?143:148)+.61*(d-218)+.34*wear+(metal?0:38*weft)))
    paint[i+1]=Math.max(91,Math.min(255,(metal?198:232)+.56*wear+.23*(d-218)))
    paint[i+2]=Math.max(54,Math.min(255,223+.68*(d-217)+.38*wear+(metal?0:weft*4)))
    paint[i+3]=film[j]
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

// Coordinates are fixed to the bind pose. The lid deforms around the cornea,
// while gaze moves the iris inside its outline instead of moving the eye socket.
const skinShader=`
uniform vec3 uGaze;
uniform sampler2D uPores;
float edgeSoft(float r,float t,float aa) {return 1.-smoothstep(t-aa,t+aa,r);}
void enamel(inout vec3 paint, inout vec3 glow, vec3 p) {
  vec2 q = vec2((p.x-sign(p.x)*.0341)*100.,(p.y-1.619)*100.*uGaze.z);
  q-=uGaze.xy*100.;
  q.y+=.017;
  q.x*=.91;
  float r=length(q);
  float aa=clamp(fwidth(r)*.52,.012,.28);
  float rim=edgeSoft(r,.753,aa);
  float disc=edgeSoft(r,.65,aa);
  float pupil=edgeSoft(r,.362,aa);
  float a=atan(q.y,q.x);
  float ray=.51+.21*sin(23.*a+.25)+.16*cos(13.*a)+.12*cos(47.*a);
  vec3 gold=mix(vec3(.105,.028,.014),vec3(.39,.137,.027),ray);
  gold=mix(gold,vec3(.24,.076,.022),smoothstep(.038,.18,aa));
  gold*=.67-.61*q.y;
  vec3 iris=mix(vec3(.026,.009,.011),gold,disc);
  iris=mix(iris,vec3(.004,.002,.006),pupil);
  paint=mix(paint,iris,rim);
  float lid=smoothstep(.08,.61,q.y);
  paint*=1.-.59*lid;
  vec2 f=q-vec2(.19,.19);
  float glint=edgeSoft(length(f*vec2(.89,1.17)),.109,aa);
  float dash=edgeSoft(length((f+vec2(.39,.51))*vec2(.65,1.37)),.052,aa);
  float glaze=smoothstep(-.03,.27,q.y)*edgeSoft(r,.68,aa);
  glow+=uGaze.z*(glint*vec3(1.68,1.45,1.29)+dash*vec3(.31,.64,.85)
           +glaze*vec3(.021,.037,.047)+.017*gold);
}
`

// The same four material slots cover all costume variants. The scalar
// finish belongs to a surface and is constant across each triangle.
const common=`
uniform float uDusk;
uniform float uWet;
uniform vec3 uCharge;
varying vec4 vDetail;
`
const sheen=`
float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
float rim=grazing*grazing*grazing*(.66+.34*normal.y);
vec3 bounce=mix(vec3(.033,.057,.089),vec3(.115,.278,.49),uDusk);
outgoingLight+=bounce*rim*(.68+.21*uCharge.r);
outgoingLight+=diffuseColor.rgb*uDusk*vec3(.178,.196,.284)*(.9+normal.y*.28);
`

function tailored(source:string,metal:boolean) {
  const grain=metal ? `
    float lens=vDetail.w;
    float smoothSurface=lens;
    float finishDye=mix(layer.b,1.,lens);
    float wetMask=uWet*(.43+.49*film);
  `:`
    float lock=step(3.5,vDetail.w);
    float hair=1.-step(.45,abs(vDetail.w-1.))+lock;
    float hide=1.-step(.45,abs(vDetail.w-2.));
    float denim=step(2.5,vDetail.w)-lock;
    float smoothSurface=hair*.52+hide*.22+lock*.47;
    float finishDye=mix(layer.b,1.,hair*.43);
    float wetMask=uWet*(.46+.14*denim+.36*film);
    float fibers=0.;
    float density=1.-smoothstep(.016,.127,length(fwidth(vMapUv)));
    if(lock>.5) {
      vec2 strand=vMapUv-.5;
      float a=atan(strand.y,strand.x);
      float drift=sin(dot(vDetail.xyz,vec3(41.,37.,45.)));
      fibers=density*(.63*cos(19.*a+drift)+.37*cos(31.*a-.51*drift));
      finishDye=.91+.21*fibers+.081*sin(7.*a+drift);
    }
  `
  return (common+source)
    .replace('#include <map_fragment>',`
      vec4 layer=texture2D(map,vMapUv);
      float film=smoothstep(.06,.77,layer.a);
      ${grain}
      diffuseColor.rgb*=finishDye*(1.-wetMask*${metal?'.106':'.39'});
    `)
    .replace('#include <roughnessmap_fragment>',metal ? `
      float roughnessFactor=mix(max(.26,roughness*layer.g),.136,lens);
      roughnessFactor=max(.092,roughnessFactor-.151*wetMask);
    `:`
      float roughnessFactor=max(.241,roughness*layer.g-.071*hair-.14*hide-.457*wetMask-.117*fibers);
    `)
    .replace('#include <normal_fragment_maps>',`
      vec2 relief=dHdxy_fwd()*(1.-smoothSurface*.92);
      relief+=uWet*.084*vec2(dFdx(layer.a),dFdy(layer.a));
      normal=perturbNormalArb(-vViewPosition,normal,relief,faceDirection);
    `)
    .replace('#include <opaque_fragment>',sheen+(metal ? `
      float sky=smoothstep(-.16,.61,normal.y);
      vec3 horizon=mix(vec3(.046,.031,.019),vec3(.061,.113,.18),sky);
      outgoingLight+=horizon*(.53+rim);
      vec3 glassTint=mix(vec3(.002,.018,.027),vec3(.016,.154,.212),sky);
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.21,.64,.77)+glassTint,lens);
    `:`
      vec3 fiber=mix(vec3(.096,.074,.059),vec3(.083,.106,.137),hair);
      outgoingLight+=fiber*(.38+.19*hair+.47*fibers)*grazing*grazing*(1.-.71*uWet);
    `)+`
      outgoingLight+=uWet*film*(.035+.29*rim)*vec3(.79,.92,1.);
      #include <opaque_fragment>
    `)
}

export function tailoredShader(source:string,kind:'skin'|'hard'|'cloth') {
  if(kind!=='skin')return tailored(source,kind==='hard')
  return (common+skinShader+source)
    .replace('#include <map_fragment>',`
      vec3 p=vDetail.xyz;
      vec4 pores=texture2D(uPores,(p.xy+vec2(.61,-.293)*p.z)*4.6);
      float film=smoothstep(.06,.86,pores.a);
      float weather=uWet*(.74+film*.26);
      float portrait=step(1.5,vDetail.w);
      float lip=step(2.5,vDetail.w);
      float eye=step(.5,vDetail.w)-portrait;
    `)
    .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(.503+.072*pores.g-.159*weather+.103*portrait,.24,eye);
    `)
    .replace('#include <emissivemap_fragment>',`
      if(eye>.5)enamel(diffuseColor.rgb,totalEmissiveRadiance,p);
      else {
        float temple=length((abs(p.xy)-vec2(.052,1.601))*vec2(32.,68.));
        float blush=1.-smoothstep(.061,1.22,temple);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,.8,.83),blush);
        diffuseColor.rgb*=.844+.162*pores.b;
      }
    `)
    .replace('#include <opaque_fragment>',sheen+`
      // Broaden the studio rim across the nose and lips without flattening
      // the sharper reflections from the cornea or the damp skin.
      outgoingLight-=(portrait*(.26-.18*weather)+.32*lip)*reflectedLight.directSpecular;
      outgoingLight-=(.19*portrait+.28*lip)*reflectedLight.indirectSpecular;
      float tissue=(1.-eye)*(.43+.57*clamp(normal.y,0.,1.));
      outgoingLight+=tissue*(.71*rim+.052)*vec3(.182,.049,.021);
      outgoingLight+=uWet*film*(.047+.23*rim)*vec3(.83,.94,1.);
      #include <opaque_fragment>
    `)
}
