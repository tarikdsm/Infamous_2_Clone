import{Ct as e,D as t,G as n,L as r,Ln as i,N as a,Q as o,d as s,gn as c,it as l,l as u,pn as d,s as f,tt as p,v as m,z as h}from"./three-core-DEQhCQhu.js";var g=`
  if(wear>.01) {
    vec2 q=panel.xz+panel.y*vec2(.83,.72);
    float grain=fract(sin(dot(floor(q*84.),vec2(32.341,12.68)))*572.31);
    float stain=.42+.21*cos(q.x*6.+q.y*2.3)+.21*sin(q.y*7.-q.x*3.8)+grain*.16;
    float soot=smoothstep(.13,.92,wear*.99+stain*.54-.23);
    vec3 rust=vec3(.082,.042,.022)*(.43+.76*stain);
    vec3 ash=mix(rust,vec3(.014,.018,.024)*(.37+grain+stain),smoothstep(.58,.95,wear));
    float scratch=step(.983,grain)*smoothstep(.24,.51,wear);
    outgoingLight=mix(outgoingLight,ash+vec3(scratch*.054),soot*.79);
    if(pane && wear>.4) {
      vec2 uv=fract(q*1.64)-.5;
      float seam=abs(sin(atan(uv.x,uv.y)*5.+8.*length(uv)+.18*grain));
      outgoingLight=mix(vec3(.009,.016,.024),vec3(.52,.72,.84),(1.-smoothstep(.035,.15,seam))*(1.-min(wear,1.)));
    }
    if(wear>1.) {
      vec3 reflected=vec3(dot(outgoingLight,vec3(.31,.54,.15)));
      outgoingLight=ash*(.42+.69*stain)+min(reflected,vec3(.22))*.49;
    }
  }
`,_=class{capacity;hp;hit=0;alarm=0;fuse=0;wreck=!1;age=0;dentX=0;dentZ=0;constructor(e,t){this.hp=this.capacity=e>8?194:t>1.9?144:112}get damage(){return 1-this.hp/this.capacity}get broken(){return this.damage>=.45}get stalled(){return this.hp<=0}reset(){this.hp=this.capacity,this.hit=this.alarm=this.fuse=this.age=this.dentX=this.dentZ=0,this.wreck=!1}},v=[{width:1.62,length:3.72,roof:1.48,bonnet:.79,cabinFront:.68,cabinRear:-1.31,wheel:.291,axle:1.16},{width:1.72,length:4.36,roof:1.43,bonnet:.78,cabinFront:.69,cabinRear:-1.19,wheel:.315,axle:1.37},{width:1.79,length:4.71,roof:2.14,bonnet:1.11,cabinFront:1.27,cabinRear:-2.28,wheel:.342,axle:1.52},{width:1.74,length:4.41,roof:1.67,bonnet:.92,cabinFront:.83,cabinRear:-.53,wheel:.34,axle:1.43}],y=256,b=1.5;function x(e){let t=new Uint8Array(y*y*4),r=e=>Math.min(y,Math.max(0,Math.round(y/2+e/b)));for(let{min:n,max:i,id:a,kind:o}of e.solids){if(o!==`building`)continue;let e=Math.min(255,Math.round(i.y*4)),s=r(i.x),c=r(i.z);for(let i=r(n.z);i<c;i++)for(let o=r(n.x);o<s;o++){let r=(i*y+o)*4;e>t[r]&&(t[r]=e,t[r+1]=a*149&255),n.y===0&&(t[r+2]=255)}}for(let{base:n}of e.poles){if(n.y!==0)continue;let e=n.x+2.53,i=n.z,a=r(e+9),o=r(i+9);for(let n=r(i-9);n<o;n++)for(let o=r(e-9);o<a;o++){let r=(o+.5-y/2)*b-e,a=(n+.5-y/2)*b-i,s=Math.max(0,1-(r*r+a*a)/81),c=(n*y+o)*4+3;t[c]=Math.max(t[c],Math.round(255*s*s))}}let i=new m(t,y,y);return i.magFilter=i.minFilter=n,i.name=`Trânsito · fachadas e postes`,i.needsUpdate=!0,i}var S=e=>e.map(e=>new s(e)),ee=S([0xd56237,4363936,0xddd3b4,2183025,0xb62f39,3699809,4936544,0xa7c9cd,0xf4e8d5,3237015,8140357,2714490,0xb9b1a7,0xa9bd72,7945264,2701398]),C=S([0xfdb423,0xffc02c,0xf9a320,0xffc736]),w=S([0xf7ecd4,0xf1aa33,0xdce9cc,0x9bcad9]),T=[S([1319212,0xf6e8c9,1648184,1451575]),S([1453634,1332310,2963275,6105653]),S([1458266,3161674,2121802,2117745]),S([0xecd7ae,2177870,0xd2753e,2437177])],te=e=>1e3+(e*137+617)%9e3;function ne(e,t,n){let r=n+(n>>2)&3,i=ee[t+(n>>3&15)&15];return{base:e===1?C[r]:e===2?w[r]:i,trim:T[e][r],variant:r,serial:n,phase:n%997*(2*Math.PI/997)}}var E={low:0,medium:4,high:8,ultra:12},D=`
  uniform vec3 weather;
  varying vec2 local;
  varying vec4 shape;
  attribute vec4 footprint;
  void main(){
    // Layer zero is the existing projected shadow and light pool.
    if(position.y==0.) {
      local=position.xz;
      shape=vec4(footprint.xy,weather.x,0.);
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      return;
    }
    float speed=footprint.z;
    if(speed<=0.) {
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }

    // Each corner stores its wheel (sign), quad UV (magnitude) and layer.
    // A few soft, short-lived clouds carry finer, brighter individual beads.
    local=abs(position.xz)-2.;
    vec2 wheel=sign(position.xz);
    float layer=position.y;
    float bead=step(4.5,layer);
    float rear=step(0.,wheel.y);
    float phase=footprint.w+dot(wheel,vec2(.123,.217));
    float seed=fract(phase+layer*.618034);
    float scatter=fract(19.31*seed);
    // Stratify the ages so the plume stays attached to the contact patch.
    float age=fract(phase+layer*mix(.25,.125,bead)+weather.z*(2.63+.4*fract(phase*13.)));

    vec3 side=normalize(instanceMatrix[0].xyz)*wheel.x;
    vec3 back=normalize(instanceMatrix[2].xyz);
    vec3 o=(instanceMatrix*vec4(wheel.x,0.,wheel.y*footprint.x,1.)).xyz;
    vec3 eye=cameraPosition-o;
    float d=length(eye);
    float size=(.55+.45*speed)*(.73+.27*rear);
    float spread=(.12+.22*scatter)*size;
    float run=(.68+.91*rear)*(.84+.32*seed)*size;
    float height=(.054+.089*scatter+.069*bead)*size;
    vec3 p=o+side*(-.081+spread*age)+back*(.084+run*age);
    p.y+=height*4.*age*(1.-age);
    vec3 tangent=side*spread+back*run;
    tangent.y=4.*height*(1.-2.*age);

    // Orient the billboards on the projected ballistic tangent. Depth test
    // hides front spray behind the tyres and bodywork from a trailing eye.
    vec3 view=mat3(viewMatrix)*(p-cameraPosition);
    vec3 ray=mat3(viewMatrix)*tangent;
    vec2 axis=view.xy*ray.z-ray.xy*view.z;
    axis*=inversesqrt(max(dot(axis,axis),.00001));
    vec2 radius=mix(vec2(.257+.271*age,.051+.114*age),
      vec2(.008+.007*seed,.0008+.0011*seed+.00037*d),bead)*size;
    view.xy+=mat2(axis,vec2(-axis.y,axis.x))*(radius*local);
    gl_Position=projectionMatrix*vec4(view,1.);

    float life=smoothstep(0.,.091,age)*(1.-smoothstep(.27,1.,age));
    float fade=(1.-smoothstep(10.,27.,d))*smoothstep(.21,1.1,d);
    float wet=smoothstep(.13,.73,weather.x);
    float opacity=life*fade*wet*speed*mix(.092,.29,bead);
    shape=vec4(opacity,rear*footprint.y,seed,1.+bead);
  }
`,O=`
  uniform float lighting;
  varying vec2 local;
  varying vec4 shape;

  vec4 spray(){
    float envelope=1.-smoothstep(.04,1.,dot(local,local));
    float bead=shape.w-1.;
    vec2 grid=local*vec2(39.,41.);
    vec2 cell=floor(grid);
    vec3 p=fract(vec3(cell.xyx)*vec3(.113,.197,.092)+shape.z);
    p+=dot(p,p.yzx+19.19);
    float grain=fract((p.x+p.z)*p.y);
    vec2 center=.14+.72*fract(p.xy+p.zz);
    vec2 q=(fract(grid)-center)*vec2(.89,1.17);
    float fleck=(1.-smoothstep(.012,.064,dot(q,q)))*smoothstep(.18,.98,grain);
    float opacity=shape.x*envelope*mix(.81+fleck*2.9,1.,bead);
    vec3 mist=mix(vec3(.38,.57,.68),vec3(.87,1.05,1.24),bead);
    mist=mix(mist,vec3(1.,.19,.11),.28*shape.y);
    return vec4(mist,opacity);
  }

  vec4 asphalt(){
    float d=length(max(abs(local)-vec2(.74,.78),0.));
    float wheel=length((abs(local)-vec2(.935,shape.x))*vec2(1.,1.86));
    float under=.67*(1.-smoothstep(.03,.57,d))+.22*(1.-smoothstep(.03,.29,d));
    under=max(under,.94*(1.-smoothstep(.05,.35,wheel)));
    float reach=-local.y-1.;
    float x=max(0.,reach);
    vec2 offset=local.x+vec2(-.72,.72);
    vec2 radial=offset/(.67+.56*x);
    vec2 cone=exp2(-2.44*radial*radial);
    float falloff=1./(1.+.36*x+.37*x*x);
    vec2 focus=offset/(.38+.16*x);
    vec2 core=exp2(-1.83*focus*focus);
    float beam=(.71*(cone.x+cone.y)+.64*(core.x+core.y))*falloff*smoothstep(.04,.46,x)*
      (1.-smoothstep(1.74,2.84,x))*lighting;
    float rear=local.y-.96;
    float tail=(1.-smoothstep(.0,.45,abs(abs(local.x)-.76)))*smoothstep(0.,.16,rear)*
      (1.-smoothstep(.12,.84,rear))*((.16+.4*lighting)*shape.y+.28*lighting);
    if(shape.y<0.)return vec4(.002,.004,.008,under);
    float alpha=under+beam*(.298+.086*shape.z)+tail*.49;
    if (alpha<.004) discard;
    vec3 tint=mix(vec3(.002,.004,.008),vec3(1.,.924,.734),smoothstep(.08,.42,reach));
    tint=mix(tint,vec3(1.,.027,.014),smoothstep(.05,.38,rear)*(.22+.78*lighting));
    return vec4(tint,alpha);
  }

  void main(){
    if(shape.w>0.)gl_FragColor=spray();
    else gl_FragColor=asphalt();
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function re(e,n,i){let a=new c({transparent:!0,depthWrite:!1,side:2,forceSinglePass:!0,uniforms:{lighting:n,weather:i},vertexShader:D,fragmentShader:O,blending:5,blendSrc:204,blendDst:205,blendSrcAlpha:200,blendDstAlpha:201}),o=new f,s=[-3,0,-4,3,0,-4,3,0,2,-3,0,2],l=[0,3,2,0,2,1];for(let e=1;e<=E.ultra;e++)for(let t of[-1,1])for(let n of[-1,1]){let r=s.length/3;s.push(t,e,n,3*t,e,n,3*t,e,3*n,t,e,3*n),l.push(r,r+1,r+2,r+2,r+3,r)}o.setAttribute(`position`,new t(s,3));let u=new r(new Float32Array(e*4),4);o.setAttribute(`footprint`,u),o.setIndex(l);let d=new h(o,a,e);return d.name=`Reflexos no asfalto`,{mesh:d,footprint:u,publish(e,t){o.setDrawRange(0,6+(t?24*E[e]:0)),d.visible=!!d.count,d.instanceMatrix.needsUpdate=u.needsUpdate=!0}}}var k=.0125,A=(e,t,n)=>t+e*(n-t);function ie(e,t){let n=t.width*.5,r=t.cabinFront,i=Math.ceil(t.width/k)+1,a=Math.ceil((r-t.cabinRear)/k)+1,o=new Int8Array(i*a).fill(-77),s=e.getAttribute(`position`).array,c=e.index.array,l=t.roof-.022;for(let e=0;e<c.length;e+=3){let t=c[e]*3,u=c[e+1]*3,d=c[e+2]*3,f=Math.max(s[t+1],s[u+1],s[d+1])-l;if(f<-.077||f>.078)continue;let p=Math.max(0,Math.ceil((Math.min(s[t],s[u],s[d])+n)/k)),m=Math.min(i-1,Math.floor((Math.max(s[t],s[u],s[d])+n)/k)),h=Math.max(0,Math.ceil((Math.min(s[t+2],s[u+2],s[d+2])+r)/k)),g=Math.min(a-1,Math.floor((Math.max(s[t+2],s[u+2],s[d+2])+r)/k)),_=s[u]-s[t],v=s[u+2]-s[t+2],y=s[d]-s[t],b=s[d+2]-s[t+2],x=_*b-y*v;if(!(Math.abs(x)<1e-9))for(let e=h;e<=g;e++)for(let a=p;a<=m;a++){let c=a*k-n-s[t],f=e*k-r-s[t+2],p=(c*b-f*y)/x,m=(f*_-c*v)/x;if(p<-1e-6||m<-1e-6||p+m>1.000001)continue;let h=s[t+1]-l+p*(s[u+1]-s[t+1])+m*(s[d+1]-s[t+1]);o[i*e+a]=Math.max(o[i*e+a],Math.round(h*1e3))}}return(e,t)=>{let s=Math.min(i-1,Math.max(0,(e+n)/k)),c=Math.min(a-1,Math.max(0,(t+r)/k)),l=Math.min(i-2,Math.floor(s)),u=Math.min(a-2,Math.floor(c)),d=u*i+l;return .001*A(c-u,A(s-l,o[d],o[d+1]),A(s-l,o[d+i],o[d+i+1]))}}var ae=[1,.93,.74,.81],j=[.033,.033,.041,.046],oe=class{last=new i;pose=new i;rate=new i;force=new i;active=!1;reset(){this.active=!1,this.last.setScalar(0),this.pose.setScalar(0),this.rate.setScalar(0)}step(e,t,n,r,i,a){let{pose:o,rate:s,force:c}=this;this.last.copy(o),c.set(1,Math.max(-.58,Math.min(.58,i*.84)),Math.max(-.24,Math.min(.24,a*.159))),c.multiplyScalar(-ae[t]),s.addScaledVector(c,r);let l=Math.ceil(120*e),u=e/l;for(let e=0;e<l;e++)s.multiplyScalar(1-17.8*u).addScaledVector(c,357*u*.0067*n).addScaledVector(o,-357*u),o.addScaledVector(s,u);this.active=!!n||o.lengthSq()>1e-12||s.lengthSq()>1e-10,this.active||this.reset()}},se=class{cars;offset=new i;leaving=new i;position=new i;stance=new i;springs;owner=-1;standing=!1;fade=0;previous=0;blend=0;t=0;constructor(e){this.cars=e,this.springs=e.map(()=>new oe)}reset(){for(let e of this.springs)e.active&&e.reset();this.offset.setScalar(0),this.leaving.setScalar(0),this.owner=-1,this.fade=this.previous=0,this.standing=!1}step(e,t,n){if(!(e>0)||!Number.isFinite(e)){this.reset();return}e=Math.min(e,.125);let r=t?this.cars.indexOf(t):-1,i=n.mode===`ground`,a=r!==this.owner,o=this.position,s=0,c=0;if(t){let e=n.pos.x-t.x,r=n.pos.z-t.z,l=r*t.dx-e*t.dz,u=t.model.width*.442;if(o.set(i?l:Math.max(-u,Math.min(u,l)),i?n.pos.y:t.model.roof,-e*t.dx-r*t.dz),s=i?1:.41+.59*n.progress,a){let e=n.slamDrop>0?.718:Math.min(.628,.132+(n.landingSpeed??0)*.027);c=i?e:.084}else i&&!this.standing&&(c=.1)}let l=r<0&&this.owner>=0&&n.events.includes(`jump`);for(let t=0;t<this.springs.length;t++){let n=this.springs[t];t===r?n.step(e,this.cars[t].kind,s,c,o.x,o.z):n.active&&n.step(e,this.cars[t].kind,0,l&&t===this.owner?.183:0,o.x,o.z)}a&&(this.leaving.copy(this.offset),this.fade=0),this.previous=this.fade,this.fade=Math.min(1,this.fade+e*(t?30:11)),this.owner=r,this.standing=i}floor(e,t,n){if(!this.standing||this.owner<0)return;let r=this.cars[this.owner],{x:i,y:a,z:o}=this.position;if(!(Math.abs(a-r.model.roof)>.01))return a+e[r.kind](i+n*r.dx-t*r.dz,o-t*r.dx-n*r.dz)}begin(e){this.t=e,this.blend=this.previous+(this.fade-this.previous)*e,this.offset.copy(this.leaving).multiplyScalar(1-this.blend)}sample(e,t,n,r,i){let a=this.springs[e],o=this.stance;a.active&&(o.lerpVectors(a.last,a.pose,this.t),n+=o.x,r+=o.y,i+=o.z);let s=t.model,c=Math.abs(r)*(s.width*.5-.015)+Math.abs(i)*s.axle-n,l=c>j[t.kind]?j[t.kind]/c:1;return o.set(n*l,r*l,i*l),e===this.owner&&this.support(t,o),o}support(e,t){let n=Math.cos(t.y),r=Math.sin(t.y),i=Math.cos(t.z),a=Math.sin(t.z),{x:o,y:s,z:c}=this.position,l=s-.38-.022,u=(n-1)*o-r*l,d=r*o+n*l,f=(i-1)*c-a*d;this.offset.x+=(-e.dz*u-e.dx*f)*this.blend,this.offset.y+=(t.x+i*d+a*c-l)*this.blend,this.offset.z+=(e.dx*u-e.dz*f)*this.blend}},ce=[[0,88],[176,112],[400,176],[752,96]],M=`#102e46`,N=`#fff2cf`,P=`#fffdf4`,F=`#ffb628`;function le(){if(typeof document>`u`)return null;let e=document.createElement(`canvas`);e.width=e.height=1024;let t=e.getContext(`2d`),n=(e,n,r,i,a)=>{t.fillStyle=e,t.fillRect(n,r,i,a)},r=(e,n,r,i)=>{t.fillStyle=e,t.beginPath(),t.arc(n,r,i,0,2*Math.PI),t.fill()},i=(e,n)=>{t.fillStyle=e,t.fill(new Path2D(n))},a=(e,...n)=>{t.fillStyle=e,t.beginPath();for(let e=0;e<n.length;e+=2)t.lineTo(n[e],n[e+1]);t.fill()},o=(e,n,r,i,a,o)=>{t.font=`900 `+a+`px Arial, sans-serif`,t.textAlign=`center`,t.fillStyle=e,t.fillText(n,r,i,o)};function s(e,n,r){let[i,a]=ce[e];t.save(),t.translate(n%2*512+4,i+(n>>1)*a+4),t.scale(.984375,(a-8)/a),t.beginPath(),t.rect(0,0,512,a),t.clip(),r(),t.restore()}s(2,0,()=>{n(`#123950`,0,0,512,176),r(F,107,84,51),i(`#078287`,`M-4 90 Q76 147 222 119 T516 118 V180 H-4Z`),i(`#165268`,`M-4 121 Q76 161 216 136 T516 133 V180 H-4Z`),i(F,`M-4 118 Q80 167 216 135 T516 131 V138 Q367 111 218 143 T-4 125Z`),i(P,`M20 69 Q69 42 112 86 Q140 46 198 55 Q139 73 112 117 Q73 80 20 69`),i(M,`M28 70 Q73 61 111 102 Q154 60 192 57 Q151 73 112 121 Q81 85 28 70`),i(P,`M129 30 Q147 21 161 30 Q172 19 194 21 L161 40Z`),o(P,`MARÉ`,342,85,75,229),o(`#91e6d5`,`E N T R E G A S`,342,109,17,216),n(N,9,160,494,3)}),s(2,1,()=>{n(`#242e3b`,0,0,512,176);for(let e=0;e<7;e++){let t=e*34-22;a(`#36434e`,t,0,t+14,0,t-65,176,t-79,176)}r(F,109,87,68),r(`#242e3b`,109,87,58),a(`#242e3b`,137,6,162,6,88,171,56,171),a(`#ffd769`,118,9,153,9,113,74,154,74,68,168,95,101,68,101),o(F,`FAROL`,331,93,72,227),o(P,`E N E R G I A`,331,125,23,218);for(let e=0;e<18;e++){let t=188+e*20;a(e%2?F:`#dc7040`,t,157,t+11,157,t+3,172,t-8,172)}n(F,493,0,19,176)}),s(2,2,()=>{n(`#14624f`,0,0,512,176),i(`#93b34d`,`M-4 145 Q137 85 292 142 T535 103 V179 H-4Z`),i(`#f8ae37`,`M-4 153 Q154 112 248 161 T525 127 V184 H-4Z`),r(`#ffc13d`,111,92,68),r(N,111,92,58);for(let e=0;e<8;e++)t.save(),t.translate(111,92),t.rotate(e*Math.PI/4+.07),i(e%3?`#ff9b28`:`#f0782c`,`M9 -3 L48 -16 Q56 -1 48 16 L9 3Z`),t.restore();i(`#aad557`,`M114 29 Q131 -6 192 9 Q161 48 114 29`),i(`#275546`,`M114 29 Q156 11 177 13 L117 33Z`),o(N,`LIMA`,336,89,84,212),o(`#d7f59e`,`F E I R A   D A   M A R É`,336,118,17,226)}),s(2,3,()=>{n(`#153c63`,0,0,512,176);for(let e=0;e<9;e++){let t=e*71-11;a(`#125780`,t-52,176,t+24,79+e%3*19,t+74,176)}n(`#73def0`,0,0,512,6),n(`#73def0`,0,170,512,6);for(let e=0;e<6;e++)t.save(),t.translate(111,86),t.rotate(e*Math.PI/3+Math.PI/6),a(P,-4,5,0,-4,4,5,4,29,10,23,14,29,4,39,4,49,16,37,21,43,4,60,4,69,-4,69,-4,60,-21,43,-16,37,-4,49,-4,39,-14,29,-10,23,-4,29),t.restore();r(`#65ddeb`,111,86,12),o(P,`GELO`,340,98,77,214),o(`#9ee7f2`,`D O   C A I S`,340,127,24,183)});for(let[e,t]of[M,`#114c4a`,`#2a3651`,`#642235`].entries())s(1,e,()=>{n(t,0,29,512,40),n(t,0,24,512,2),n(t,0,73,512,2);for(let t=0;t<24;t++)n(e===2?F:N,t*21.333333333333332,29+t%2*20,21.53333333333333,20);r(t,256,52,51),r(N,256,52,46),r(t,256,52,42),o(P,`TÁXI`,256,55,26,73),o(F,[`PORTO`,`ORLA`,`CENTRO`,`CAIS`][e],256,75,13,55),n(N,238,27,37,2)});s(0,0,()=>{n(`#172e3b`,0,62,512,11),n(`#82b9bd`,0,77,512,3)}),s(0,1,()=>{a(N,0,63,350,63,512,24,512,46,352,75,0,75),a(M,0,79,359,79,512,52,512,57,359,83,0,83)}),s(0,2,()=>{n(M,0,51,512,31);for(let e=0;e<4;e++){let t=267+e*47;a(e===3?`#f59537`:P,t,7,t+31,7,t-59,78,t-90,78)}n(P,0,83,512,3)}),s(0,3,()=>{for(let e=0;e<9;e++){let t=18+e*50;a(M,t,76,t+27,76,t+59,36-e*3,t+32,36-e*3)}n(`#dad8bf`,0,81,512,3)});for(let e=0;e<4;e++)s(3,e,()=>{let t=[M,`#12313c`,`#532c27`,`#283239`][e],r=[N,`#76d4be`,`#ffb042`,`#dfd7bf`][e],i=e===0?20:35;if(n(t,0,i-4,512,54),n(r,0,i,512,32),e===0&&n(r,0,i+42,512,4),e===1||e===3)for(let e=0;e<10;e++){let n=e*24+248;a(t,n,24,n+17,24,n-21,79,n-38,79)}if(e===2){n(`#e55023`,0,i+14,512,18);for(let e=0;e<5;e++){let n=e*58+177;a(t,n,13,n+34,13,n-57,80,n-91,80)}}});for(let e=0;e<10;e++)o(P,String(e),24+e*52,1010,74,49);let c=new u(e);return c.name=`Pinturas de Porto Âmbar`,c.colorSpace=d,c.flipY=!1,c.anisotropy=4,c}var ue=`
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
`,I=(e,t,n)=>e+(t-e)*n,L=e=>Math.min(1,Math.max(0,e));function R(e,t,n){let r=L((n-e)/(t-e));return r*r*(3-2*r)}function z(e,t,n){let r=1;for(;r+1<e.length&&e[r]<n;)r++;return I(t[r-1],t[r],L((n-e[r-1])/(e[r]-e[r-1])))}var B=(e,t,n)=>[I(e[0],t[0],n),I(e[1],t[1],n),I(e[2],t[2],n)];function V(e,t,n,r,i,a,o=6,s=1,c=!1){let l=Array.from({length:n+1},(e,t)=>r(t/n)),[u,d,f]=a,p=l.map((e,t)=>{let r=l[Math.min(n,t+1)],a=l[Math.max(0,t-1)],o=r[0]-a[0],s=r[1]-a[1],c=r[2]-a[2],p=d*c-f*s,m=f*o-u*c,h=u*s-d*o,g=i/Math.hypot(p,m,h);return[p*g,m*g,h*g]}),m=(e,t)=>{let[r,a,m]=l[t],h=p[t],g=c&&t===n?.57:1,_=e*2*Math.PI/o,v=i*s*Math.cos(_)*g,y=Math.sin(_)*g;return[r+u*v+h[0]*y,a+d*v+h[1]*y,m+f*v+h[2]*y]};e.surface(t,o,n,m,!0),c&&e.face(t,Array.from({length:o},(e,t)=>m(t,n)))}function H(e,t,n,r=8,i=.11,a=!1){e.surface(t,r,4,(e,t)=>{let a=e/r,o=[0,.08,.5,.92,1][t],s=i*[1,.33,0,.33,1][t];return n(I(s,1-s,a),o)},!1,a)}var de=[{nose:-1.316,brow:-.644,back:1.579,rail:1.153,rise:.118,inset:.157,post:.26},{nose:-1.429,brow:-.653,back:1.758,rail:1.054,rise:.075,inset:.192,post:.118},{nose:-1.873,brow:-1.224,back:-.307,rail:-.37,rise:.012,inset:.112,post:-.348},{nose:-1.439,brow:-.813,back:.617,rail:.493,rise:.046,inset:.129,post:.385}],et=[0,.044,.113,.17,.264,.371,.493,.6,.703,.789,.82,.899,.95,.98,1],tt=[[-.067,-.031,-.019,-.017,-.026,-.021,-.011,-.005,-.001,.001,-.004,-.003,-.014,-.037,-.068],[-.064,-.041,-.029,-.027,-.019,-.018,-.013,-.008,-.004,-.002,.002,-.006,-.018,-.042,-.071],[-.06,-.026,-.018,-.013,-.012,-.018,-.006,-.001,.002,-.004,-.004,-.009,-.014,-.024,-.04],[-.066,-.044,-.042,-.025,-.023,-.019,-.015,-.011,-.014,-.006,-.005,.002,-.008,-.026,-.046]],nt=[0,.08,.158,.243,.4,.56,.728,.835,.923,.975,1],rt=[[.147,.043,.021,.03,.031,.027,.039,.047,.059,.082,.128],[.173,.079,.031,.014,.022,.037,.065,.079,.103,.119,.163],[.1,.038,.017,.026,.017,.018,.028,.056,.074,.098,.14],[.096,.057,.019,.011,.03,.025,.032,.028,.036,.059,.086]],it=[[.114,.052,.027,.017,.005,.018,.032,.047,.066,.076,.096],[.106,.043,.021,.007,.009,.034,.044,.062,.076,.088,.115],[.086,.048,.026,.007,.022,.038,.047,.049,.053,.062,.079],[.107,.048,.03,.014,.009,.041,.065,.068,.074,.083,.097]],at=class{m;kind;w;l;base;edge;arch;glass;rows=et;hatch;taxi;van;pickup;constructor(e,t){this.m=e,this.kind=t,this.w=e.width*.5,this.l=e.length*.5,this.hatch=t===0,this.taxi=t===1,this.van=t===2,this.pickup=t===3,this.glass=de[t],this.base=[.177,.174,.202,.232][t],this.edge=this.l-[.282,.338,.219,.261][t],this.arch=e.wheel+[.046,.046,.054,.071][t]}belt(e){let{bonnet:t,axle:n}=this.m,r=R(this.glass.nose+.1,this.glass.back,e),i=R(-n+.25,-this.edge,e),a=R(n-.01,this.edge,e),o=this.van?.01:.019;return t+.046+this.glass.rise*r+o*Math.exp(-(((Math.abs(e)-n)/.46)**2))-[.113,.102,.193,.078][this.kind]*i-[.041,.068,.011,.014][this.kind]*a}sill(e){let t=Math.max(0,Math.abs(e)-this.m.axle);return this.base+(this.pickup?.102:.035)*R(.23,this.edge-this.m.axle,t)}lip(e,t){return Math.hypot(Math.abs(e)-this.m.axle,Math.max(0,t-this.m.wheel))-this.arch}width(e,t){let n=L((t-this.sill(e))/(this.belt(e)-this.sill(e))),r=z(et,tt[this.kind],n),i=.018*R(.67,.06,Math.abs(Math.abs(e)-this.m.axle))*R(.18,.55,n)*(1-R(.81,1,n)),a=R(this.pickup?.141:.123,.001,this.lip(e,t))*(1-R(.84,1,n)),o=R(.13,.27,n)*(1-R(.38,.74,n))*(this.van?.004:.016)*R(this.m.axle-.2,-this.m.axle+.25,e);return this.w+I(r+i-o,this.pickup?.058:.036,a)}side(e,t,n,r=0){return[e*(this.width(t,n)+r),n,t]}end(e,t,n,r=0){let i=this.edge*e,a=I(this.sill(i),this.belt(i),n),o=L((Math.abs(t)-.56)/.44),s=1-Math.sqrt(Math.max(0,1-o*o)),c=z(nt,(e<0?rt:it)[this.kind],n)+.025*t*t,l=this.l-I(c,this.l-this.edge,s)+r;return[t*this.width(i,a),a,e*l]}endAt(e,t,n,r=0){let i=this.edge*e,a=this.sill(i),o=t/this.width(i,n),s=.856,c=.134,l=Math.abs(o)>s?Math.sign(o)*(s+c*(1-Math.exp(-(Math.abs(o)-s)/c))):o;return this.end(e,l,(n-a)/(this.belt(i)-a),r)}glassEnd(e,t){let{nose:n,brow:r,back:i,rail:a}=this.glass;return e<0?I(n,r,t)-.125*t*(1-t):I(i,a,t)+(this.van?.006:this.pickup?.022:.117)*t*(1-t)}upperLine(e){return this.m.roof-[.057,.052,.072,.061][this.kind]-(this.van?.027:this.taxi?.111:.071)*(2*e-1)**2}sideGlass(e,t,n,r=0){let i=I(this.glassEnd(-1,n),this.glassEnd(1,n),t),a=I(this.belt(I(this.glass.nose,this.glass.back,t))+.001,this.upperLine(t),n);return[e*(I(this.w-(this.van?.049:this.pickup?.059:.082)-.037*(2*t-1)**2,this.w-this.glass.inset-.075*(2*t-1)**2,n)+(this.van?.046:.084)*n*(1-n)+r),a,i]}screen(e,t,n,r=0){let[i,a,o]=this.sideGlass(1,e<0?0:1,n),s=1-t*t,c=e<0?.098-.021*n:this.pickup?.033:.079;return[t*i,a+s*I(e<0?-.031:-.008,.047,n),o+e*(s*c+r)]}wash(e){let[t,n,r]=this.screen(e,1,0),[,i,a]=this.screen(e,1,1),o=Math.atan2(a-r,i-n),s=Math.cos(o),c=e<0;return{tilt:o,cos:s,origin:c?n+.021*s-.013:this.screen(e,0,.087)[1],left:c?-.173*t:0,right:c?.692*t:0,reach:c?.737*t:.408}}roof(e,t){let[n,r,i]=this.sideGlass(1,t,1),a=(t-.5)**2*4,o=this.m.roof-.023-.025*a,s=I(this.screen(-1,e,1)[2]-this.glass.brow,this.screen(1,e,1)[2]-this.glass.rail,t),c=R(.32,0,t)+R(.68,1,t),l=(1-e*e)*c,u=I(o,r+.047,c);return[n*e,I(u,r,.43*e*e+.57*e**6)-.008*l*e*e,i+s*c]}},U=v.map((e,t)=>new at(e,t));function ot(e,t){let n=U[e],[r,i,a]=n.screen(t,1,0),[o,s,c]=n.screen(t,1,1);return`vec4(`+[Math.atan2(c-a,s-i),s-i,r,o].map(e=>e.toFixed(8)).join(`,`)+`)`}var st=U.map(e=>ot(e.kind,-1)).join(`, `),[,ct,lt]=U[0].screen(1,1,0),ut=`
  uniform vec3 weather; // storm, night, elapsed time

  uniform sampler2D district;
  uniform float districtGain;
  vec3 streetLight(vec3 p,vec3 ray,float blur,vec3 environment) {
    if(districtGain<.01)return environment;
    vec3 delta=cameraPosition-p;
    float d2=dot(delta,delta);
    if(d2>784.)return environment;
    float weight=districtGain*(1.-smoothstep(81.,784.,d2));
    vec3 dir=ray/max(.32,max(abs(ray.x),abs(ray.z)));
    vec3 q=p+dir*9.25;
    vec4 block=texture2D(district,.5+q.xz/384.);
    float street=texture2D(district,.5+p.xz/384.).a;
    float wall=smoothstep(.0,3.5,63.75*block.r-max(.0,q.y))*smoothstep(-.7,.64,q.y);
    float night=weather.y;
    float awning=1.-smoothstep(3.41,4.43,q.y);
    float edge=(q.x+q.z)*1.858+4.91*block.g;
    float column=smoothstep(-.98,-.58,cos(edge));
    float floorLine=smoothstep(-.62,-.21,cos(q.y*1.86-1.47));
    float pane=column*mix(floorLine,1.,awning);
    vec3 wallColor=mix(vec3(.089,.213,.242),vec3(.43,.281,.119),block.g);
    vec3 lit=mix(vec3(.418,.701,.817),vec3(1.31,.789,.306),smoothstep(.13,.46,block.g));
    float shop=awning*block.b;
    vec3 building=wallColor*mix(.73,.17,night);
    building+=lit*mix(pane,.49,blur)*(.098+.031*night+shop*(.11+.48*night));
    vec3 result=mix(environment,building,wall*weight*(.78-.29*blur));
    // Soft streetlight anchored to real poles. The bright part moves over
    // the clear coat as the angle changes, without lighting every car.
    float lamp=pow(max(ray.y,0.),4.)*.78+.13;
    result+=vec3(1.,.584,.219)*lamp*street*weight*(.046+.69*night);
    return result;
  }

  // Low-frequency reflection of the waterfront. World-space projection lets
  // highlights slide along the flanks when a car or the observer moves.
  vec3 waterfront(vec3 p,vec3 r,float blur) {
    float wet=weather.x,night=weather.y;
    vec2 q=p.xz+r.xz*(11./max(.36,max(abs(r.x),abs(r.z))));
    float a=q.x*.741+q.y*.671;
    float t=p.y*.143+r.y*2.;
    float h=.59+.17*sin(.389*a)+.12*(1.-blur*.64)*sin(.79*a)+.07*sin(.042*a);
    float warm=clamp(.5-.39*r.x-.35*r.z,0.,1.);
    vec3 horizon=mix(vec3(.39,.68,.90),vec3(1.58,1.01,.52),warm);
    horizon=mix(horizon,vec3(.25,.366,.43),wet);
    horizon=mix(horizon,vec3(.045,.116,.218),night);
    vec3 sky=mix(horizon,horizon*vec3(.19,.43,.69),smoothstep(.04,1.,r.y));
    float panes=smoothstep(.44,.91,sin(2.67*a))*smoothstep(.18,.5,sin(t*26.));
    vec3 block=vec3(.12,.15,.18)*(.56+.41*(1.-.58*blur)*cos(1.14*a));
    block+=vec3(.35,.192,.074)*mix(panes,.11,blur)*(.13+night);
    vec3 road=vec3(.055,.067,.084)*(.91+wet*.33);
    float width=.169+blur*.26;
    vec3 environment=mix(road,mix(block,sky,smoothstep(h-width,h+width,t)),smoothstep(-.42,.07,t));
    return streetLight(p,r,blur,environment);
  }
  vec3 port(vec3 p,vec3 r) {
    return waterfront(p,r,0.);
  }
`,dt=`
  uniform float lighting;
  float stamp(vec2 p,vec2 a,vec2 b) {
    vec2 q=b-a;
    return length(p-a-q*clamp(dot(p-a,q)/dot(q,q),0.,1.));
  }
  vec3 registration(vec3 point) {
    vec2 p=point.xy;
    if(p.y>.031) {
      float star=1.-smoothstep(.004,.006,length(vec2(abs(p.x)-.183,p.y-.047)));
      return mix(vec3(.012,.104,.227),vec3(.94,.77,.19),star);
    }
    float tag=p.x/.048+3.5;
    int i=int(floor(tag));
    vec3 base=vec3(.86,.843,.746);
    if(i<0 || i>6)return base;
    int segments=0;
    if(i==0)segments=115;
    else if(i==1)segments=119;
    else if(i==2)segments=64;
    else{
      int digit=int(mod(floor(floor(point.z+.5)/pow(10.,float(6-i))+.0001),10.));
      segments=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
        digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
    }
    vec2 uv=vec2(fract(tag)-.5,(p.y+.016)/.069);
    vec2 a=vec2(-.27,.431),b=vec2(.27,.431);
    vec2 c=vec2(-.27,0.),d=vec2(.27,0.);
    float z=1.;
    if((segments&1)!=0)z=min(z,stamp(uv,a,b));
    if((segments&2)!=0)z=min(z,stamp(uv,b,d));
    if((segments&4)!=0)z=min(z,stamp(uv,d,-a));
    if((segments&8)!=0)z=min(z,stamp(uv,-b,-a));
    if((segments&16)!=0)z=min(z,stamp(uv,c,-b));
    if((segments&32)!=0)z=min(z,stamp(uv,a,c));
    if((segments&64)!=0)z=min(z,stamp(uv,c,d));
    return mix(vec3(.011,.019,.026),base,smoothstep(.055,.102,z));
  }
`,en=`
  attribute vec4 stance;
  mat2 spin(float a) {
    float s=sin(a),c=cos(a);
    return mat2(c,s,-s,c);
  }
  vec3 lean(vec3 p) {
    p.xy=spin(stance.y)*p.xy;
    p.yz=spin(-stance.z)*p.yz;
    return p;
  }
  vec3 spring(vec3 p) {
    return lean(p-vec3(0.,.38,0.))+vec3(0.,.38+stance.x,0.);
  }
`,tn=`
  float bladeClock(bool rear,float phase) {
    float rate=(rear?3.81:7.14)*(.917+.147*fract(phase*2.1));
    return weather.z*rate+phase;
  }
  float bladeAngle(bool rear,float phase) {
    return (rear?1.298:.661)*weather.x*(1.-cos(bladeClock(rear,phase)));
  }
`,nn=en+`
  // The four profiles are constant for all instances. Follow the bow of
  // the curved windscreen at every blade station, including a full sweep.
  const mat4 windshield=mat4(${st});
  const vec4 hatchGlass=${ot(0,1)};
  attribute vec4 feature;
  attribute vec4 enamel;
  attribute vec4 motion;
  attribute vec4 damageState;
  uniform vec3 weather;
  ${tn}
  vec3 drive(inout vec3 objectNormal) {
    vec3 point=position;
    float joint=floor(feature.x/16.);
    if(joint==1. || joint==5.) {
      point-=feature.yzw;
      if(joint==1.) {
        point.yz=spin(-motion.x)*point.yz;
        objectNormal.yz=spin(-motion.x)*objectNormal.yz;
      }
      if(feature.w < 0.) {
        point.xz=spin(.317*motion.y)*point.xz;
        objectNormal.xz=spin(.317*motion.y)*objectNormal.xz;
      }
      point+=feature.yzw;
      point.y-=.018;
    } else {
      if(joint>1.) {
        point-=feature.yzw;
        if(joint==2.) {
          float glance=.37*motion.y+.032*sin(weather.z*1.28+enamel.w*.37);
          point.xz=spin(glance)*point.xz;
          objectNormal.xz=spin(glance)*objectNormal.xz;
        } else {
          bool rear=joint==4. && feature.w>0.;
          float tilt=rear ? hatchGlass.x : joint==4. ? windshield[int(stance.w)].x : -.415;
          float sweep=joint==4. ? (rear?-1.:1.)*bladeAngle(rear,mod(enamel.w,997.)*(6.28318530718/997.)) : .59*motion.y;
          if(joint==3.) sweep*=1.-smoothstep(.11,.23,abs(point.z));
          point.yz=spin(-tilt)*point.yz;
          point.xy=spin(-sweep)*point.xy;
          point.yz=spin(tilt)*point.yz;
          objectNormal.yz=spin(-tilt)*objectNormal.yz;
          objectNormal.xy=spin(-sweep)*objectNormal.xy;
          objectNormal.yz=spin(tilt)*objectNormal.yz;
        }
        point+=feature.yzw;
        if(joint==4.) {
          bool rear=feature.w>0.;
          vec4 profile=rear ? hatchGlass : windshield[int(stance.w)];
          float slope=tan(profile.x);
          float localY=rear ? point.y-${ct.toFixed(8)} : point.y-feature.z+.021*cos(profile.x)-.013;
          float z0=rear ? ${lt.toFixed(8)} : feature.w-.021*sin(profile.x)+.098;
          float offset=point.z-feature.w-(point.y-feature.z)*slope;
          float v=localY/profile.y;
          float curve=0.;
          for(int j=0;j<2;j++) {
            float u=point.x/(mix(profile.z,profile.w,v)+.084*v*(1.-v));
            curve=1.-u*u;
            v=(localY+(rear?.008:.031)*curve)/(profile.y+(rear?.055:.078)*curve);
          }
          float bow=rear ? .117*v*(1.-v)+.079*curve+.009 : -.125*v*(1.-v)-curve*(.098-.021*v)-.009;
          point.z=z0+v*profile.y*slope+bow+offset;
        }
      }
      if(damageState.x>.0){
        vec2 offset=point.xz-vec2(damageState.y*.82,-damageState.z*2.);
        float crease=.7+.3*sin(dot(position,vec3(11.,13.,7.)));
        float dent=(.21*exp(-dot(offset,offset)*1.54)+.094*step(1.1,damageState.x))*crease*damageState.x;
        point.xz-=sign(point.xz)*dent;
        point.y-=dent*(.78+.4*sin(point.z*7.));
      }
      point=spring(point);
      objectNormal=lean(objectNormal);
    }
    return point;
  }
`;function rn(e,t,n){let r=new l({vertexColors:!0,side:2,metalness:.095,roughness:.47}),i=le();return r.addEventListener(`dispose`,()=>i?.dispose()),r.customProgramCacheKey=()=>`linha-viva-traffic-coat-4`,r.onBeforeCompile=r=>{r.uniforms.lighting=e,r.uniforms.fleetSheet={value:i},r.uniforms.district=n.map,r.uniforms.districtGain=n.strength,r.uniforms.weather=t,r.vertexShader=nn+`
      varying vec3 lamps;
      varying vec3 portPosition;
      varying float wear;
      varying vec3 badge;
      varying vec4 local;
    attribute vec4 edition; uniform float lighting;
`+r.vertexShader.replace(`#include <beginnormal_vertex>`,`
        #include <beginnormal_vertex>
        vec3 point=drive(objectNormal);
        float joint=floor(feature.x/16.);
        float id=floor(mod(feature.x,16.));
        float tag=fract(feature.x)*8.;
        badge=vec3(stance.w,edition.w,enamel.w);
        local=vec4(position,id);
        lamps=vColor.rgb*.035;
        if(id==1.) {
          vColor.rgb*=(tag==1. ? edition.rgb : enamel.rgb);
          lamps=vColor.rgb*.092;
        } else if(id==2.) {
          vColor.rgb=vec3(.95,.87,.65);
          lamps=vec3(1.,.92,.734)*(.29+lighting*7.8);
        } else if(id==3.) {
          vColor.rgb=vec3(.49,.018,.013);
          lamps=vec3(1.,.02,.009)*(.18+.66*lighting+2.41*motion.z);
        } else if(id==4.) {
          vColor.rgb=vec3(.87,.23,.024);
          if(position.x>0.) lamps=vec3(3.72,.964,.043)*motion.w;
        } else if(id==5.) {
          vColor.rgb=vec3(.034,.072,.097)+enamel.rgb*.41;
          lamps=.155*vColor.rgb;
        } else if(id==8.) {
          lamps=vec3(.006,.006,.008);
        } else if(id==9.) {
          lamps=vec3(.8,1.,1.15)*(.47+lighting*2.);
        } else if(id==11.) {
          local.xyz=vec3((position.x-feature.y)*feature.w,position.y-feature.z,enamel.w);
          lamps=vec3(.0);
        } else if(id==15.) {
          lamps=vec3(1.,.45,.079)*(.12+2.49*lighting);
        }
        if(tag>=2.){
          float style=edition.w;
          if(tag==2.)vColor.rgb*=style==0. ? vec3(.76,.88,1.) :
            style==1. ? vec3(1.66,1.12,.69) : style==2. ? vec3(.72,.59,.65) : vec3(.88,1.21,1.08);
          if(tag==3.) {
            vec3 fabric=style==0. ? vec3(.061,.219,.271) : style==1. ? vec3(.53,.116,.037) :
              style==2. ? vec3(.79,.796,.742) : vec3(.039,.082,.147);
            vColor.rgb=mix(vColor.rgb,fabric,.86);
          }
          if(tag==4.)vColor.rgb=style==0. ? vec3(.614,.102,.014) :
            style==1. ? vec3(.029,.217,.263) : style==2. ? vec3(.821,.562,.134) : vec3(.216,.049,.031);
          if(tag==5.)vColor.rgb*=style==0. ? vec3(1.) :
            style==1. ? vec3(.316,1.013,1.623) : style==2. ? vec3(1.321,1.142,.969) : vec3(.82,.503,.668);
          lamps=vColor.rgb*.039;
        }
        if(joint==1.) {
          vec3 q=position-feature.yzw;
          local.xyz=vec3(q.x,q.yz/feature.z);
        }
        if(joint==2. || joint==3.) {
          float light=max(.0,dot(objectNormal,vec3(-.34,.69,-.537)));
          lamps+=vColor.rgb*(.111+.152*light);
        }
        wear=damageState.x;
        portPosition=(instanceMatrix*vec4(point,1.)).xyz;
      `).replace(`#include <begin_vertex>`,`vec3 transformed=point;`),r.fragmentShader=ut+dt+ue+`
      varying vec3 lamps;
      varying vec3 portPosition;
      varying float wear;
      varying vec3 badge;
      varying vec4 local;
    `+r.fragmentShader.replace(`#include <roughnessmap_fragment>`,`
        #include <roughnessmap_fragment>
        float surface=local.w;
        bool enamelled=abs(surface-1.)<.1;
        float vinyl=0.;
        bool windowPane=abs(surface-6.)<.1;
        bool alloy=abs(surface-7.)<.1;
        bool tyre=abs(surface-8.)<.1;
        bool piano=abs(surface-13.)<.1;
        bool lens=abs(surface-12.)<.1;
        bool steel=abs(surface-14.)<.1;
        if(enamelled) {
          diffuseColor.rgb=livery(diffuseColor.rgb,local.xyz,badge,vinyl);
          roughnessFactor=.261-weather.x*.087+.186*vinyl;
          diffuseColor.rgb*=mix(.62,1.,smoothstep(.21,.67,local.y));
        } else if(windowPane) {
          roughnessFactor=.127;
        } else if(alloy) {
          roughnessFactor=.229;
        } else if(steel) {
          roughnessFactor=.348-weather.x*.072;
        } else if(piano || lens) {
          roughnessFactor=.17-weather.x*.052;
        } else if(abs(surface-11.)<.1) {
          diffuseColor.rgb=registration(local.xyz);
          totalEmissiveRadiance+=diffuseColor.rgb*(.08+lighting*.21);
          roughnessFactor=.266;
        } else if(tyre) {
          roughnessFactor=.76-weather.x*.19;
          float radial=length(local.yz);
          float angle=atan(local.z,local.y);
          float grooves=1.-smoothstep(.09,.27,abs(sin(local.x*84.+.27)));
          float blocks=smoothstep(.54,.97,sin(angle*55.+abs(local.x)*57.));
          float sipes=smoothstep(.84,.99,cos(angle*102.-abs(local.x)*84.));
          float nearby=1.-smoothstep(3.,10.,length(vViewPosition));
          float tread=1.-smoothstep(.066,.086,abs(local.x));
          diffuseColor.rgb*=1.-nearby*tread*clamp(grooves*.62+blocks*.44+sipes*.27,.0,.95);
          float curb=1.-smoothstep(.007,.025,abs(radial-.952));
          diffuseColor.rgb+=nearby*curb*.012;
          float bead=1.-smoothstep(.002,.009,abs(radial-.89));
          float sidewall=smoothstep(.46,.9,sin(angle*96.))*smoothstep(.37,.64,cos(angle*3.))*
            (1.-smoothstep(.014,.029,abs(radial-.776)));
          float sidePatch=smoothstep(.56,.63,cos(angle*6.))*(1.-smoothstep(.011,.024,abs(radial-.83)));
          float emboss=sidePatch*step(.17,sin(angle*132.));
          totalEmissiveRadiance+=nearby*(1.-tread)*vec3(.019)*(.31+sidewall+.91*bead+.48*emboss);
        }
      `).replace(`#include <metalnessmap_fragment>`,`
        #include <metalnessmap_fragment>
        if(enamelled) metalnessFactor=.308-.255*vinyl;
        if(alloy) metalnessFactor=.727;
        if(steel) metalnessFactor=.587;
        if(lens) metalnessFactor=.373;
        if(tyre) metalnessFactor=.012;
      `).replace(`#include <normal_fragment_maps>`,`
        #include <normal_fragment_maps>
        // Droplets are attached to the moving panel in model space.
        if(enamelled || piano) {
          float closePaint=1.-smoothstep(2.,10.,length(vViewPosition));
          if(closePaint>0.) {
            vec2 p=local.xz+local.y*vec2(.68,-.91);
            float flake=fract(sin(dot(floor(p*462.),vec2(21.675,39.28)))*6851.119);
            roughnessFactor+=.026*closePaint*(flake-.5);
            float wet=weather.x*closePaint;
            if(wet>.02) {
              vec2 grid=p*123.;
              vec2 cell=floor(grid);
              float pick=fract(sin(dot(cell,vec2(21.675,39.28)))*6851.119);
              vec2 d=fract(grid)-.5;
              float drop=wet*smoothstep(.64,.97,pick)*(1.-smoothstep(.083,.309,length(d)));
              normal=normalize(normal+vec3(d*drop,0.));
              roughnessFactor-=.061*drop;
            }
          }
        }
      `).replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
totalEmissiveRadiance+=mix(lamps,diffuseColor.rgb*.046,vinyl);`).replace(`#include <opaque_fragment>`,`
        if(enamelled || windowPane || alloy || piano || lens || steel) {
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 eye=normalize(cameraPosition-portPosition);
          vec3 r=reflect(-eye,n);
          float f=pow(1.-clamp(dot(n,eye),0.,1.),3.);
          float amount=enamelled ? .093+.32*f+.078*weather.x : windowPane ? .153+.189*f :
            piano ? .117+.27*f : steel ? .162+.18*f : .276+.23*f;
          vec3 sheen=port(portPosition,r)*(1.-.84*vinyl);
          outgoingLight+=sheen*amount;
          if(enamelled || piano) {
            float strip=1.-smoothstep(.021,.19,abs(r.y-.27));
            outgoingLight+=strip*(.091+.224*f)*sheen;
          }
        }
        vec3 panel=local.xyz;
        bool pane=windowPane;
        ${g}
        #include <opaque_fragment>
      `)},r}var W=1448997,G=2634300,K=0xf0e8d7,q=16777217,an=33554432,on=50331648,sn=67108864,J=83886080,cn=[0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,2704474,0xb8c4c7,3158330,0xe9f9ff,1580582,0xf3f1e4,3494508,1384493,7504525,0xffc260],ln=class{xyz=[];pigment=[];channels=[];indices=[];tint=new s;lastColor=-1;pivot=[0,0,0];joint=0;point(e,t){this.xyz.push(e[0],e[1],e[2]);let n=t>>>24;t&=0xffffff,this.channels.push(this.joint*16+(t<cn.length?t:0)+n*.125,this.pivot[0],this.pivot[1],this.pivot[2]),this.lastColor!==t&&(this.tint.set(cn[t]??t),this.lastColor=t),this.pigment.push(this.tint.r,this.tint.g,this.tint.b)}fixed(){this.joint=0,this.pivot=[0,0,0]}surface(e,t,n,r,i=!1,a=!1){let o=this.xyz.length/3,s=i?t:t+1;for(let c=0;c<=n;c++)for(let n=0;n<s;n++){if(this.point(r(n,c),typeof e==`number`?e:e(n,c)),c===0||!i&&n===t)continue;let l=o+c*s+n,u=o+c*s+(n+1)%s;a?this.indices.push(l,u-s,l-s,u,u-s,l):this.indices.push(l-s,u-s,l,l,u-s,u)}}rounded(e,t,n=3,r=0){let i=(n+1)*4,a=(e,i)=>{let[a,o,s,c,l]=t[i],u=Math.floor(e/(n+1)),d=(u+e%(n+1)/n-1)*Math.PI/2;return[r+(u<2?o-l:l-o)+l*Math.cos(d),a,(u===0||u===3?s+l:c-l)+l*Math.sin(d)]};this.surface(e,i,t.length-1,a,!0,!0),this.face(e,Array.from({length:i},(e,t)=>a(t,0))),this.face(e,Array.from({length:i},(e,n)=>a(i-n-1,t.length-1)))}face(e,t){let n=this.xyz.length/3;for(let r=0;r<t.length;r++)this.point(t[r],e),r>1&&this.indices.push(n,n+r-1,n+r)}box(e,t,n,r,i,a,o){let s=t-i/2,c=t+i/2,l=r-o/2,u=r+o/2,d=n+a/2,f=n-a/2;this.face(e,[[s,f,l],[s,d,l],[c,d,l],[c,f,l]]),this.face(e,[[s,f,u],[c,f,u],[c,d,u],[s,d,u]]),this.face(e,[[s,f,l],[s,f,u],[s,d,u],[s,d,l]]),this.face(e,[[c,f,l],[c,d,l],[c,d,u],[c,f,u]]),this.face(e,[[s,d,l],[s,d,u],[c,d,u],[c,d,l]]),this.face(e,[[s,f,l],[c,f,l],[c,f,u],[s,f,u]])}hull(e,t){let n=[];for(let[r,i,a,o,s]of t){let t=[[-i+s,r,a],[i-s,r,a],[i,r,a+s],[i,r,o-s],[i-s,r,o],[-i+s,r,o],[-i,r,o-s],[-i,r,a+s]];if(n.length)for(let r=0;r<t.length;r++){let i=(r+1)%t.length;this.face(e,[n[r],t[r],t[i],n[i]])}else this.face(e,t);n=t}this.face(e,n.reverse())}loft(e,t,n,r,i=8){let a=(e,a)=>{let[o,s,c,l]=r[a],u=2*Math.PI*e/i;return[t+Math.sin(u)*s,o,n+l-Math.cos(u)*c]};this.surface(e,i,r.length-1,a,!0,!0),this.face(e,Array.from({length:i},(e,t)=>a(t,0))),this.face(e,Array.from({length:i},(e,t)=>a(i-t-1,r.length-1)))}rod(e,t,n,r,a=6,o=!0){let s=new i(...n).sub(new i(...t)).normalize(),c=new i(0,1,0);Math.abs(s.y)>.96&&c.set(1,0,0);let l=new i().crossVectors(s,c).normalize();c.crossVectors(l,s).normalize();let u=[],d=[];for(let e=0;e<a;e++){let i=e*2*Math.PI/a,o=r*Math.sin(i),s=r*Math.cos(i),f=c.x*s+l.x*o,p=c.y*s+l.y*o,m=c.z*s+l.z*o;u.push([t[0]+f,t[1]+p,t[2]+m]),d.push([n[0]+f,n[1]+p,n[2]+m])}for(let t=0;t<a;t++){let n=(t+1)%a;this.face(e,[u[t],u[n],d[n],d[t]])}o&&(this.face(e,u.reverse()),this.face(e,d))}finish(){let e=new f;return e.setAttribute(`position`,new t(this.xyz,3)),e.setAttribute(`color`,new t(this.pigment,3)),e.setAttribute(`feature`,new t(this.channels,4)),e.setIndex(this.indices),e.computeVertexNormals(),e}},un=U.map(e=>{let{left:t,right:n,origin:r,cos:i}=e.wash(-1);return`vec4(`+[t,n,r,i].map(e=>e.toFixed(8)).join(`,`)+`)`}).join(`, `),dn=U.map(e=>e.wash(-1).reach.toFixed(8)).join(`, `),Y=U[0].wash(1);function er(e){let n=new ln,r=[];for(let t of[0,1,2,3]){let i=t<2?16:18;n.surface(0,i,8,(n,a)=>{let o=n/i,s=a/8;return r.push(o,s,t),t<2?e.screen(t===0?-1:1,2*o-1,s):e.sideGlass(t===2?-1:1,o,s)},!1,t===0||t===3)}let i=n.finish();return i.setAttribute(`panel`,new t(r,3)),i.deleteAttribute(`color`),i.deleteAttribute(`feature`),i}function tr(e,t,n){let i=er(U[0]);for(let e=1;e<U.length;e++){let t=er(U[e]);i.setAttribute(`p`+e,t.getAttribute(`position`)),i.setAttribute(`n`+e,t.getAttribute(`normal`))}let a=new r(new Float32Array(e*4),4),o=new r(new Float32Array(e*4),4);i.setAttribute(`widths`,a),i.setAttribute(`stance`,o);let s={value:0},l=new c({transparent:!0,depthWrite:!1,side:2,forceSinglePass:!0,uniforms:{weather:t,calm:s,district:n.map,districtGain:n.strength},vertexShader:en+`
      uniform vec3 weather;
      ${tn}
      const mat4 sectors=mat4(${un});
      const vec4 reach=vec4(${dn});
      attribute vec4 widths;
      attribute vec3 p1,p2,p3,n1,n2,n3,panel;
      varying vec3 world,orientation,frame;
      varying vec3 coord;
      varying vec4 wash;
      varying vec2 clock;
      void main() {
        vec3 p=position,n=normal;
        if(widths.x==1.) {p=p1;n=n1;}
        if(widths.x==2.) {p=p2;n=n2;}
        if(widths.x==3.) {p=p3;n=n3;}
        frame=panel;
        // Rear quarter glass is smoke tinted. Front doors remain clear.
        float tint=panel.z==0.?0.:panel.z==1.?widths.z:
          widths.w*smoothstep(widths.y-.023,widths.y+.023,panel.x);
        coord=vec3(panel.z<1.5?p.x:p.z,p.y,tint);
        wash=vec4(0.);
        clock=vec2(stance.w,0.);
        if(weather.x>.02) {
          if(panel.z==0.) {
            vec4 sector=sectors[int(widths.x)];
            wash=vec4(sector.xy-p.xx,(p.y-sector.z)/sector.w,reach[int(widths.x)]);
            clock.y=mod(bladeClock(false,stance.w),6.2831853);
          } else if(panel.z==1.&&widths.x==0.) {
            wash=vec4(p.xx,(p.y-${Y.origin.toFixed(8)})/${Y.cos.toFixed(8)},${Y.reach});
            clock.y=mod(bladeClock(true,stance.w),6.2831853);
          }
        }
        world=(instanceMatrix*vec4(spring(p),1.)).xyz;
        orientation=mat3(instanceMatrix)*lean(n);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,fragmentShader:ut+`
      varying vec3 world,orientation,frame;
      varying vec3 coord;
      varying vec4 wash;
      varying vec2 clock;
      uniform float calm;
      float swept(vec2 q) {
        float radius=length(q);
        float arc=(frame.z<.5?1.322:2.596)*weather.x;
        float angle=acos(clamp(q.x/max(radius,.001),-1.,1.))-.164;
        float sector=smoothstep(.028,.069,q.y)*(1.-smoothstep(arc-.018,arc+.04,angle));
        float pressure=1.-smoothstep(wash.w-.01,wash.w+.009,radius);
        // Invert the blade's cosine trajectory. Count the time since the
        // last crossing on either stroke, including a wrap at rest.
        float pass=acos(clamp(1.-2.*angle/max(.003,arc),-1.,1.));
        float a=clock.y;
        float age=a<pass?a+pass:a<6.2831853-pass?a-pass:a+pass-6.2831853;
        float returnWet=smoothstep(.05,4.1,age);
        return sector*pressure*mix(.985-.67*returnWet,.8,calm);
      }
      vec3 bead(vec2 uv,float velocity){
        vec3 cell=fract(floor(uv).xyx*vec3(.178,.193,.229)+clock.x);
        cell+=dot(cell,cell.yxz+31.26);
        vec3 rand3=fract((cell.xxy+cell.yzz)*cell.zyx);
        float life=fract(rand3.x+velocity*(1.-calm)*weather.z*(.31+.29*rand3.z));
        float size=smoothstep(.03,.27,life)*(1.-smoothstep(.84,1.,life));
        vec2 d=fract(uv)-.21-.58*rand3.xy;
        d.y+=.17*(life*life-.4);
        d.x-=d.y*(frame.z<1.5?.08*sign(coord.x):.28);
        d.y*=.82-.29*life;
        float radius=(.047+.101*rand3.y)*size;
        float body=(1.-smoothstep(.68,1.12,length(d)/max(.001,radius)))*smoothstep(.34,.87,rand3.z);
        float gleam=smoothstep(-.023,.093,d.y-.56*d.x);
        float trace=(1.-smoothstep(.005,.028,abs(d.x)))*smoothstep(.008,.076,d.y)*
          (1.-smoothstep(.09,.28,d.y))*life*size*step(.86,rand3.z);
        return vec3(3.*body*d,body*(.23+.86*gleam)+trace*.33);
      }
      void main() {
        vec3 eye=normalize(cameraPosition-world);
        vec3 n=normalize(orientation);
        vec3 r=reflect(-eye,n);
        float fresnel=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
        float border=min(min(frame.x,1.-frame.x),min(frame.y,1.-frame.y)*.41);
        float seal=1.-smoothstep(.002,.021,border);
        float frit=frame.z<.5?.58*smoothstep(.74,.975,frame.y):0.;
        float tint=clamp(coord.z+frit,0.,1.);
        vec3 shade=mix(vec3(.012,.035,.05),vec3(.002,.011,.025),weather.y);
        float distanceToEye=length(cameraPosition-world);
        float wet=weather.x*(1.-smoothstep(3.,13.,distanceToEye));
        // The same world-space projection and parallax as the clear coat.
        // A tinted rear window and rain suppress high frequencies gradually.
        float blur=clamp(.128+.37*tint+.31*weather.x+.21*smoothstep(8.,29.,distanceToEye),.0,.96);
        vec3 reflected=waterfront(world,r,blur);
        float droplet=0.;
        if(wet>.02) {
          vec2 uv=coord.xy+clock.x*vec2(.13,.18);
          vec3 drops=bead(uv*vec2(47.,39.),.59)+.57*bead(uv*vec2(116.,98.),.92);
          float film=wet;
          if(wash.w>0.)film*=1.-max(swept(wash.xz),swept(wash.yz));
          droplet=film*drops.z;
          reflected+=film*vec3(.38,.54,.68)*(drops.y-.54*drops.x);
        }
        float alpha=.215+.48*fresnel+.115*wet+.19*droplet+.386*tint;
        vec3 color=shade+reflected*(.38+.31*fresnel-.085*tint)+droplet*.273;
        // Rear heater filaments are sub-millimetre copper ribbons. Fade
        // them with projected width before individual wires can shimmer.
        float wire=abs(fract(10.*frame.y)-.5);
        float pixel=max(.0001,fwidth(frame.y)*10.);
        float conductor=1.-smoothstep(.0,.008+pixel,wire);
        conductor*=.008/(.008+pixel);
        conductor*=smoothstep(.036,.084,border)*(1.-smoothstep(3.,11.,distanceToEye));
        if(abs(frame.z-1.)<.1)color=mix(color,vec3(.201,.101,.049),conductor*.69);
        color=mix(color,vec3(.004,.01,.021),seal*.92);
        // Two panes in the ray must still reveal the seats through the car.
        if(!gl_FrontFacing){color*=.43;alpha=.39+.27*tint;}
        gl_FragColor=vec4(color,clamp(alpha+.69*seal,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `}),u=new h(i,l,e);return u.name=`Vidros panorâmicos`,u.frustumCulled=!1,{mesh:u,add(e,t,n,r,i,s){let c=u.count++,l=U[e],d=(l.glass.post-l.glass.nose)/(l.glass.back-l.glass.nose);a.setXYZW(c,e,d,l.hatch?.89:.65,l.pickup||l.van?0:l.hatch?.9:.66),o.setXYZW(c,n,r,i,s),u.setMatrixAt(c,t)},publish(e){s.value=+e,u.visible=!!u.count,u.visible&&(u.instanceMatrix.needsUpdate=a.needsUpdate=o.needsUpdate=!0)}}}var nr=class{s;p;end;a;detail;constructor(e,t,n,r,i){this.s=e,this.p=t,this.end=n,this.a=r,this.detail=i}at(e,t,n){return this.p.endAt(this.end,this.a*e,t,n)}bar(e,t,n,r,i,a,o=0,s=0,c=.08,l=0){let u=l||Math.ceil(r*(this.detail?19:8))+1,d=(e,c)=>{let l=t+e*r+s*(c-.5)*(t===0?e:1);return this.at(l,n+c*i+o*e,a)};if(!this.detail||!c||t===0){let t=this.detail?Math.min(7,Math.ceil(i/.035)):Math.ceil(i/.109);this.s.surface(e,u,t,(e,n)=>d(e/u,n/t),!1,this.a!==this.end)}else H(this.s,e,d,u,c,this.a!==this.end)}projector(e,t,n,r,i=!0){let{s:a,detail:o}=this,s=o?16:8,c=(i,a,o)=>{let c=2*Math.PI*i/s;return this.at(e+Math.cos(c)*n*a,t+Math.sin(c)*n*a,o+r)},l=(e,t,n,r,i)=>a.surface(e,s,1,(e,a)=>c(e,a?t:n,a?i:r),!0,this.a!==this.end);o&&(l(14,.83,1,0,.008),l(7,.74,.83,.008,.012),l(1450284,.66,.74,.012,.007),l(12,.5,.66,.007,.014)),a.face(i?2:K,Array.from({length:s},(e,t)=>c(t,o?.5:.78,.015))),o&&i&&(l(0xb6d3d7,.38,.47,.017,.018),this.bar(9,e-.29*n,t+.21*n,.37*n,.11*n,.018+r,.003,0,.11,3))}badge(e,t,n,r){let{s:i}=this,a=(i,a)=>this.at(e+i*n,t+a*n,r+.012*(1-i));i.face(7,[a(.025,.83),a(.947,-.25),a(.476,-.129),a(.025,.178)]),i.face(14,[a(.025,.178),a(.476,-.129),a(.064,-.66)]),i.face(7,[a(.025,-.09),a(.343,-.327),a(.048,-.81)])}light(e,t,n,r,i=0,a=0){this.bar(W,e-.012,t-.013,n+.024,r+.026,.012,i,a,.092),this.bar(14,e,t,n,r,.016,i,a,.096),this.bar(12,e+.004,t+.01,n-.008,r-.014,.02,i,a,.105),this.bar(1186856,e+.013,t+.018,n-.026,r-.031,.024,i,a,.109)}fog(e,t,n,r){this.bar(13,e,t,n,r,.014,.013,.008,.15),this.detail&&(this.bar(14,e+.014,t+.016,n-.028,r-.03,.019,.015,.008,.12),this.bar(W,e+.022,t+.027,n-.044,r-.047,.022,.012,.008,.13)),this.bar(2,e+.045,t+r*.47,n-.089,.018,.028,.009)}};function rr(e){let t=e.p.w;if(e.bar(13,0,.523,.47,.097,.009,.013,0,0),e.light(.311,.49,t-.366,.125,.054,.039),e.projector(.499,.58,.056,.029),e.bar(9,.344,.589,.35,.016,.045,.049,.007,.037),e.bar(9,.549,.547,.151,.011,.041,.016,.006),e.bar(4,t-.133,.597,.05,.036,.041,.003,.013),e.bar(W,0,.246,.453,.173,.016,0,-.116,0),e.detail){for(let t=0;t<3;t++)e.bar(14,0,.271+.048*t,.398-.026*t,.009,.021,0,0,0);for(let t=0;t<9;t++){let n=.038+t*.042;e.bar(3160644,n,.252,.008,t<7?.143:.107,.022,0,-.02,0,1)}e.bar(7,0,.232,.404,.017,.026,0,0,0),e.badge(0,.573,.069,.03)}e.fog(t-.295,.267,.204,.162),e.bar(G,t-.358,.214,.279,.039,.019,.032,.029)}function ir(e){let t=e.p.w;if(e.bar(7,0,.403,.372,.222,.015,.01,.138,0),e.bar(13,0,.417,.358,.197,.022,.01,.139,0),e.detail){for(let t=0;t<5;t++)e.bar(t%2?14:7,0,.43+t*.041,.288+t*.022,.012,.029,.008,.007,0);e.badge(0,.537,.081,.039)}e.light(.412,.498,t-.467,.117,.045,-.002);for(let t=0;t<2;t++)e.projector(.484+.126*t,.564+.015*t,.052,.026);e.bar(9,.447,.51,.273,.011,.044,.035),e.bar(9,.698,.553,.016,.076,.043,.017,.033),e.bar(4,t-.108,.556,.034,.083,.039,.007,.018),e.bar(13,0,.23,.609,.102,.015,.004,-.013,0),e.bar(7,0,.216,.659,.019,.021,.001,-.022,0),e.fog(t-.269,.239,.191,.115),e.detail&&e.bar(14,0,.26,.497,.011,.024,0,0,0)}function ar(e){let t=e.p.w;if(e.bar(1135974,0,.79,t-.076,.075,.007,.018,0,0),e.bar(0xffad30,0,.766,t-.083,.019,.009,.017,0,0),e.light(.417,.49,t-.464,.209,.056,.021),e.projector(.512,.598,.073,.027),e.projector(.669,.655,.054,.028,!1),e.bar(9,.455,.67,.318,.019,.044,.048),e.bar(4,t-.148,.577,.061,.101,.04,.012,.016),e.bar(13,0,.407,.366,.277,.016,.005,.059,0),e.detail){for(let t=0;t<5;t++)e.bar(t===4?7:14,0,.436+t*.054,.317+t*.009,.015,.024,.003,.006,0);e.badge(0,.603,.093,.036),e.bar(14,0,.335,.476,.016,.029,0,0,0)}e.bar(G,0,.24,t-.047,.15,.011,.024,0,0),e.bar(W,0,.273,.416,.105,.017,.016,.036,0),e.fog(t-.326,.289,.248,.117)}function or(e){let t=e.p.w;if(e.bar(G,0,.469,.464,.305,.015,.009,.076,0),e.bar(13,0,.481,.449,.271,.021,.016,.077,0),e.bar(14,0,.674,.483,.073,.03,.01,0,0),e.detail){for(let t=0;t<5;t++)e.bar(4740963,.044+t*.08,.493,.018,.172,.024,.007,.017,.024,2),e.bar(7,.05+t*.08,.494,.006,.165,.027,.002,.016,0,2);for(let t=0;t<3;t++)e.bar(15,.033+t*.137,.795,.042,.021,.026);e.badge(0,.662,.119,.04)}e.light(t-.356,.513,.316,.217,.025,.015),e.bar(9,t-.329,.701,.236,.021,.042,.013),e.bar(9,t-.334,.523,.246,.019,.041,.013),e.bar(9,t-.099,.548,.024,.168,.044,.002,.017),e.bar(4,t-.068,.565,.021,.13,.039,.011,.009,0);for(let n=0;n<2;n++)e.projector(t-.272+n*.118,.617+n*.01,.049,.031);if(e.bar(G,0,.313,t-.072,.146,.014,.011,0,0),e.bar(7,0,.265,.468,.135,.023,.025,.085,0),e.detail)for(let t=0;t<3;t++)e.bar(G,.082+t*.119,.29+t*.005,.058,.057,.03,0,.014);e.fog(t-.293,.334,.213,.107)}function sr(e){let{w:t,m:n,van:r,pickup:i,hatch:a,taxi:o,kind:s}=e.p,c=n.bonnet-.155,l=i?t-.249:r?t-.209:t-.482,u=i?c-.294:r?.457:c-.084,d=t-l-.037,f=i?.368:r?.231:o?.126:.15,p=i||r?.002:o?.041:.067;if(e.bar(13,l-.013,u-.009,d+.028,f+.021,.011,p,.004,.113),e.bar(7740203,l,u,d,f,.017,p,.005,.113),r||i){if(e.bar(3,l+.015,u+.016,.021,f-.031,.025,.002,.007),e.bar(3,l+.037,u+f-.055,d-.062,.031,.024,.003),e.bar(3,l+.025,u+.028,d-.059,.027,.024,.007),e.bar(4,t-.084,u+.051,.024,f-.111,.027,.009,.005),e.detail){e.bar(K,l+.047,u+.078,d-.112,.041,.024);for(let t=0;t<3;t++)e.bar(3,l+.046,u+f-.131+.024*t,d-.102,.011,.026)}}else if(e.bar(3,l+.019,u+.023,d-.088,.026,.026,p,.018),e.bar(3,l+.028,u+f-.046,d-.109,.023,.024,p,-.014),e.bar(4,t-.116,u+p+.034,.042,f-.062,.028,.013,.007),e.bar(13,0,u+.047,l+.018,.078,.013,0,0,0),a&&e.bar(3,0,u+.082,l+.049,.012,.021,0,0,0),o&&e.bar(7,0,u+.067,l+.04,.014,.022,0,0,0),e.detail){e.bar(K,l+.044,u+.064,.116,.014,.025,.017);for(let t=0;t<(a?3:5);t++){let n=l+.198+.032*t;e.bar(3,n,u+.075+t*.004,.015,.029,.025,.009,.011)}}let m=[.823,.764,1.007,.872][s];if(e.detail){e.bar(13,0,m-.054,.158,.047,.012,.004,-.017,0),e.bar(7,0,m-.024,.131,.014,.018,.003,0,0),r||e.badge(0,i?.708:u+.083,.056,.027);let n=i?t-.271:r?t-.224:t-.513,a=i||r?.386:.427;if(e.bar(3752267,n,a,.008,m-a,.009,.005,.011,0,1),e.bar(14,0,a,n,.009,.015,0,0,0),i)for(let t=0;t<4;t++)e.bar(3291970,.13+t*.075,.552,.039,.07,.012,0,.012)}let h=e.p.sill(e.p.edge);if(e.bar(G,0,h+.006,t-.074,r||i?.137:.096,.023,.017,.036,0),e.bar(3,t-.246,h+.107,.159,.027,.022,.007),e.detail){if(e.bar(14,0,h+.06,t-.119,.014,.024,.006,.004,0),!r)for(let t=0;t<3;t++)e.bar(W,.103+t*.148,h-.036,.026,.088,.016,.006,.019);(a||o)&&(e.bar(7,t-.331,.217,.166,.061,.029,.004,.023,.15),e.bar(1055264,t-.315,.226,.134,.042,.035,.004,.023,.15))}}function cr(e,t,n){let r=n<0?[.334,.361,.387,.42][t.kind]:[.437,.437,.473,.469][t.kind],i=t.endAt(n,0,r,.014)[2];e.box(W,0,r,i,.455,.154,.055),e.box(14,0,r,i+n*.029,.426,.143,.009);let a=(e,t,a=.038)=>[e,r+t,i+n*a];e.pivot=[0,r,n],e.face(11,[a(-.206,-.063),a(.206,-.063),a(.206,.063),a(-.206,.063)]),e.fixed();for(let t of[-1,1]){let o=t*.186;e.rod(7,a(o,.011),a(o,.011,.043),.005,6),e.box(1844527,o*.763,r+.078,i+n*.018,.053,.016,.032),n>0&&e.box(K,o*.763,r+.071,i+n*.036,.044,.006,.009)}}function lr(e,t,n){let r=[rr,ir,ar,or][t.kind];for(let i of[-1,1])r(new nr(e,t,-1,i,n)),sr(new nr(e,t,1,i,n));for(let r of[-1,1])n?cr(e,t,r):e.box(K,0,.412,t.endAt(r,0,.412,.025)[2],.414,.131,.032)}function ur(e,t,n,r,i){let{w:a,m:o,arch:s,pickup:c,van:l,hatch:u}=t,d=i?28:12,f=o.wheel,p=c?.041:l?.028:.017,m=s-(c?.035:.023),h=c||u?G:1,g=(e,t,i)=>{let o=e*Math.PI/d;return[n*(a+i),f+t*Math.sin(o),r-t*Math.cos(o)]},_=c?.057:.035;e.surface(h,d,3,(e,t)=>g(e,[s+p,s+.007,m+.007,m][t],[_-.014,_+.008,_+.004,_-.004][t]),!1,n<0),e.surface(1053723,d,1,(e,t)=>g(e,m,t?_-.004:-.231),!1,n<0);let v=Array.from({length:d+1},(e,t)=>g(t,m,-.231));if(e.face(658965,v),i&&(e.surface(1514532,d,1,(e,t)=>g(e,m+t*.006,_+.006),!1,n<0),c))for(let t=2;t<d;t+=4){let r=g(t,s-.015,_+.011);e.rod(0xabb5b7,r,[r[0]+n*.006,r[1],r[2]],.009,6)}for(let o of[-1,1]){let u=r+o*s,f=t.sill(u),v=(e,t)=>[n*(a+t),f,u+o*e],y=o>0?d:0;if(e.face(h,[g(y,s+p,_-.014),g(y,m,_-.004),v(m-s,_-.015),v(p,-.018)]),e.face(W,[g(y,m,_-.004),g(y,m,-.231),v(m-s,-.231),v(m-s,_-.015)]),i&&o===1&&(c||l)){let t=n*(a-.072);e.box(W,t,f-.006,u+.007,.166,.135,.018),e.box(3752007,t,f-.043,u+.018,.139,.009,.008)}}}function dr(e,t,n,r){let{edge:i,m:a,arch:o}=t,s=r?t.rows:[0,.14,.38,.68,.87,.966,1],c=[],l=r?28:12,u=(e,n,r)=>{for(let i=0;i<=r;i++){let a=I(e,n,i/r);c.push([a,t.sill(a)])}};u(-i,-a.axle-o-.009,r?4:1);for(let i of[-a.axle,a.axle]){for(let e=0;e<=l;e++){let t=e*Math.PI/l;c.push([i-o*Math.cos(t),a.wheel+o*Math.sin(t)])}i<0&&u(i+o+.009,-i-o-.009,r?20:6),ur(e,t,n,i,r)}u(a.axle+o+.009,i,r?4:1),e.surface(1,c.length-1,s.length-1,(e,r)=>{let[i,a]=c[e];return t.side(n,i,I(a,t.belt(i),s[r]))},!1,n>0);let d=a.axle-o-.035;if(e.surface(W,r?16:3,2,(e,i)=>{let a=I(-d,d,e/(r?16:3));return t.side(n,a,t.base+[.001,.049,.086][i],i===1?.013:.006)},!1,n>0),!r)return;let f=(e,r,i=.009)=>t.side(n,e,r,i);V(e,t.pickup?G:7,16,e=>f(I(-d+.04,d-.03,e),t.base+.063,.016),.007,[n,0,0],5);let p=t.pickup?.024:.014,m=-d+.078,h=(r,i,a,o,s,c)=>{e.surface(r,1,22,(e,n)=>{let r=n/22,l=o(r)+c*e;return f(l,I(i,t.belt(l)-a,r),s)},!1,n>0)},g=1449767;h(g,t.base+.079,.003,e=>m+.043*Math.cos(Math.PI*e)-.112*R(.76,1,e),.013,.009),h(g,t.base+.082,.004,e=>t.glass.post-.037*(1-e)+.023*Math.sin(e*3.14),.013,.011),t.pickup||h(g,t.base+.081,.009,e=>d-.138+.025*Math.sin(4*e)+.291*R(.48,1,e),.014,.011);let _=e=>I(m+.08,d-.124,e/20);e.surface(1,20,3,(e,n)=>{let r=_(e),i=e/20,a=t.base+.119+.035*i*i,o=(n===1?.011:.001)*Math.sin(Math.PI*i);return f(r,a+[0,.022,.036,.061][n],o+p*.24)},!1,n>0);let v=t.glass.post;for(let r of t.pickup?[v]:[v,t.van?.266:d-.047]){let i=r-.143,a=t.belt(i)-(t.van?.153:.114);H(e,2568248,(e,t)=>f(i+.208*(e-.5),a+.051*(t-.5),.009),6,.14,n>0),H(e,t.pickup?G:7,(e,t)=>f(i+.185*(e-.5),a+.026*(t-.5)+.004,.014+.018*(1-(2*e-1)**2)+.004*Math.sin(t*Math.PI)),8,.08,n>0),H(e,W,(e,t)=>f(i-.066+e*.013,a-.006+t*.012,.036),2,.19,n>0)}if(t.pickup){let r=a.axle-o;e.rounded(W,[[.163,.076,-r+.132,.493,.049],[.201,.081,-r+.076,.517,.059],[.231,.068,-r+.115,.49,.048]],3,n*(t.w+.024));for(let r=0;r<3;r++)e.box(7,n*(t.w+.019+.021*r),.236,-.195,.008,.008,1.23)}if(n>0&&!t.van){let n=a.axle+.247,r=t.belt(n)-.131;H(e,G,(e,t)=>f(n+.151*(e-.5),r+.124*(t-.5),.011),8,.2,!0),H(e,1,(e,t)=>f(n+.137*(e-.5),r+.11*(t-.5),.016),8,.2,!0)}if(t.van||t.pickup){let r=-a.axle+.058,i=t.belt(r)-.16;H(e,G,(e,t)=>f(r+.125*(e-.5),i+.05*(t-.5),.009),5,.21,n>0),H(e,4,(e,t)=>f(r+.106*(e-.5),i+.032*(t-.5),.017),5,.21,n>0)}}function ei(e,t,n){let{m:r,edge:i,w:a,glass:o}=t;for(let r of[-1,1]){let i=n?27:8;e.surface(1,i,2,(e,n)=>{let a=e/i,s=I(o.nose,o.back,a),c=B(t.side(r,s,t.belt(s)),t.sideGlass(r,a,0),n*.5);return c[1]+=n===1?.006:0,c},!1,r>0)}let s=(e,n,r,i=0)=>{let a=B(t.end(e,n,1),t.screen(e,n,0),r),o=1-n*n,s=Math.sin(r*Math.PI),c=Math.exp(-(((Math.abs(n)-I(.84,.719,r))/.091)**2)),l=t.pickup?.039:t.van?.024:.027;return a[1]+=s*(o*l+c*(t.pickup?.037:.022))+i,e===1&&t.van&&(a[1]-=.031*o),a};for(let r of[-1,1]){let a=n?32:12,c=n?10:4;e.surface(1,a,c,(e,t)=>s(r,Math.sin((e/a-.5)*Math.PI),t/c),!1,r<0);for(let a of[-1,1]){let l=(e,n)=>{let c=I(r*i,r<0?o.nose:o.back,e);return B(t.side(a,c,t.belt(c)),s(r,a,e),n)};if(e.surface(1,c-1,1,(e,t)=>l((e+1)/c,t),!1,a!==r),e.face(1,[t.end(r,a,1),l(1/c,0),l(1/c,1)]),!(!n||r>0&&(t.pickup||t.van))&&(e.surface(1516842,1,16,(e,t)=>s(r,a*(I(.772,.654,t/16)+e*.011),t/16,.003),!1,a===r),r<0&&t.pickup))for(let t=0;t<4;t++){let n=.423+t*.072;H(e,W,(e,t)=>s(r,a*(.357+.214*e),n+t*.037,.006),5,.07)}}}e.box(W,0,r.bonnet-.028,(o.nose+o.back)*.5,2*a-.183,.052,o.back-o.nose)}function ti(e,t,n){let r=U[t],{w:i,l:a}=r;for(let t of[-1,1]){dr(e,r,t,n);let i=n?36:14;e.surface(1,i,r.rows.length-1,(e,n)=>r.end(t,Math.sin((e/i-.5)*Math.PI),r.rows[n]),!1,t<0)}e.box(1251361,0,r.base+.043,0,2*i-.42,.105,2*a-.533),ei(e,r,n),lr(e,r,n)}function ni(e,t,n){let{w:r,l:i,m:a,glass:o}=t,s=o.back-.041,c=i-.073,l=a.bonnet,u=a.roof,d=[l-.042,l+.048,l+.228,u-.205,u-.103,u-.061,u-.036,u-.023],f=[r-.051,r-.028,r-.032,r-.075,r-.094,r-.121,r-.174,r-.248],p=[.103,.091,.081,.094,.116,.158,.176,.192],m=[.009,.003,.001,.005,.016,.036,.082,.149];e.rounded(1,d.map((e,t)=>[e,f[t],s+.15*m[t],c-m[t],p[t]]),n?6:2),e.rounded(G,[[l-.022,r-.091,s-.046,s+.02,.021],[u-.216,r-.128,s-.033,s+.047,.025],[u-.102,r-.181,s-.014,s+.036,.02]],2);for(let i of[-1,1]){let a=(e,t,n)=>[i*(z(d,f,t)+n),t,e],o=s+.107,p=c-.142;if(n){for(let t of[o-.028,p+.014])V(e,W,5,e=>a(t,l+.046+e*.765,.004),.008,[i,0,0],4);for(let t of[l+.075,l+.748])V(e,G,5,e=>a(I(o-.032,p+.033,e),t,.007),.009,[i,0,0],4);let n=[o+.017,p-.012];for(let t of n)e.box(14,...a(t,l+.07,.013),.013,.038,.087);for(let n=0;n<4;n++){let r=1.263+n*.209;e.box(n===3?4:K,...t.side(i,r,.829,.017),.016,.039,.143)}H(e,G,(e,n)=>t.side(i,.02+.735*e,.92+.058*n,.014),9,.046,i>0),H(e,14,(e,n)=>t.side(i,.031+.709*e,.934+.023*n,.023),9,.046,i>0);for(let t=0;t<6;t++){let n=p-.35+.049*t;H(e,G,(e,t)=>a(n+e*.016+t*.014,l+.786+t*.058,.007),2,.11,i>0)}}let h=(e,t,n)=>[i*e,t,c-z(d,m,t)+n],g=(t,r,a,o,s,c,l=.064)=>{H(e,t,(e,t)=>h(r+e*o,a+t*s,c),n?9:3,l,i<0)};if(g(W,.007,l+.243,.622,.553,.009,.087),g(6,.023,l+.267,.592,.505,.016,.081),g(13,r-.203,l+.017,.121,.761,.027,.165),g(3,r-.191,l+.264,.094,.481,.032,.088),g(4,r-.19,l+.141,.092,.115,.033),g(K,r-.19,l+.053,.092,.075,.033),g(G,.057,l+.096,.161,.061,.011,.12),n){g(7,.068,l+.115,.136,.023,.02,.093),g(1198684,.113,l+.021,.469,.041,.021);for(let e=0;e<7;e++)g(9968936,r-.195,l+.302+e*.063,.111,.008,.036,.01);for(let t of[l+.114,u-.293])e.box(4543585,...h(.627,t,.024),.083,.068,.029),e.rod(7,h(.641,t-.052,.049),h(.641,t+.052,.049),.017,7),e.box(14,...h(.591,t,.038),.085,.043,.021);for(let e=0;e<5;e++)g(5200732,.041,l+.338+.073*e,.552,.005,.02,.002);for(let t=1;t<=3;t++){let n=i*(t-.5)*.197;e.rounded(1,[[u-.032,.036,s+.16,c-.287,.026],[u-.017,.031,s+.183,c-.311,.028],[u-.008,.017,s+.206,c-.339,.016]],3,n)}}}if(e.box(2700097,0,l+.42,c,.011,.806,.032),e.box(3,0,u-.16,c+.007,.418,.037,.023),e.box(G,0,u-.137,c+.009,.45,.015,.044),n)for(let t of[-1,1]){e.box(G,t*.417,l-.037,i-.075,.449,.037,.07);for(let n=0;n<5;n++)e.box(7,t*(.264+n*.074),l-.017,i-.062,.027,.009,.034)}}function ri(e,t,n,r,i,a,o){let s=o===1,c=.191,l=J+(s?5272960:o===0?9790275:0xb08352),u=s?2965833:8474677,d=(r+n)*.5,f=r-n;e.rounded(l,[[i,.18,n+.008,r-.013,.018],[i+.015,c,n,r,.014],[a-.018,c,n,r,.014],[a-.009,.183,n+.006,r-.008,.017]],2,t);for(let o of[-1,1]){let c=t+o*.116;e.box(u,c,a-.002,d,.027,.018,f+.008);for(let t of[n-.001,r+.002])e.box(u,c,(a+i)*.5,t,.027,a-i,.01);s&&(e.box(14,c,a-.059,r+.008,.044,.074,.018),e.box(7,c,a-.071,r+.017,.038,.023,.01))}if(e.box(u,t,a-.063,r+.007,c*2-.015,.012,.008),s){e.box(W,t,a-.112,r+.011,.127,.063,.013),e.box(7,t,a-.101,r+.028,.102,.021,.026);for(let n=-2;n<=2;n++)e.box(G,t+n*.033,a-.004,d,.012,.021,f-.091)}else{e.box(0xe4d1a2,t,a-.129,r+.005,.132,.077,.006);for(let n=0;n<8;n++)e.box(G,t-.043+n*.011,a-.132,r+.01,.003+n%3*.002,.037,.007);e.box(0xc8ab72,t,a-.003,d,.044,.012,f-.009)}}function ii(e,t,n){let{w:r,l:i,m:a}=t,o=a.bonnet,s=-a.cabinRear,c=i-.091,l=s+.114,u=r-.071,d=o+.134;if(e.box(2371126,0,o+.067,(c+l)*.5,2*r-.197,.068,c-l),e.box(G,0,o+.075,l-.03,2*r-.138,.116,.094),e.rounded(1,[[o-.059,u,c-.113,c+.027,.037],[d-.014,u,c-.097,c+.057,.043],[d,u-.021,c-.087,c+.016,.034]],2),e.box(G,0,d-.023,c-.019,2*r-.237,.06,.08),e.box(W,0,d-.078,c+.051,.288,.067,.022),e.box(7,0,d-.071,c+.066,.181,.019,.014),n)for(let t=-6;t<=6;t++){let n=c-.399;e.box(3753034,t*.107,o+.104,n,.042,.015,.572),e.box(2042161,t*.107+.018,o+.114,n,.009,.006,.522)}for(let t of[-1,1]){let i=t*(r-.098);if(e.rounded(1,[[o-.081,.082,l-.042,c-.082,.043],[d-.023,.082,l-.051,c-.026,.057],[d-.008,.061,l-.037,c-.059,.053]],3,i),e.box(G,i,d,(l+c)*.5-.045,.117,.021,c-l-.026),n){for(let t of[l+.061,c-.161])e.box(14,i,d+.014,t,.067,.015,.098);e.box(3226177,i,d+.01,(l+c)*.5,.069,.013,.649),e.rod(7,[i,d+.012,l+.201],[i,d+.012,c-.288],.009,5)}}let f=o+.349;if(n){for(let t=0;t<3;t++)ri(e,(t-1)*.397,s+.226,s+.745,o+.08,f,t);for(let t of[.314,.646]){let n=s+t;e.box(sn+0xca5d24,0,f+.009,n,1.22,.012,.037);for(let t of[-1,1])e.face(sn+0xe87b35,[[t*.604,f+.015,n-.019],[t*.604,f+.015,n+.019],[t*.747,d+.029,n+.019],[t*.747,d+.029,n-.019]]),e.box(14,t*.747,d+.021,n,.049,.031,.051)}}else e.box(J+9790272,0,o+.228,s+.484,1.207,.253,.518)}function ai(e,t,n,r){let{hatch:i,taxi:a,van:o,pickup:s,glass:c}=t,l=r?14:6,u=r?7:3;for(let a of[-1,1]){let c=a<0,d=+!c,f=c?t.hatch?13:1:i?13:1,p=c?.064:o?.088:s?.135:i?.147:.113,m=c?.061:o?.075:s?.092:i?.142:.128,h=(e,r,i)=>{let o=t.screen(a,n*(1-p),r),s=t.sideGlass(n,d-a*m*(c?1:.75+.25*r),r),l=t.sideGlass(n,d,r),u=B(B(o,l,e),B(l,s,e),e),f=(c?.047:.068)*(1-(2*e-1)**2),h=c?.113*r*(1-r):0;return u[0]+=n*(i+.004+f*.83),u[1]+=r*.006-.008*(1-r),u[2]+=a*(i+.005+f*.65+h*.18),u};e.surface(f,u,l,(e,t)=>h(e/u,t/l,.004),!1,n===a),r&&(V(e,W,l,e=>h(.025,e,.001),.009,[n,0,0],5),V(e,13,l,e=>h(.978,e,.003),.012,[n,0,0],5))}if(!o&&!s){let a=(e,r,a)=>{let o=I(c.post,c.post+(i?.104:.19),r),s=t.glassEnd(-1,r),l=t.glassEnd(1,r),u=(o-s+(e-.5)*.114)/(l-s);return t.sideGlass(n,u,r,a+.01*Math.sin(Math.PI*e))};e.surface(13,4,l,(e,t)=>a(e*.25,t/l,.005),!1,n>0),r&&e.surface(W,1,l,(e,t)=>a(.49+e*.041,t/l,.011),!1,n>0),i&&(e.surface(13,l,2,(e,r)=>{let i=.666+.328*e/l,a=.29*(e/l)**2;return t.sideGlass(n,i,.018+(a+.073)*r*.5,.009)},!1,n>0),r&&e.surface(14,l,1,(e,r)=>t.sideGlass(n,.679+.291*e/l,.082+.226*(e/l)**2+.017*r,.011),!1,n>0))}let d=r?24:8;e.surface(i?13:1,d,3,(e,r)=>{let i=e/d,a=t.sideGlass(n,i,1-r*.019,[.001,.021,.023,.01][r]);return a[1]+=[.002,.009,.004,0][r],a},!1,n<0),e.surface(W,d,1,(e,r)=>t.sideGlass(n,e/d,r*.048,.004),!1,n>0),r&&(V(e,o||s?G:7,d,e=>t.sideGlass(n,e,.014,.009),.009,[n,0,0],6),V(e,a?7:G,d,e=>t.sideGlass(n,e,.928,.009),.007,[n,0,0],5),!o&&!s&&V(e,W,8,e=>t.sideGlass(n,.756+.045*e,e,.003),.012,[n,0,0],5))}function oi(e,t,n,r){let{w:i,van:a,pickup:o}=t,s=t.sideGlass(n,.171,.184),c=n*(i+.018),l=s[1]+(a?.031:.008),u=s[2]-.055,d=a||o?G:1,f=a?.103:.082;if(e.rod(W,[s[0]-n*.027,s[1]-.045,s[2]],[c-n*.016,l-.033,u],.031,r?9:5),e.rounded(d,[[l-f*.71,.067,u-.014,u+.051,.023],[l-f*.43,.103,u-.049,u+.072,.035],[l+f*.27,.119,u-.087,u+.074,.049],[l+f,.098,u-.063,u+.062,.051],[l+f*1.12,.062,u-.018,u+.046,.025]],r?4:1,c),!r)return;let p=f*.98;H(e,W,(e,t)=>[c+.203*(e-.5),l+p*(t-.227),u+.076],8,.173),H(e,6,(e,t)=>[c+.179*(e-.5),l+p*.78*(t-.13),u+.079+.002*Math.sin(e*Math.PI)],8,.145),H(e,4,(e,t)=>[c+n*(e-.397)*.167,l+t*.012,u-.083+.029*(e-.24)**2],8,.058,n>0),a&&H(e,14,(e,t)=>[c+.162*(e-.5),l+p*(t*.183-.505),u+.071],6,.1)}function si(e,t,n){let{m:r,hatch:i,taxi:a,pickup:o,van:s,glass:c}=t,l=i||o?q:1,u=n?16:6,d=n?22:7;e.surface(l,u,d,(e,n)=>t.roof(2*e/u-1,n/d),!1,!0),e.surface(W,u,2,(e,n)=>{let r=t.roof(2*e/u-1,n*.5);return r[1]-=.047,r});for(let r of[-1,1]){let i=r<0;e.surface(l,u,3,(e,n)=>{let i=t.screen(r,2*e/u-1,1-n*.021,[.001,.014,.015,.006][n]);return i[1]+=[.001,.007,.003,.001][n],i},!1,r>0),n&&(V(e,W,u,e=>t.screen(r,e*2-1,.932,.008),.008,[0,0,r],5),V(e,G,u,e=>t.screen(r,e*2-1,.022,.012),.017,[0,0,r],7)),!i&&!s&&e.surface(3,6,1,(e,n)=>t.screen(r,.274*(e/3-1),.857+n*.048,.005))}if(n){for(let n of[-1,1])if(i)V(e,7,24,e=>t.roof(n*.867,.04+.92*e),.008,[0,1,0],5);else if(a)V(e,G,14,e=>t.roof(n*.811,.087+.811*e),.007,[0,1,0],4);else if(o){let r=e=>{let r=t.roof(n*.844,.12+.74*e);return r[1]+=.062,r};V(e,G,12,r,.025,[0,1,0],8);for(let t of[0,1]){let[n,i,a]=r(t);e.rounded(W,[[i-.075,.043,a-.099,a+.099,.033],[i+.015,.032,a-.051,a+.051,.031]],2,n)}}if(i){let n=(e,n,r)=>{let[i,a,o]=t.roof(e,1);return[1.087*i,a+.057+.015*Math.sin(n*Math.PI)+r,o-.103+.283*n]};e.surface(q,18,4,(e,t)=>n(e/9-1,t*.25,0),!1,!0),e.surface(G,18,1,(e,t)=>n(e/9-1,1,-.036*t)),e.surface(3,10,1,(e,t)=>n(e/16-.3125,1.015,-.029+.016*t));for(let t of[-1,1])e.box(G,t*.41,r.roof-.099,c.rail-.02,.051,.081,.123)}else if(o)for(let n of[-.44,-.22,0,.22,.44]){let r=t.roof(n,.088);e.box(G,r[0],r[1]+.007,r[2],.087,.036,.076),e.box(15,r[0],r[1]+.013,r[2]-.039,.056,.016,.023)}if(!s){let t=c.rail-.472;e.loft(i?G:1,0,t,[[r.roof-.071,.039,.114,0],[r.roof-.014,.033,.084,.024],[r.roof+.035,.016,.028,.072],[r.roof+.043,.009,.01,.08]],10)}}}function ci(e,t){let{low:n,z0:r}=function(e){let t=U.find(t=>t.m===e),n=t.glass,[r,i,a]=t.screen(-1,1,0),[o,s,c]=t.screen(-1,1,1);return{low:i,high:s,z0:a,z1:c,bottom:r,top:o,pillar:n.post}}(t.m),{left:i,right:a,tilt:o,reach:s}=t.wash(-1);for(let t of[i,a]){let i=(e,i,a)=>[t+e,n+i*Math.cos(o)-.013,r+i*Math.sin(o)-.098-a];e.joint=4,e.pivot=i(0,.021,0),e.rod(10,e.pivot,i(-.49*s,.072,.013),.009,6),V(e,10,8,e=>i(I(-s,.017,e),I(.104,.041,e),.007),.009,[0,Math.sin(o),-Math.cos(o)],6,.74),e.rod(10,i(-.54*s,.074,.008),i(-.48*s,.069,.009),.016,6)}if(e.fixed(),t.hatch){let[n,r,i]=t.screen(1,0,.087),{tilt:a}=t.wash(1),o=(e,t,o)=>[n+e,r+t*Math.cos(a),i+t*Math.sin(a)+o];e.joint=4,e.pivot=[n,r,i],e.rod(10,o(0,0,-.003),o(0,0,.048),.025,10),e.rod(10,o(0,0,.033),o(.244,.069,.024),.011,6),V(e,10,10,e=>o(.067+e*.341,.031+.048*e,.007),.009,[0,-Math.sin(a),Math.cos(a)],6),e.fixed()}}function li(e,t,n){let r=U[t];si(e,r,n);for(let t of[-1,1])ai(e,r,t,n),oi(e,r,t,n);n&&ci(e,r),r.van&&ni(e,r,n),r.pickup&&ii(e,r,n)}function ui(e,t,n){let r=[-1,-.924,-.711,-.432,0,.432,.711,.924,1],i=(e,i)=>t.end(n,r[e],[0,.236,.697,1][i]);e.surface(1,8,3,i,!1,n<0),e.surface(1,8,1,(e,a)=>a?t.screen(n,r[e],0):i(e,3),!1,n<0),(n<0||!t.van)&&e.surface(6,4,2,(e,i)=>t.screen(n,r[e*2],i*.5),!1,n<0);let a=(r,i,a,o,s,c,l=1)=>{e.surface(r,l,1,(e,r)=>t.end(n,I(i,a,e/l),o+s*r,c),!1,n<0)};if(n<0){let e=t.pickup?.22:.255;a(t.taxi?5793906:G,-.43,.43,.396,e,.034,2),a(W,-.903,.903,.082,.126,.061,6),t.van&&a(1065569,-.96,.96,.856,.101,.031,6)}else a(G,-.924,.924,.016,.136,.057,6);a(K,-.231,.231,n<0?.182:.282,.148,.072);for(let e of[-1,1]){let r=n<0?.452:t.pickup?.379:.551,i=n>0&&(t.van||t.pickup),o=i?.689:.43,s=i?.42:.271;a(W,e*o,e*.948,r,s,.025,3),a(n<0?2:3,e*(o+.039),e*.827,r+.075,s-.137,.039,2),a(4,e*.843,e*.934,r+.061,s-.122,.035)}}function di(e,t,n){let{m:r,glass:i,edge:a,hatch:o,van:s,pickup:c}=t,l=[-a,i.nose,I(i.nose,i.back,.5),i.back,a];e.surface(1,4,2,(e,r)=>{let i=l[e],a=I(t.sill(i),t.belt(i),[0,.599,1][r]);return e===0||e===4?t.side(n,i,a):[n*(t.w-[.052,.012,.044][r]),a,i]},!1,n>0),e.surface(1,2,1,(e,r)=>r?t.sideGlass(n,e*.5,0):[n*(t.w-.044),t.belt(l[e+1]),l[e+1]],!1,n<0);for(let i of[-1,1]){let s=i<0?0:1,c=(e,r)=>t.sideGlass(n,s-i*r,e,.005),u=i*a;e.face(1,[t.side(n,u,t.belt(u)),t.sideGlass(n,s,0),[n*(t.w-.044),t.belt(l[1+s*2]),l[1+s*2]]]),e.surface(o?13:1,2,2,(e,r)=>e===0?t.screen(i,.908*n,r*.5,.008):e===1?c(r*.5,0):c(r*.5,i<0?.064:.121),!1,n===i);let d=Array.from({length:7},(e,a)=>[n*(t.w+.011),r.wheel+t.arch*Math.sin(a*Math.PI/6),i*r.axle-t.arch*Math.cos(a*Math.PI/6)]);e.face(W,d)}e.surface(6,4,2,(e,r)=>t.sideGlass(n,e/4,r/2),!1,n>0),!s&&!c&&e.surface(W,1,2,(e,r)=>t.sideGlass(n,.476+.052*e,.5*r,.018),!1,n>0);let[u,d,f]=t.sideGlass(n,.185,.153),p=s||c?G:1;e.face(W,[[u,d,f],[n*(t.w+.041),d+.039,f-.019],[u-n*.011,d-.063,f+.008]]),e.face(p,[[u,d,f],[n*(t.w+.112),d,f-.038],[n*(t.w+.123),d+.129,f],[n*(t.w-.048),d+.136,f]])}function ea(e,t){let{w:n,l:r,m:i,glass:a}=t,o=a.back-.037,s=r-.075,c=i.bonnet,l=i.roof;e.hull(1,[[c-.061,n-.033,o,s,.109],[l-.117,n-.086,o-.021,s,.114],[l-.028,n-.165,o,s-.058,.149]]);for(let t of[-1,1])e.surface(6,1,1,(e,n)=>[t*(.054+e*.611),c+.199+n*.579,s+.013])}function ta(e,t){for(let n of[-1,1])ui(e,t,n),di(e,t,n);e.surface(t.hatch||t.pickup?q:1,4,4,(e,n)=>t.roof([-1,-.711,0,.711,1][e],n*.25),!1,!0);let n=t.w-.081,r=t.edge;if(e.face(W,[[-n,t.base,-r],[n,t.base,-r],[n,t.base,r],[-n,t.base,r]]),t.van&&ea(e,t),t.pickup){let r=t.m.bonnet,i=t.glass.back;e.box(2305589,0,r+.078,(t.l+i)*.5,2*n,.057,t.l-i-.174),e.box(J+9986621,0,r+.229,i+.485,1.207,.294,.53)}}var X=[0xb97557,0xe2a37a,0x9e5a3c,0xc17d56],na=[2759451,4929072,2630440,3089183],ra=[[-112,16,53,-19,0],[-108,31,75,-9,0],[-99,46,88,19,0],[-83,57,93,47,0],[-73,63,98,61,0],[-68,64,101,65,0],[-62,67,101,69,0],[-54,70,99,73,1],[-46,73,98,76,6],[-41,75,98,80,17],[-36,76,99,83,19],[-28,78,100,89,16],[-17,80,100,95,13],[-6,80,97,101,11],[2,81,96,105,8],[10,82,101,109,4],[19,83,102,111,1],[33,84,99,112,0],[58,80,91,109,0],[80,68,76,97,0],[96,47,54,74,0],[104,24,33,48,0]],ia=[0,.087,.157,.221,.312,.414,.527,.687,.873,1.087,1.317,1.55,1.813,2.11,2.465,2.815,Math.PI],aa=2*Math.PI;function Z(e,t){let n=e=>Math.min(255,Math.round((e&255)*t));return n(e>>16)<<16|n(e>>8)<<8|n(e)}function oa(e,t,n){let r=X[t.kind],i=na[t.kind],a=(ia.length-1)*2,o=e=>e<=a/2?ia[e]:-ia[a-e],s=t.hatch?.954:t.pickup?1.104:1.012;e.surface((e,n)=>{let a=Math.abs(o(e)),s=ra[n][0],c=R(0,.29,a)*R(.697,.51,a)*R(24,3,Math.abs(s)),l=R(-69,-113,s)+R(1.4,2.25,a)*.55;return t.pickup&&s<-57-32*R(.74,.13,a)+28*R(.78,1.47,a)?Z(i,1.27):Z(r,1.012-.167*c-.178*l-.051*R(.7,1.39,a))},a,ra.length-1,(e,t)=>{let r=o(e),i=Math.abs(r),a=Math.cos(r),[c,l,u,d,f]=ra[t],p=R(.125,.524,i)*R(1.2,.722,i),m=R(20,2,Math.abs(c)),h=R(-28,-94,c),g=I(1,s,h),_=R(.15,.043,i)+.13*R(.33,.085,i),v=(u+d)*.5,y=a>0?-u+v*(1-a)**1.17:d-v*(1+a);return n(l*g*Math.sin(r),c+h*R(.51,1.61,i)*19,y-f*_+p*(m*6.2-2.2))},!0,!0);for(let a of[-1,1]){if(e.loft(r,n(81*a,0,0)[0],n(0,0,0)[2],[[n(0,-46,0)[1],.005,.007,.003],[n(0,-38,0)[1],.01,.012,.004],[n(0,-13,0)[1],.013,.016,.007],[n(0,4,0)[1],.011,.016,.008],[n(0,11,0)[1],.005,.009,.007]],9),e.surface(Z(r,.74),6,2,(e,t)=>{let r=e*.612-.5,i=1-t*.32;return n(a*(94-i*i),-14+17*Math.cos(r)*i,4+12*Math.sin(r)*i)}),e.surface(i,8,2,(e,t)=>{let r=e/8,i=6.4-3*r;return n((13+r*46)*a,13+8*Math.sin(2.49*r)-5*r+t*i*.5,-105+24*r*r-(t===1?2:0))}),t.taxi||t.van){let t=(e,t,r=0)=>{let i=2*e-1;return n(a*(19+29*e),1+t*(5.5-4.9*i*i),-96.1+9*e+3.7*e*e-3.3*(1-i*i)+r)};e.surface(0xd8b7a3,8,2,(e,n)=>t(e/8,n-1)),e.surface(2827300,6,2,(e,n)=>t(.31+e*.063,(n-1)*.91,-.7)),V(e,Z(i,1.39),6,e=>t(e,1,-.6),.0014,[0,0,1],4)}else{let t=(e,t,r,i)=>{let o=(e/8-.5)*r,s=39+o*69,c=t/4-.5;return n(a*(s-19*c*c*Math.sign(o)),-5+c*r*(42-24*o*o),-114+s*s*.00255+i)};e.surface(W,8,4,(e,n)=>t(e,n,1.07,.8)),e.surface(6,8,4,(e,n)=>t(e,n,.91,-.8)),V(e,14,5,e=>n(a*(74+16*R(0,.69,e)),6+4*Math.sin(Math.PI*e)-9*e*e,I(-101,17,e)),.0037,[0,1,0],6)}e.surface(Z(r,.58),4,1,(e,t)=>n(a*(5+1.9*e),-43+1.6*t+.9*Math.sin(e*.78),-115+3.3*e)),t.pickup&&V(e,i,6,e=>n(a*(2+32*e),-54-8*e*e,-104+5*e*e),.005,[0,0,-1],6)}let c=t.hatch?0x9c483f:Z(r,.741),l=(e,t,r)=>n(e*24,-67+2*e*e+t,-102.8+5*e*e+r);e.surface(c,12,2,(e,t)=>l(e/6-1,(1-Math.abs(e/6-1))*(t-1)*5.5,t===1?-1:1)),V(e,5516584,10,e=>l(2*e-1,0,-1.2),.00135,[0,0,-1],4),(t.hatch||t.pickup)&&e.rod(G,n(-11,5,-114),n(11,5,-114),.0037,6)}function sa(e,t,n){let r=na[t.kind],i=t.hatch?1.12:t.taxi?.72:1;e.surface((e,n)=>t.taxi&&n<3&&Math.abs(e-13)<8?Z(8415576,.71+.101*n):Z(r,.825+.039*n+.097*Math.cos(9*e+n*.68)),26,8,(e,r)=>{let a=2*Math.PI*e/26,o=Math.min(a,aa-a),s=R(.52,1.27,o),c=R(1.37,2.32,o),l=R(.97,1.31,o)*R(1.58,1.37,o),u=t.hatch?11*Math.sin(4*a-.43):t.taxi?7*Math.cos(2*a+.8):6*Math.sin(a*3+.62),d=(t.taxi?61:56)-u*(1-s)-43*s-77*c-28*l,f=[0,.035,.204,.37,.562,.706,.834,.941,1][r],p=I(d,121+(i-1)*31,f),m=Math.max(0,(p-29)/105),h=Math.sqrt(Math.max(.069,1-1.189*m*m)),g=(r===0?.971:1)+i*.083*R(12,79,p);return n(88*Math.sin(a)*h*g+9*m*m,p,5-115*Math.cos(a)*h*g+7*c*R(39,-64,p))},!0,!0);let[a,o,s]=n(0,0,0);if(e.loft(r,a+.007,s+.006,[[o+.089,.064,.081,0],[o+.119+(i-1)*.017,.042,.047,-.003],[o+.126+(i-1)*.018,.018,.024,-.002]],12),t.van)e.loft(1521990,a,s,[[o+.028,.095,.121,.009],[o+.058,.099,.119,.008],[o+.097,.091,.102,.008],[o+.124,.061,.073,.008],[o+.135,.026,.031,.01]],18),e.surface(1141110,14,4,(e,t)=>{let r=e/7-1,i=t/4;return n(94*r,39-25*r*r-4*i,-64-39*(1-r*r)-i*(36+35*(1-r*r)))}),e.surface(0xf5b04e,6,1,(e,t)=>n(e*5-15,60+t*24,-111+e*(e-6)*.31+t*7));else if(t.hatch){e.loft(r,a,s+.116,[[o+.015,.034,.034,0],[o+.031,.05,.054,.01],[o+.058,.062,.056,.016],[o+.083,.059,.05,.012],[o+.107,.042,.038,.004],[o+.115,.018,.022,.001]],14);for(let t of[-1,1])V(e,Z(r,1.44),9,e=>n(t*(62+21*Math.sin(2.19*e)),75-127*e,-74+53*e+9*Math.sin(6.28*e)),.008,[1,0,0],7),V(e,0xe8b24b,7,e=>n(t*(95+3*Math.sin(3*e)),-39-23*e,1+4*Math.sin(3.14*e)),.002,[1,0,0],5)}}function ca(e,t,n,r,i){let a=(e,t,a)=>[n+e*.001,r+t*.001,i+a*.001];e.pivot=[n,r-.074,i+.01],e.joint=2;let o=X[t.kind];e.loft(Z(o,.93),n,i,[[r-.181,.054,.062,.003],[r-.142,.049,.056,.009],[r-.116,.049,.056,.008],[r-.082,.056,.062,.007],[r-.039,.059,.058,.009]],14),oa(e,t,a),sa(e,t,a),e.fixed()}var la=[3965334,0xe6d0a8,0xdee8ea,6832445].map(e=>on+e);function Q(e,t,n,r,i,a=12,o){let s=i.map(([e])=>o&&e>1?B(r,o,e-1):B(n,r,e)),c=s.map((e,t)=>{let n=s[t-1]??e,r=s[t+1]??e,i=r[0]-n[0],a=r[1]-n[1],o=r[2]-n[2],c=Math.hypot(i,a,o),l=Math.hypot(a,o);return[[0,o/l,-a/l],[-l/c,i*a/(l*c),i*o/(l*c)]]});e.surface(t,a,i.length-1,(e,t)=>{let[,n,r=1]=i[t],o=2*Math.PI*e/a,[l,u]=c[t],d=[...s[t]];for(let e=0;e<3;e++)d[e]+=n*(l[e]*Math.cos(o)*r+u[e]*Math.sin(o));return d},!0)}function ua(e,t,n,r,i,a){let o=e=>n>0?e:.5-e,[s,c,l]=r(o(.069));Q(e,t,i,a,[[-.164,.015],[-.075,.042],[.079,.054],[.26,.054,.93],[.49,.045],[.76,.033,1.06],[.922,.03,1.1],[1,.029,1.13],[1.21,.029,1.19],[1.58,.031,1.31],[1.86,.027,1.29],[2.072,.013]],12,[s+n*.018,c+.016,l+.009]);for(let n=0;n<4;n++){let i=o(.044+n*.0164),[a,s,c]=r(i),l=Math.cos(2*Math.PI*i),u=Math.sin(2*Math.PI*i),d=[-u,.916*l,-.402*l];V(e,t,7,e=>{let t=I(.69,4.54+.088*n,e),r=.0214*Math.sin(t),i=.022*Math.cos(t);return[a+l*r,s+.916*u*r+.402*i,c-.402*u*r+.916*i]},n===0?.0082:.0091,d,6,1,!0)}Q(e,t,[s-n*.009,c+.002,l+.024],[s-n*.032,c+.037,l-.014],[[-.13,.012],[.22,.015],[.64,.012],[.94,.01],[1.06,.004]],8)}function da(e,t,n,r,i){let{taxi:a,hatch:o}=t;for(let t of[-1,1]){let s=n*t,c=an+(a?6509639:o?3031370:3490892);e.loft(c,s,i+.201,[[r-.653,.217,.107,-.059],[r-.315,.209,.113,.018],[r-.179,.19,.093,.034],[r-.132,.133,.079,.046]],12),e.loft(G,s,i+.233,[[r-.116,.069,.041,0],[r-.104,.101,.058,0],[r-.08,.117,.069,.003],[r+.021,.116,.066,.01],[r+.053,.102,.061,.014],[r+.068,.071,.045,.016]],12);for(let t of[-1,1])e.rod(7,[s+t*.049,r-.18,i+.242],[s+t*.049,r-.09,i+.239],.009,5),e.rod(6910324,[s+t*.125,r-.182,i+.165],[s+t*.141,r-.388,i+.113],.006,5);if(!o&&!a)continue;let l=a?.835:.977;e.loft(c,s,l,[[r-.576,.289,.144,.01],[r-.217,.248,.123,.045],[r-.172,.201,.089,.066]],9),e.loft(G,s,l+.087,[[r-.149,.088,.051,0],[r-.091,.112,.063,.011],[r-.043,.091,.051,.018]],9)}(o||a)&&e.box(G,0,t.belt(.9)+.021,o?1.259:1.243,1.303,.064,o?.486:.754)}function eo(e,t,n,r,i){let{m:a,taxi:o,van:s}=t,c=a.bonnet+.062,l=t.w-.114;e.rounded(2569020,[[c-.023,l,i-.792,i-.426,.071],[c+.066,l-.014,i-.771,i-.451,.093],[c+.092,l-.082,i-.693,i-.504,.087]],4);let u=i-.57;e.loft(13,n,u,[[c,.209,.133,0],[c+.119,.174,.11,.013],[c+.133,.132,.071,.024]],10);for(let t of[-1,1]){let r=n+t*.066;e.rod(14,[r,c+.081,u+.104],[r,c+.081,u+.13],.054,12),e.rod(W,[r,c+.081,u+.129],[r,c+.081,u+.134],.043,12);for(let t=0;t<9;t++){let n=t*.553-2.212,i=(e,t)=>[r+t*Math.sin(e),c+.081+t*Math.cos(e),u+.136];e.face(t>6?0xf08354:0xb9cec8,[i(n-.051,.04),i(n+.051,.04),i(n+.067,.031),i(n-.067,.031)])}e.rod(0xcd6e3c,[r,c+.079,u+.138],[r+t*.017,c+.103,u+.138],.003,4)}e.box(G,.012,c+.102,i-.547,.221,.132,.045),e.box(1270395,.012,c+.107,i-.521,.199,.094,.009);let d=(e,t)=>[.012+e,c+.107+t,i-.514];e.face(8639954,[d(-.092,-.034),d(-.041,-.034),d(-.041,-.028),d(-.092,-.028)]);for(let t=0;t<3;t++){let n=.014*t-.015,r=[.076,.053,.065][t];e.face(8572109,[d(-.092,n),d(-.092+r,n),d(-.092+r,n+.006),d(-.092,n+.006)])}e.face(0xffb863,[d(.043,.034),d(.072,-.021),d(.043,-.01)]),e.face(0xc8822e,[d(.043,.034),d(.043,-.01),d(.013,-.021)]);for(let t=0;t<5;t++)e.box(14,.171+t*.062,c+.089,i-.583,.022,.019,.074);if(o){e.rounded(W,[[c+.086,.127,i-.64,i-.528,.024],[c+.158,.112,i-.616,i-.539,.012]],2,.312),e.box(2469511,.314,c+.124,i-.629,.152,.027,.013),e.box(1060140,.304,c+.114,i-.526,.119,.027,.021);for(let t=0;t<5;t++){let n=.27+t*.018,r=(e,t)=>[n+.011*e,c+.105+.018*t,i-.514];for(let[n,i,a,o]of[[0,0,1,.13],[0,.88,1,1],[.793,0,1,1],[0,0,.205,1]])t===0&&n<.1||e.face(5761194,[r(n,i),r(a,i),r(a,o),r(n,o)])}e.box(0xfc9247,.395,c+.112,i-.531,.024,.021,.012)}let f=a.roof-(s?.239:.188);e.rod(W,[0,a.roof-.084,i-.244],[0,f,i-.271],.012,6),e.rounded(G,[[f-.039,.095,i-.303,i-.258,.018],[f+.028,.111,i-.302,i-.25,.022]],2),e.box(W,0,f,i-.303,.19,.048,.014),e.box(6,0,f,i-.254,.185,.053,.012)}function to(e,t,n,r,i){let a=r-.298,o=i-.367,s=X[t.kind];e.rod(G,[n,a-.099,o-.181],[n,a,o],.044,9);let c=e=>{let t=e*2*Math.PI,r=.156*Math.sin(t);return[n+.163*Math.cos(t),a+r,o-.44*r]};e.pivot=[n,a,o],e.joint=3,V(e,W,32,c,.016,[0,.402,.916],7),e.box(G,n,a,o,.278,.039,.034),e.rod(14,[n,a,o],[n,a-.151,o+.066],.019,6),e.rod(W,[n,a-.009,o-.021],[n,a+.01,o+.023],.061,9),e.box(7,n,a+.014,o+.026,.039,.021,.008),e.fixed();for(let l of[-1,1]){let u=[n+.158*l,r-.221,i+.022],d=[n+.211*l,r-.397,i-.111],f=c(l>0?.067:.433),p=[f[0]+l*.018,f[1]-.025,f[2]+.071];Q(e,la[t.kind],u,d,[[-.23,.026],[-.11,.059,.91],[.11,.076,.94],[.33,.077],[.55,.069],[.639,.065],[.677,.068],[.728,.067],[.731,.052]]),Q(e,s,u,d,[[.62,.057],[.81,.059],[.99,.051],[1.109,.037],[1.17,.009]]),e.pivot=[n,a,o],e.joint=3,ua(e,s,l,c,d,p),e.fixed()}}function no(e,t,n){let{m:r,kind:i,van:a}=t,o=-r.width*.223,s=-r.cabinFront+.338,c=r.roof-(a?.445:.281),l=la[i];if(!n){e.box(G,0,r.bonnet+.073,s-.586,r.width*.804,.108,.282);for(let t of[-1,1])e.box(G,o*t,c-.264,s+.231,.39,.367,.133),e.box(G,o*t,c-.031,s+.242,.225,.169,.103);e.loft(l,o,s,[[c-.393,.174,.129,.011],[c-.204,.196,.103,.023],[c-.132,.076,.071,.019]],7),e.loft(X[i],o,s,[[c-.134,.071,.083,.003],[c+.056,.093,.09,.012]],7),e.loft(na[i],o,s,[[c+.031,.09,.112,.011],[c+.096,.063,.078,.012]],7);return}eo(e,t,o,c,s),da(e,t,o,c,s),e.loft(l,o,s,[[c-.646,.147,.112,.034],[c-.315,.182,.13,.018],[c-.229,.208,.114,.014],[c-.171,.129,.094,.008],[c-.157,.076,.071,.018]],12),e.loft(l,o,s,[[c-.202,.103,.103,.007],[c-.134,.073,.079,.006]],10);for(let n of[-1,1])e.face(t.hatch?0xf4e1bf:4349029,[[o+n*.057,c-.143,s-.054],[o+n*.089,c-.192,s-.076],[o+n*.039,c-.239,s-.101],[o,c-.192,s-.091]]);ca(e,t,o,c,s),to(e,t,o,c,s);let u=[[o-.199,c-.153,s+.059],[o-.168,c-.183,s-.068],[o-.091,c-.269,s-.119],[o+.112,c-.489,s-.108]];e.surface(W,1,3,(e,t)=>[u[t][0]+e*.038,u[t][1]+e*.018,u[t][2]])}var $=2*Math.PI;function ro(e,t,n,r,i){let a=t.width*.5,o=t.wheel,s=t.axle*i,c=n===0,l=n===1,u=n===2,d=n===3,f=[.688,.662,.546,.613][n],p=u?36:40;e.pivot=[(a-.081)*r,o,s],e.joint=1;let m=(e,t,n)=>[(a+e)*r,o+o*t*Math.cos(n),s+o*t*Math.sin(n)],h=(t,n,i=p)=>{e.surface(t,i,n.length-1,(e,t)=>m(n[t][0],n[t][1],e*$/i),!0,r<0)},g=(t,n,i,a=18)=>{let o=Array.from({length:a},(e,t)=>m(n,i,t*$/a));e.face(t,r<0?o.reverse():o)},_=(t,n,i,a,s,c=6)=>{let[l,u,d]=m(a,n,i),f=Array.from({length:c},(e,t)=>{let n=i+t*$/c;return[l,u+o*s*Math.cos(n),d+o*s*Math.sin(n)]});e.face(t,r<0?f.reverse():f)};h(8,[[-.193,f-.019],[-.196,.778],[-.188,.92],[-.176,.963],[-.16,.989],[-.144,.9985],[-.018,.9985],[-.001,.989],[.013,.969],[.024,.922],[.031,.844],[.028,f+.044],[.022,f-.009]]),h(3619648,[[.027,.931],[.03,.912]]),h(2370096,[[.033,.801],[.032,.774]]),h(1251873,[[.021,f-.026],[-.057,f-.088],[-.19,f-.073]],32),g(1449254,-.191,f,26),h(d?14:7,[[.022,f+.017],[.034,f+.007],[.036,f-.017],[.022,f-.044]]),h(13,[[.022,f-.044],[.008,f-.072]]);let v=f*.739;if(g(4476242,-.045,v,28),h(8752529,[[-.043,v],[-.042,v-.137]],32),h(6779252,[[-.041,v-.049],[-.041,v-.067]],32),!u)for(let e=0;e<18;e++)_(3488835,v-.068,e*$/18,-.039,.016,5);e.joint=5;let y=(e,t,n)=>m(t,n,1.146+e*.149);e.surface(c?0xd84d30:d?0xb8662b:4806757,5,2,(e,t)=>y(e,[-.027,-.018,-.028][t],v-.142+.093*t),!1,r<0),e.surface(14,3,1,(e,t)=>y(e+1,-.016,v-.096+.032*t),!1,r<0),e.joint=1;let b=(t,n,i,a,o,s,c,l)=>{let u=[t,t+a*.21,t+a*.94,t+a],d=(e,t)=>{let r=[0,.269,.881,1][t],a=[-1,-.727,.707,1][e],c=e===0||e===3?-.013:.001,d=Math.sin(r*Math.PI);return m(l-.015*r+d*.006+c,I(n,i,r),u[t]+a*I(o,s,r))};e.surface(c,3,3,d,!1,r<0),e.surface(G,1,3,(e,t)=>{let n=d(3,t);return n[0]-=r*e*.032,n},!1,r<0)};if(c)for(let e=0;e<5;e++){let t=$*e/5;b(t,.124,.404,.08,.397,.217,14,.045);for(let e of[-1,1])b(t+.071+e*.149,.327,f-.014,e*.13+.103,.168,.063,7,.042)}else if(l){for(let e=0;e<14;e++)b(e*$/14,.14,f-.022,-.209,.221,.093,7,.044);h(7,[[.038,.46],[.039,.442]])}else if(u){h(7,[[.015,.512],[.024,.452],[.031,.357],[.027,.289],[.012,.195]],36);for(let e=0;e<10;e++){let t=e*$/10;_(G,.397,t,.032,.083,10),_(W,.397,t,.033,.067,10)}h(4475730,[[.036,.287],[.036,.251]],24)}else for(let e=0;e<6;e++){let t=$*e/6;b(t,.139,f-.032,.044,.366,.246,14,.048),b(t,.246,f-.032,.044,.252,.136,13,.052);for(let e=0;e<3;e++)_(7,f-.011,t+$*e/18,.039,.016)}h(d?13:14,[[.012,.236],[.039,.219],[.048,.183]],22),g(u?G:14,.048,.188);let x=d?6:u?5:c?4:5;for(let e=0;e<x;e++){let t=$*e/x;_(2106411,.156,t,.05,.041,7),_(7,.156,t,.051,.026)}g(7,.052,.105),g(c?1:13,.054,.078)}function io(e,t,n,r,i=!1){for(let a of[-1,1])for(let o of[-1,1]){if(r){ro(e,t,n,a,o);continue}let s=t.width*.5,c=t.wheel,l=t.axle*o;if(e.pivot=[(s-.081)*a,c,l],e.joint=1,i){let t=[.688,.662,.546,.613][n],r=(e,t,n)=>[(s+n)*a,c+t*c*Math.cos(e),l+t*c*Math.sin(e)],i=(t,n,i,o)=>{e.face(t,Array.from({length:o},(e,t)=>r($*t/o*a,n,i)))},o=n===3?14:7;e.surface(8,16,2,(e,t)=>r(e*$/16,t===2?.856:1,[-.178,.004,.026][t]),!0,a<0),i(8,.856,.026,16),i(o,t,.032,16),i(W,n===2?.25:t-.061,.034,16);let u=[5,14,10,6][n];for(let i=0;i<u;i++){let a=$*i/u,o=(t,n,i,o,s,c,l)=>{e.face(l,[r(a+i-s,t,.037),r(a+o-c,n,.037),r(a+o+c,n,.037),r(a+i+s,t,.037)])};if(n===2&&o(.333,.477,0,0,.16,.136,W),n===1&&o(.079,t-.024,0,-.19,.213,.089,7),n===0){o(.124,.411,0,.08,.404,.191,14);for(let e of[-1,1])o(.321,t-.022,.07+.129*e,.174+.277*e,.165,.071,7)}n===3&&(o(.14,t-.025,0,.043,.39,.244,14),o(.246,t-.047,0,.043,.218,.117,13))}i(14,.196,.043,8),i(W,.091,.045,6)}else{let t=(e,t,n)=>[(s+n)*a,c+t*Math.cos(e*$/8),l+t*Math.sin(e*$/8)];e.surface(8,8,1,(e,n)=>t(e,c,n?.027:-.162),!0,a<0),e.face(8,Array.from({length:8},(e,n)=>t(n*a,c,.027))),e.face(8555923,Array.from({length:8},(e,n)=>t(n*a,c*.622,.035)))}}e.fixed()}function ao(e,t,n){let r=t.roof;if(!n){e.box(0xffce55,0,r+.093,-.24,.536,.185,.195),e.box(G,0,r+.083,-.24,.41,.123,.201);return}e.rounded(G,[[r-.079,.256,-.331,-.149,.039],[r-.013,.268,-.338,-.142,.045],[r+.004,.259,-.33,-.15,.037]],4),e.rounded(15,[[r,.259,-.333,-.147,.041],[r+.111,.243,-.329,-.151,.037],[r+.145,.211,-.307,-.173,.046],[r+.164,.182,-.284,-.196,.032]],4);let i=[[[.023,.894],[.795,.894]],[[.415,.894],[.415,.071]],[[1.02,.063],[1.34,.88],[1.479,.88],[1.789,.063]],[[1.16,.393],[1.66,.393]],[[1.39,1.014],[1.569,1.165]],[[2.024,.067],[2.705,.894]],[[2.05,.894],[2.738,.067]],[[3.084,.894],[3.675,.894]],[[3.379,.885],[3.379,.067]],[[3.084,.067],[3.675,.067]]];for(let t of[-1,1]){let n=-.24+t*.096;e.box(13,0,r+.071,n,.387,.119,.013),e.box(K,0,r+.072,n+t*.008,.371,.106,.008);for(let a of i)for(let i=0;i<a.length-1;i++){let[o,s]=a[i],[c,l]=a[i+1],u=.085,d=.079/Math.hypot(c-o,l-s),f=(c-o)*d,p=(l-s)*d,m=(e,i)=>[(e-1.86)*u*t,r+.029+i*u,n+t*.014];e.face(W,[m(o-f+p,s-p-f),m(o-f-p,s-p+f),m(c+f-p,l+p+f),m(c+f+p,l+p-f)])}}}function oo(e,t){let n=v[e],r=new ln,i=t===!0;return t?(ti(r,e,i),li(r,e,i),no(r,U[e],i)):ta(r,U[e]),e===1&&ao(r,n,i),io(r,n,e,i,t===`street`),r.finish()}var so=[`Compactos`,`Táxis`,`Entregas`,`Picapes`],co={low:9,medium:13,high:17,ultra:20},lo={low:25,medium:34,high:43,ultra:52},uo={low:73,medium:100,high:134,ultra:161};function es(e){let{turn:t,length:n}=e.track,r=t.length,i=e.d*r/n,a=Math.floor(i),o=i-a,s=0;for(let e=-3;e<=5;e++){let n=(a+r+e)%r;s+=(t[n]*(1-o)+t[(n+1)%r]*o)*(5-Math.abs(e-1))}return s/25}function ts(e,t,n,i){let a=oo(e,t===1?`street`:t===0),o=new h(a,i,n);o.name=so[e]+[` • perto`,` • rua`,` • longe`][t],o.frustumCulled=!1,o.castShadow=t!==2,o.receiveShadow=!0;let s=new r(new Float32Array(n*4),4);a.setAttribute(`damageState`,s);let c=new r(new Float32Array(n*4),4),l=new r(new Float32Array(n*4),4),u=new r(new Float32Array(n*4),4),d=new r(new Float32Array(n*4),4);return a.setAttribute(`edition`,u),a.setAttribute(`motion`,c),a.setAttribute(`enamel`,l),a.setAttribute(`stance`,d),o.count=0,{mesh:o,add(t,n,r,i,a,f,p,m){let h=o.count++,g=t.condition;s.setXYZW(h,g.wreck?1.25:g.damage,g.dentX,g.dentZ,g.hit),o.setMatrixAt(h,n);let{base:_,trim:v,serial:y,variant:b}=m;return l.setXYZW(h,_.r,_.g,_.b,y),u.setXYZW(h,v.r,v.g,v.b,b),d.setXYZW(h,a,f,p,e),c.setXYZW(h,t.mileage/t.model.wheel%(2*Math.PI),i,+t.brakes,t.indicator&&Math.sin(r*9.36+m.phase)>.1?1:0),m.phase},publish(){o.visible=o.count>0,o.visible&&(o.instanceMatrix.needsUpdate=s.needsUpdate=c.needsUpdate=l.needsUpdate=d.needsUpdate=u.needsUpdate=!0)}}}function ns(t,n=new se(t),r){let s=new a;s.name=`Trânsito`;let c={value:0},l={value:new i},u={map:{value:r?x(r):null},strength:{value:0}},d=rn(c,l,u),f=function(t){let n=new p({depthPacking:e,side:2});return n.customProgramCacheKey=()=>`linha-viva-traffic-depth-3`,n.onBeforeCompile=e=>{e.uniforms.weather=t,e.vertexShader=nn+e.vertexShader.replace(`#include <begin_vertex>`,`
      vec3 unused=normal;
      vec3 transformed=drive(unused);
    `)},n}(l),m=v.map((e,n)=>t.filter(e=>e.kind===n).length),h=Array.from({length:12},(e,t)=>ts(t%4,Math.floor(t/4),m[t%4],d)),g=v.map((e,t)=>ie(h[t].mesh.geometry,e)),_=t.map((e,t)=>ne(e.kind,e.paint,te(t))),y=new Uint8Array(t.length).fill(3),b=re(t.length,c,l),{mesh:S,footprint:ee}=b,C=tr(t.length,l,u),w=C.mesh;w.count=S.count=0,S.frustumCulled=!1;let T=new Float32Array(t.length),E=0;for(let e of h)e.mesh.castShadow&&(e.mesh.customDepthMaterial=f),s.add(e.mesh);s.add(S,w);let D=new o,O=new o;return{root:s,rideFloor:(e,t)=>n.floor(g,e,t),present(e,i,a,o,s,d=1,f=!1){n.begin(d);let p=o>.13&&!f&&a!==`low`,m=!1,g=uo[a]**2,v=co[a]**2,x=(co[a]+2.4)**2,te=lo[a]**2,ne=(lo[a]+4.1)**2;u.strength.value=r&&!f&&(a===`ultra`||a===`high`)?1:0,c.value=Math.min(1,.67*o+s),l.value.set(o,s,e);let re=1-Math.exp(-10*Math.min(.1,Math.max(0,e-E)));E=e;for(let e=0;e<h.length;e++)h[e].mesh.count=0;S.count=0,w.count=0;for(let r=0;r<t.length;r++){let a=t[r],o=a.x-i.x,s=a.z-i.z,c=o*o+s*s+i.y*i.y;if(c>g){y[r]=3;continue}D.set(-a.dz,0,-a.dx,a.x,0,1,0,.022,a.dx,0,-a.dz,a.z,0,0,0,1);let l=y[r],u=c<(l===0?x:v)?0:c<(l<2?ne:te)?1:2;y[r]=u;let d=u!==2,b=d?es(a):a.turn,w=d?Math.min(1,a.speed*.25):0,E=f?0:a.condition.hit*Math.sin(48*a.condition.age),k=.064*E+w*(.0046*Math.sin(a.mileage*1.56)+.0024*Math.sin(a.mileage*3.19)),A=.073*E*a.condition.dentX+b*w*w*.023,ie=a.brakes?.014*w:0,ae=T[r]+(ie-T[r])*re;T[r]=ae;let j=n.sample(r,a,k,A,ae),oe=h[a.kind+u*4].add(a,D,e,b,j.x,j.y,j.z,_[r]);if(d&&!a.condition.broken&&C.add(a.kind,D,j.x,j.y,j.z,oe),c<11664){let e=a.model;O.makeScale(e.width*.5,1,e.length*.5),O.elements[13]=.038;let t=p&&c<841?Math.min(1,Math.max(0,(a.speed-1.25)*.17)):0;t>0&&(m=!0),ee.setXYZW(S.count,2*e.axle/e.length,a.condition.wreck?-1:+a.brakes,t,r*.739113),S.setMatrixAt(S.count++,O.premultiply(D))}}for(let e=0;e<h.length;e++)h[e].publish();b.publish(a,m),C.publish(f)},dispose(){for(let e of h)e.mesh.geometry.dispose(),e.mesh.dispose();u.map.value?.dispose(),d.dispose(),f.dispose();for(let e of[S,w])e.geometry.dispose(),e.material.dispose(),e.dispose();s.clear()}}}export{g as a,_ as i,se as n,v as r,ns as t};