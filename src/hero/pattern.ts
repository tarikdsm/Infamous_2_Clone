// The tailor's pattern lives on the unposed surface. Coordinates in metres
// join at UV seams and move with the bones, including the folds of the hood.
export const patternShader = `
uniform float uPattern;
varying vec4 vCloth;
float band(float d, float halfWidth) {
  float aa=min(.014,max(.0003,fwidth(d)*.6));
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d));
}
void printJacket(inout vec3 cloth, inout vec3 glow) {
  if(uPattern<.5) return;
  vec3 p=vCloth.xyz;
  float dye=vCloth.w;
  vec3 foundation=cloth;
  vec2 xy=p.xy-vec2(0.,1.25);
  float hood=smoothstep(1.44,1.51,p.y);
  vec3 ink=vec3(.011,.027,.049);
  vec3 linen=vec3(1.,.94,.77);
  if(uPattern<1.5) {
    // A racing sash, continued on the crown and along the cuffs.
    float d=mix(xy.y-.69*p.x+.013,p.x+.057,hood);
    float sash=band(d,.049);
    float edge=band(d-.059,.0046)+band(d+.061,.007);
    float stitch=band(d+.035,.002);
    cloth=mix(cloth,ink,sash*dye);
    cloth=mix(cloth,linen,clamp(edge+stitch,0.,1.)*dye);
  } else if(uPattern<2.5) {
    // Interlocking stone waves from the promenade. Use a continuous relief
    // rather than the twill UV axes, so the crest wraps around the shoulders.
    float y=xy.y+.46*p.z;
    float phase=p.x*27.+p.z*19.;
    float sea=(y+.024*sin(phase)+.004*sin(phase*2.))*10.;
    float wave=abs(fract(sea)-.5);
    float aa=clamp(fwidth(sea)*.38,.002,.2);
    float pip=1.-smoothstep(.029-aa,.029+aa,abs(wave-.212));
    float crest=1.-smoothstep(.096-aa,.096+aa,wave);
    float foam=1.-smoothstep(.058-aa,.058+aa,abs(wave-.392));
    cloth=mix(cloth,ink,dye*min(1.,pip*.83+crest*.96));
    cloth=mix(cloth,linen,dye*foam*.91);
  } else if(uPattern<3.5) {
    float d=xy.y-abs(p.x)*.67+.037;
    d=mix(d,abs(p.x)-.148+.19*p.z,hood);
    float panel=smoothstep(-.002,.003,d);
    float chevron=band(d+.018,.013)+band(d+.048,.005);
    float neon=band(d-.012,.0035);
    float ticks=step(.58,fract((p.x+p.y+p.z)*57.))*band(d-.042,.009);
    vec3 original=cloth;
    cloth=mix(cloth,ink,dye*clamp(.91*panel+chevron,0.,1.));
    cloth=mix(cloth,original,dye*ticks);
    glow+=dye*(neon+ticks*.12)*vec3(1.85,.42,.032);
  } else {
    // Shimmer in the woven filaments, scaled down across distant pixels.
    float phase=xy.y*6.35+p.z*4.5+.46*sin(16.*p.x-5.*p.z)+.13*cos(11.*p.z-9.*xy.y);
    float d=abs(fract(phase)-.5);
    float aa=clamp(fwidth(phase)*.5,.001,.24);
    float seam=1.-smoothstep(.026-aa,.026+aa,d);
    float core=1.-smoothstep(.010-aa,.010+aa,abs(d-.115));
    vec3 sheen=mix(vec3(.47,.072,1.35),vec3(.014,1.42,1.16),.5+.5*sin(p.x*22.+phase*2.7));
    vec3 panel=ink+cloth*mix(.04,.64,smoothstep(.12,.52,d));
    cloth=mix(cloth,panel,dye);
    glow+=dye*sheen*(.055+.92*seam+.43*core);
  }
  // A field of uninterrupted cloth keeps the back insignia readable from the street.
  float patchRadius=length((p.xy-vec2(0.,1.29))*vec2(1.07,.87));
  float backPatch=dye*smoothstep(.022,.06,p.z);
  float inside=(1.-smoothstep(.113,.117,patchRadius))*backPatch;
  cloth=mix(cloth,foundation*.97+vec3(.04),inside);
  glow*=1.-inside;
  cloth=mix(cloth,linen,.85*band(patchRadius-.112,.0023)*backPatch);
}
`
