// The four mascots on one three.js stage: Piko (red), Yura (blue), Toki (yellow) and Niko (green).
// Ported from the "Mascot motion system" artifact for the mascot interplay lab
// (src/pages/lab/mascot-interplay/). Internally each mascot keeps its colour name.
// startMascots() wires the stage and its toolbar (ids prefixed "mi-") and returns a small API.
import * as THREE from 'three';

export function startMascots() {
/* ============ GLSL ============ */
const LIB=`
precision highp float;
varying vec2 vP;            // position in logo units, y down
uniform float px,time,live; // px = logo units per screen pixel
uniform vec2 off;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cov(float d){return clamp(.5-d/px,0.,1.);}
float covW(float d){float g=length(vec2(dFdx(d),dFdy(d)));return clamp(.5-d/max(g,px*.35),0.,1.);}
void lay(inout vec4 c,vec3 k,float a){c=mix(c,vec4(k,1.),a);}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float tri(vec2 p,vec2 a,vec2 b,vec2 c,float r){
  vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;
  vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y)-r;}
float cone(vec2 p,vec2 pa,vec2 pb,float ra,float rb){ // round cone from pa (ra) to pb (rb)
  p-=pa;pb-=pa;float h=dot(pb,pb);if(h<(ra-rb)*(ra-rb)+.5)return length(p)-max(ra,rb);vec2 q=vec2(dot(p,vec2(pb.y,-pb.x)),dot(p,pb))/h;q.x=abs(q.x);
  float b=ra-rb;vec2 c=vec2(sqrt(max(h-b*b,1e-4)),b);
  float k=c.x*q.y-c.y*q.x,m=dot(c,q),n=dot(q,q);
  if(k<0.)return sqrt(h*n)-ra; if(k>c.x)return sqrt(h*(n+1.-2.*q.y))-rb; return m-ra;}
float tear(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1e-3),0.,1.);
  vec2 c=a+d*t+vec2(-d.y,d.x)*.45*t*t*(1.-t);return min(length(p-a)-ra,length(p-c)-ra*(.5+.5*cos(3.14159*t))-rb*t);}
// smooth (cubic) read of an outline field, so edges stay round when enlarged
vec4 cubic(sampler2D s,vec2 uv,vec2 n){vec2 x=uv*n-.5,f=fract(x);x-=f;vec2 f2=f*f,f3=f2*f,g=1.-f;
  vec2 w0=g*g*g/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;
  vec2 p=(x-.5+w1/a)/n,q=(x+1.5+w3/b)/n;
  return (texture2D(s,p)*a.x+texture2D(s,vec2(q.x,p.y))*b.x)*a.y+(texture2D(s,vec2(p.x,q.y))*a.x+texture2D(s,q)*b.x)*b.y;}
// lids: x top 0..1, y bottom 0..1, z tilt, w smile. Positive = covered
float lids(vec2 q,float h,vec4 l){
  float u=(-h*1.02+l.x*2.04*h+l.z*q.x)-q.y;
  float xx=q.x/h;
  float lo=q.y-(h*1.02-l.y*2.04*h*(1.-l.w*.42*xx*xx));
  return max(u,lo);}
`;
const VERT=`varying vec2 vP;uniform vec2 off;void main(){vP=position.xy;gl_Position=projectionMatrix*vec4(position.xy+off,0.,1.);}`;
const EYE=`uniform vec4 eye,eye2,lid,pup;`; // eye: cx cy rot scale | eye2: sx sy white-grow - | pup: ox oy scale squash

const RED=LIB+EYE+`
uniform vec4 body,hips,feet;uniform float leg;uniform vec3 hole;uniform vec3 col;
void main(){
  vec2 p=vP,q=rot(-body.z)*(p-body.xy)/leg;
  float d=(length(q)-125.)*leg;
  d=smin(d,cone(p,hips.xy,feet.xy,31.7*leg,18.7*leg),5.*leg+.01);
  d=smin(d,cone(p,hips.zw,feet.zw,31.7*leg,18.7*leg),5.*leg+.01);
  vec2 e=q-hole.xy;float R=hole.z;
  float open=max(length(e)-R,lids(e,R,lid));
  vec4 c=vec4(0);
  lay(c,col,cov(max(d,-open)));
  vec2 g=e-pup.xy;g.y/=pup.w;float r=29.5*pup.z;
  float a=cov(max((length(g)-r)*pup.w,open));
  c=mix(c,vec4(0,0,0,1),a);
  float hi=cov(length((g-vec2(10.5,-12)*pup.z))-9.*pup.z);
  c.rgb=mix(c.rgb,vec3(1),hi*a);
  gl_FragColor=c;}`;

const BLUE=LIB+EYE+`
uniform sampler2D sdf;uniform vec2 texN;uniform vec4 box0;uniform vec4 drop[30];uniform vec4 dropB[30];uniform vec4 whirl;uniform vec4 sq;uniform vec4 glint;uniform vec2 core; // whirl: phase reach direction width
uniform float glue;uniform vec4 eyeB,pupB;uniform vec3 col;
float soft(float a,float b,float k){k*=1.4;float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k/6.;} // a rounder join than smin
void square(inout vec4 o,vec4 E,vec2 lids,vec2 pp){ // one upright square eye. lids: how far the white is closed from the top and the bottom
  vec2 e=(vP-E.xy)/E.w;float h=2.*sq.y,y0=-sq.y+h*lids.x,y1=sq.y-h*lids.y,hy=max(.5*(y1-y0),0.);
  float open=box(e-vec2(0,.5*(y0+y1)),vec2(sq.x,hy),min(sq.z,hy)),a=cov(open*E.w)*smoothstep(0.,1.5,hy);lay(o,vec3(1),a);
  vec2 g=e-pp;float b=min(a,cov(max(box(g,vec2(sq.w),sq.w*glint.w),open)*E.w));lay(o,vec3(0),b);
  o.rgb=mix(o.rgb,vec3(1),b*cov(length(g-glint.xy*sq.w)-glint.z*sq.w));}
vec2 S(vec2 p){vec2 c=clamp(p,box0.xy+4.,box0.xy+box0.zw-4.);return cubic(sdf,(c-box0.xy)/box0.zw,texN).xy+length(p-c);}
void main(){
  vec2 s=S(vP);float d=soft(s.x,s.y,.01+glue);  // body and crest, or the two drops: soft where they touch
  if(whirl.w>.3){ // three tapering arms on a log spiral around the core
    vec2 c=vP-core;float r=max(length(c),1.),n=2.0943951;
    float m=mod(atan(c.y,c.x)-whirl.x+whirl.z*2.3*log(r/60.)+n*.5,n)-n*.5;
    float arm=abs(m)*r*.399-whirl.w*(1.-r*r/(whirl.y*whirl.y));
    d=smin(d,arm,42.);}
  for(int i=0;i<30;i++){
    if(drop[i].z<.4||length(vP-drop[i].xy)>drop[i].z*3.+130.)continue;
    d=soft(d,tear(vP,drop[i].xy,dropB[i].xy,drop[i].z,dropB[i].z),dropB[i].w);}
  vec4 o=vec4(0);lay(o,col,covW(min(d,20.)));
  square(o,eye,eye2.zw,pup.xy);if(eyeB.w>.03)square(o,eyeB,eyeB.zz*vec2(.56,.46),pupB.xy);
  gl_FragColor=o;}`;

const YELLOW=LIB+EYE+`
uniform sampler2D sdf;uniform vec2 texN;uniform vec4 box0;uniform vec3 col,glint;
float F(vec2 p){vec2 c=clamp(p,box0.xy+4.,box0.xy+box0.zw-4.);return cubic(sdf,(c-box0.xy)/box0.zw,texN).x+length(p-c);}
void main(){
  float d=F(vP);
  vec4 o=vec4(0);lay(o,col,covW(min(d,20.)));
  vec2 e=rot(-eye.z)*(vP-eye.xy)/eye.w;float sy=eye2.y; // sy: 1 open, 0 shut. The two long sides close on the middle, so it stays a triangle
  float open=tri(e,vec2(-26,-eye2.z*sy),vec2(-26,eye2.z*sy),vec2(eye2.w,0),10.*sy);
  float a=cov(open*eye.w)*smoothstep(.02,.09,sy);lay(o,vec3(1),a);
  vec2 g=e-pup.xy;float z=pup.z;
  vec2 A=mix(vec2(-12,16),vec2(-14.12,24.46),pup.w);float b=min(a,cov(max(tri(g,vec2(A.x,-A.y)*z,A*z,vec2(mix(14.,28.25,pup.w),0)*z,mix(3.6,5.,pup.w)*z),open)*eye.w));
  lay(o,vec3(0),b);
  o.rgb=mix(o.rgb,vec3(1),b*cov(length(g-glint.xy*z)-glint.z*z));
  gl_FragColor=o;}`;

const GREEN=LIB+`
uniform vec4 knot,ringA,ringB,rad,apart,kidA,kidB,kidAt,kidCut;uniform vec2 cut; // kid: angle len- len+ halfWidth of the two new partners, kidAt: their places, kidCut: opening angle A, B, loop radius
uniform vec3 bend; // apart: centre of ring A, centre of ring B | cut: opening angle of the end of ring A, how far its arms draw back
uniform vec4 ey[8];uniform vec4 look[8];uniform vec4 lid4[8];uniform vec3 col;
// knot: cx cy rot scale | ring: angle len- len+ halfWidth, rad: loop radii | bend: twist gap fuse
vec2 ring(vec2 p,vec4 r,vec2 R,vec2 c){vec2 q=rot(-r.x)*p;float d=abs(cone(q,vec2(-r.y,0),vec2(r.z,0),R.x,R.y))-r.w;
  if(c.x>.001){float y=abs(q.y),x=r.z-c.y;vec2 E=c.y>.0?vec2(x,mix(R.x,R.y,(x+r.y)/(r.y+r.z))):vec2(r.z,0)+R.y*vec2(cos(c.x),sin(c.x)); // the open end: two round arm tips
    if(c.y>.0?q.x>x:(q.x>r.z||c.x>1.571)&&atan(y,q.x-r.z)<c.x)d=mix(d,length(vec2(q.x,y)-E)-r.w,smoothstep(0.,.4,c.x));} // the seam opens and closes softly
  return vec2(d,q.y);}
void main(){
  vec2 p=vP;
  p=(p-knot.xy)/knot.w;
  p=rot(-knot.z-bend.x*exp(-dot(p,p)/9000.))*p;
  vec2 A=ring(p-apart.xy,ringA,rad.xy,cut),B=ring(p-apart.zw,ringB,rad.zw,vec2(kidCut.w,0));if(ringB.w<2.5&&live>.5)B=vec2(1e4,1);
  if(kidA.w>2.5){vec2 k=ring(p-kidAt.xy,kidA,kidCut.zz,vec2(kidCut.x,0));if(k.x<A.x)A=k;}
  if(kidB.w>2.5){vec2 k=ring(p-kidAt.zw,kidB,kidCut.zz,vec2(kidCut.y,0));if(k.x<B.x)B=k;}
  float top,bot;
  if(A.y*B.y>0.){top=A.x;bot=B.x;}else{top=B.x;bot=A.x;}
  float a=bend.z>.001?cov(smin(A.x,B.x,34.*bend.z)):max(cov(top),cov(bot)*(1.-cov(top-bend.y)));
  vec4 o=vec4(0);
  for(int i=0;i<8;i++){float s=ey[i].z;if(s<.03)continue;
    vec2 g=(vP-ey[i].xy-look[i].xy)/s;
    float vis=lids(g,18.5*max(1.,look[i].z),lid4[i]);float shown=clamp((1.-lid4[i].x-lid4[i].y)*9.,0.,1.);
    float b=cov(max(length(g)-18.5*look[i].z,vis)*s)*(1.-a)*shown;
    o+=vec4(vec3(cov((length(g-mix(vec2(7.3,-7.4),vec2(6.59,-7.53)*look[i].z,look[i].w))-mix(5.3,5.64*look[i].z,look[i].w))*s)),1.)*b;}
  o=min(o+vec4(col,1.)*a,1.);
  gl_FragColor=o;}`;

/* Turns the live anchor curves into a distance field, once per frame. Row 0 and row 1 of pts are two closed curves. */
const FV=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/* The flame field: the round body plus up to 10 tongues, each a closed curve of 56 points. They melt together where they touch. */
const F_FIRE=`precision highp float;varying vec2 v;uniform sampler2D pts,tng;uniform vec4 box0;uniform vec4 tb[10];uniform vec4 bb;uniform float melt;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
void edge(vec2 p,vec2 a,vec2 b,inout float m,inout float wn){vec2 e=a-b,w=p-b,q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.);m=min(m,dot(q,q));
  float c=e.x*w.y-e.y*w.x;if(b.y<=p.y){if(a.y>p.y&&c>0.)wn+=1.;}else if(a.y<=p.y&&c<0.)wn-=1.;}
void main(){vec2 p=box0.xy+v*box0.zw;float m=1e12,wn=0.;vec2 a=texture2D(pts,vec2(191.5/192.,.25)).xy;
  float d=length(p-bb.xy)-bb.z;
  if(d<40.){for(int i=0;i<128;i++){vec2 b=texture2D(pts,vec2((float(i)+.5)/128.,.25)).xy;edge(p,a,b,m,wn);a=b;}d=abs(wn)>.5?-sqrt(m):sqrt(m);}
  for(int j=0;j<10;j++){vec4 t=tb[j];if(t.w<.5)continue;float far=length(p-t.xy)-t.z,row=(float(j)+.5)/10.,f=far;
    if(far<30.){m=1e12;wn=0.;a=texture2D(tng,vec2(55.5/56.,row)).xy;
      for(int i=0;i<56;i++){vec2 b=texture2D(tng,vec2((float(i)+.5)/56.,row)).xy;edge(p,a,b,m,wn);a=b;}
      f=abs(wn)>.5?-sqrt(m):sqrt(m);}
    d=smin(d,f,melt);}
  gl_FragColor=vec4(d,1e3,0.,1.);}`;
const F_SDF=`precision highp float;varying vec2 v;uniform sampler2D pts;uniform vec4 box0;uniform float rows;
float curve(vec2 p,float row){float m=1e12,wn=0.;vec2 a=texture2D(pts,vec2(191.5/192.,row)).xy;
  for(int i=0;i<192;i++){vec2 b=texture2D(pts,vec2((float(i)+.5)/192.,row)).xy,e=a-b,w=p-b;
    vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.);m=min(m,dot(q,q));
    float c=e.x*w.y-e.y*w.x;
    if(b.y<=p.y){if(a.y>p.y&&c>0.)wn+=1.;}else if(a.y<=p.y&&c<0.)wn-=1.;
    a=b;}
  return abs(wn)>.5?-sqrt(m):sqrt(m);}
void main(){vec2 p=box0.xy+v*box0.zw;gl_FragColor=vec4(curve(p,.25),rows>1.5?curve(p,.75):900.,0.,1.);}`;

/* ============ helpers ============ */
const $=i=>document.getElementById('mi-'+i),TAU=Math.PI*2;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
/* Smooth value: the target is eased first, then a soft spring follows it. Position, speed and
   acceleration stay continuous, so nothing jerks when a new pose interrupts an old one. */
class Spring{constructor(x=0,k=120,d=14){this.x=this.t=this.u=x;this.v=this.uv=this.imp=0;this.k=k;this.d=Math.max(d,1.22*Math.sqrt(k));this.w=1.7*Math.sqrt(k)}
  step(h){const j=this.imp*(1-Math.exp(-h*20));this.imp-=j;
    this.uv+=((this.t-this.u)*this.w*this.w-2*this.w*this.uv)*h;this.u+=this.uv*h;
    this.v+=((this.u-this.x)*this.k-this.v*this.d)*h+j;this.x+=this.v*h;return this.x}
  kick(v){this.imp+=v}}
/* Keyframed value: a fifth-order curve that starts from the current speed and lands at rest. */
class Key{constructor(x=0){this.x=x;this.v=this.a=0;this.q=null}
  set(x){this.x=x;this.v=this.a=0;this.q=null}
  to(x1,T){const d=x1-this.x,v=this.v,a=this.a;this.q=[this.x,v,a/2,(20*d-12*v*T-3*a*T*T)/(2*T**3),(-30*d+16*v*T+3*a*T*T)/(2*T**4),(12*d-6*v*T-a*T*T)/(2*T**5)];this.T=T;this.s=0;this.e=x1}
  step(h){if(!this.q)return this.x;this.s+=h;const s=this.s,c=this.q;if(s>=this.T){this.set(this.e);return this.x}
    this.x=c[0]+s*(c[1]+s*(c[2]+s*(c[3]+s*(c[4]+s*c[5]))));this.v=c[1]+s*(2*c[2]+s*(3*c[3]+s*(4*c[4]+s*5*c[5])));this.a=2*c[2]+s*(6*c[3]+s*(12*c[4]+s*20*c[5]));return this.x}}
const jerk=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(6*t-15))}; // the same curve for a plain 0..1 move
let now=0,queue=[];
const after=(s,f)=>queue.push([now+s,f]);
const tweens=new Set();
const tween=(dur,f,done)=>{const w={t:0,dur,f,done};tweens.add(w);return w};

/* ============ anchor points ============ */
const PATHS={"body": [[313.3, 164.0, 2.4, 52.0, 21.5, 26.8, 1], [392.2, 166.5, -25.4, 15.7, 41.3, -25.6, 0], [525.2, 103.0, -59.9, -1.6, 53.3, 1.4, 0], [631.6, 194.8, -2.6, -56.6, 2.1, 45.9, 0], [563.3, 309.6, 36.0, -24.8, -53.0, 36.5, 0], [379.5, 347.2, 63.0, 13.5, 33.4, -10.4, 1], [471.5, 275.1, -2.7, 42.8, 2.3, -36.4, 0], [405.0, 223.0, 30.7, 1.6, -40.3, -2.1, 0]], "crest": [[319.8, 140.3, 0.9, 14.3, -2.9, -44.8, 0], [436.2, 43.0, -52.3, 0.1, 30.9, -0.1, 0], [521.3, 83.3, -17.2, -25.6, -39.8, -7.4, 1], [417.9, 108.1, 32.5, -24.0, -20.0, 14.8, 0], [345.0, 160.0, 24.4, -3.2, -13.7, 1.8, 0]], "flame": [[771.8, 359.2, 33.8, 1.0, -56.1, -1.6, 0], [667.2, 261.9, 2.6, 57.8, -2.5, -55.4, 0], [752.6, 138.6, -43.6, 26.3, 44.4, -26.7, 0], [851.4, 19.6, 14.5, 64.4, 54.8, 36.0, 1], [854.3, 175.1, 35.2, -44.5, 28.8, -9.2, 1], [914.1, 107.8, -6.4, 30.1, 16.2, 19.3, 1], [932.1, 190.1, 2.1, -25.0, -4.2, 49.1, 0], [867.1, 321.0, 36.8, -32.9, -24.9, 22.2, 0]]};
class Outline{ // a closed curve held by a few anchors with handles
  constructor(raw){this.rest=raw.map(v=>({x:v[0],y:v[1],ix:v[2],iy:v[3],ox:v[4],oy:v[5],c:v[6]}));const r=this.rest,n=r.length;
    let L=0;this.f=r.map((a,i)=>{const b=r[(i+1)%n],s=L;L+=Math.hypot(b.x-a.x,b.y-a.y);return s}).map(s=>s/L);
    this.p=r.map(a=>({...a}));this.pull=r.map(()=>[new Spring(0,95,12),new Spring(0,95,12)])}
  polygon(V){ // place the anchors on a polygon, one on every corner; V[0] is where anchor 0 sits
    const n=V.length,l=V.map((a,i)=>Math.hypot(V[(i+1)%n][0]-a[0],V[(i+1)%n][1]-a[1])),T=l.reduce((a,b)=>a+b),at=[];let s=0;l.forEach(x=>{at.push(s/T);s+=x});
    const f=[...this.f],used=new Set([0]);for(let k=1;k<n;k++){let b=-1,bd=9;f.forEach((x,i)=>{const d=Math.abs(x-at[k]);if(!used.has(i)&&d<bd&&i>Math.max(...used)){bd=d;b=i}});if(b>0){f[b]=at[k];used.add(b)}}
    const P=f.map(x=>{let k=n-1;while(at[k]>x+1e-6)k--;const e=(k+1<n?at[k+1]:1),t=(x-at[k])/(e-at[k]),a=V[k],b=V[(k+1)%n];return[mix(a[0],b[0],t),mix(a[1],b[1],t)]});
    return this.straight(P)}
  straight(P){const n=P.length;return P.map((p,i)=>{const a=P[(i+n-1)%n],b=P[(i+1)%n];return{x:p[0],y:p[1],ix:(a[0]-p[0])/3,iy:(a[1]-p[1])/3,ox:(b[0]-p[0])/3,oy:(b[1]-p[1])/3}})}
  circle(cx,cy,R,a0){const n=this.f.length,A=this.f.map(f=>a0+f*TAU);return A.map((a,i)=>{const d1=(A[(i+1)%n]-a+TAU)%TAU,d0=(a-A[(i+n-1)%n]+TAU)%TAU,c=Math.cos(a),s=Math.sin(a),h=x=>R*4/3*Math.tan(x/4);
    return{x:cx+c*R,y:cy+s*R,ix:s*h(d0),iy:-c*h(d0),ox:-s*h(d1),oy:c*h(d1)}})}
  step(h){for(const s of this.pull){s[0].step(h);s[1].step(h)}}
  poke(x,y,vx,vy,R){this.p.forEach((a,i)=>{const g=Math.exp(-((a.x-x)**2+(a.y-y)**2)/(R*R));if(g>.02){this.pull[i][0].kick(vx*g);this.pull[i][1].kick(vy*g)}})}
  finish(){this.p.forEach((a,i)=>{const l=L.x,s=this.pull[i];a.bx=a.x;a.by=a.y;a.x+=s[0].x*l;a.y+=s[1].x*l})}
  sample(D,row,N=128){const p=this.p,n=p.length;let o=row*N*4,left=N;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],m=Math.round(left/(n-i));left-=m;
      const x1=a.x+a.ox,y1=a.y+a.oy,x2=b.x+b.ix,y2=b.y+b.iy;
      for(let k=0;k<m;k++){const t=k/m,u=1-t,A=u*u*u,B=3*u*u*t,C=3*u*t*t,E=t*t*t;D[o]=A*a.x+B*x1+C*x2+E*b.x;D[o+1]=A*a.y+B*y1+C*y2+E*b.y;o+=4}}}
}
const blendA=(o,a,b,t)=>{for(const k of['x','y','ix','iy','ox','oy'])o[k]=a[k]+(b[k]-a[k])*t};
const carry=(o,a,W)=>{const p=W(a.x,a.y),i=W(a.x+a.ix,a.y+a.iy),q=W(a.x+a.ox,a.y+a.oy);o.x=p[0];o.y=p[1];o.ix=i[0]-p[0];o.iy=i[1]-p[1];o.ox=q[0]-p[0];o.oy=q[1]-p[1]};
/* Track keeps a short history of pose values, so far anchors can follow later than near ones. */
class Track{constructor(n,len=110){this.b=Array.from({length:len},()=>new Float32Array(n));this.h=0}
  put(v){this.h=(this.h+this.b.length-1)%this.b.length;this.b[this.h].set(v)}
  at(i){return this.b[(this.h+Math.min(this.b.length-1,Math.max(0,Math.round(i))))%this.b.length]}}
let showPts=false;

/* ============ gaze, shared by all ============ */
const ptr={x:0,y:0,vx:0,vy:0,last:-9,on:false},interest={x:0,y:0,t:-9,by:''};
const notice=(m,dx=0,dy=0)=>{interest.x=m.off.x+m.c.x+dx;interest.y=m.off.y+m.c.y+dy;interest.t=now;interest.by=m.name};
class Eye{
  constructor(m,reach,rest,attn){Object.assign(this,{m,reach,rest,attn});
    this.x=new Spring(rest[0],240,24);this.y=new Spring(rest[1],240,24);this.size=new Spring(1,160,15);
    this.top=new Spring(0,420,38);this.bot=new Spring(0,300,30);this.tilt=new Spring(0,160,20);this.smile=new Spring(0,120,20);
    this.blinkT=rnd(1,3);this.b=0;this.nextB=0;this.gl=[0,0];this.glT=0;this.mood={top:0,bot:0,tilt:0,smile:0,size:1};this.hold=null}
  feel(o,sec){if(this.pure&&(o.bot||0)>.3)this.blink(); // Blue and Yellow show a smile as a blink
    Object.assign(this.mood,{top:0,bot:0,tilt:0,smile:0,size:1},o);if(this.mood.size>1.1)this.b=0;const id=this.fid=(this.fid||0)+1;
    if(sec)after(sec,()=>{if(this.fid===id)Object.assign(this.mood,{top:0,bot:0,tilt:0,smile:0,size:1})})}
  blink(n=1){if(this.mood.size>1.1||now<(this.m.build||0)-.9)return;this.b=.0001;this.nextB=n-1}
  lookAt(x,y,sec){this.hold={x,y,until:now+sec}}
  step(h,ex,ey){ // ex,ey: world position of this eye
    let tx,ty,k=1;
    if(this.hold&&now<this.hold.until){tx=this.hold.x;ty=this.hold.y}
    else if(now-interest.t<1.5&&interest.by!==this.m.name&&this.attn>this.dice){tx=interest.x;ty=interest.y}
    else if(ptr.on&&now-ptr.last<2.6){tx=ptr.x;ty=ptr.y}
    else{if(now>this.glT){this.glT=now+(this.pace||1)*rnd(1.2,3.2);this.dice=Math.random();
        const o=pick(cast);this.gl=Math.random()<.45&&o!==this.m?[o.off.x+o.c.x-ex,o.off.y+o.c.y-ey]:[rnd(-300,300),rnd(-150,140)]}
      tx=ex+this.gl[0];ty=ey+this.gl[1];k=.9}
    let dx=tx-ex,dy=ty-ey;const l=Math.hypot(dx,dy)||1,s=k*Math.min(1,l/110);
    this.dx=dx/l*s;this.dy=dy/l*s;
    if(this.cross&&L.x>.5){ // one axis at a time: return to the centre, then leave along the other axis
      const w=Math.abs(this.dx)>Math.abs(this.dy)*(this.axis?1.3:.77)?0:1,c=this.axis?this.y:this.x;
      if(w!==this.axis){this.dx=this.dy=0;if(Math.abs(c.x)<.3&&Math.abs(c.v)<5)this.axis=w}
      else{const v=w?this.dy:this.dx,q=Math.abs(v)<.25?0:Math.sign(v)*Math.max(.7,Math.abs(v));this.dx=w?0:q;this.dy=w?q:0}}
    this.x.t=mix(this.rest[0],this.dx*this.reach[0],L.x);this.y.t=mix(this.rest[1],this.dy*this.reach[1],L.x);
    this.x.step(h);this.y.step(h);
    const m=this.mood;this.size.t=mix(1,m.size,L.x);this.size.step(h);this.tilt.t=m.tilt*L.x;this.tilt.step(h);this.smile.t=m.smile;this.smile.step(h);
    if(this.b>0){this.b+=h/(this.slow||1);if(this.b>.24){this.b=0;if(this.nextB>0){const n=this.nextB;after(.06,()=>this.blink(n))}}}
    if(L.x>.5&&(this.blinkT-=h)<0){this.blinkT=rnd(2.4,6);this.blink(Math.random()<.22?2:1)}
    this.top.t=m.top*L.x;this.bot.t=m.bot*L.x;this.top.step(h);this.bot.step(h);
    const c=this.b>0?Math.min(1,1.25*Math.sin(Math.min(1,this.b/.24)*Math.PI)**2):0;
    this.shut=c;
    this.lt=clamp(mix(this.top.x,Math.max(this.top.x,.64),c),0,1);this.lb=clamp(mix(this.bot.x,Math.max(this.bot.x,.38),c),0,1);
  }
}
const LIGHT=[.356,-.407,.305]; // one light for all four, upper right: where the white dot sits on a pupil and its size, in half pupils
const L=new Spring(1,30,11); // 1 = alive, 0 = exact logo pose

/* ============ air ============ */
const air={base:.15,gust:new Key(0),x:.15,s:new Spring(.15,130,22)};
function gust(dir,str=1){
  air.gust.to(dir*str,.45);after(1.1,()=>air.gust.to(0,1));
  after(.3,()=>{red.brace(dir);green.brace();blue.body.poke(blue.c.x,120,dir*330*str,0,260);blue.k.x.kick(dir*90*str)});
}

/* ============ Red: curious ============ */
const red={name:'red',c:{x:155,y:184},off:{x:0,y:0},x:new Spring(0,90,15),y:new Spring(0,130,15),tilt:new Spring(0,90,13),
  grow:new Key(1),open:new Key(1),legs:new Key(1),app:new Spring(1,130,14),
  feet:[{h:38.5,x:38.5,y:0,s:null},{h:264,x:264,y:0,s:null}],air:0,vy:0,jump:false,busy:0,
  init(){this.eye=new Eye(this,[43,40],[33.6,-14.5],.9)},
  walk(dx){const o=dx>0?[1,0]:[0,1];o.forEach((i,n)=>after(n*.17,()=>{const f=this.feet[i];f.s={a:f.x,b:f.h+dx,t:0}}))},
  acts:{
    'Inspect'(m,to){m.busy=now+2.9;const t=to||pick([blue,yellow,green]);let dx=t.off.x+t.c.x-m.off.x-m.c.x;const s=dx>=0?1:-1,low=t.off.y+t.c.y-m.off.y-m.c.y>200;
      m.walk(38*s);m.x.t=50*s;m.y.t=low?14:6;m.tilt.t=.17*s;m.eye.lookAt(t.off.x+t.c.x,t.off.y+t.c.y,2.6);
      after(.7,()=>m.eye.feel({top:.3,bot:.22,size:.86},.75));after(1.5,()=>{m.eye.feel({size:1.25},.9);m.eye.blink(2)});
      after(2.5,()=>{m.walk(0);m.x.t=m.y.t=m.tilt.t=0;})},
    'Tiptoe'(m){m.busy=now+2.2;m.y.t=9;after(.22,()=>{m.y.t=-30;const d=pick([-1,1]);m.eye.lookAt(m.off.x+m.c.x+300*d,m.off.y-120,.75);
      after(.8,()=>m.eye.lookAt(m.off.x+m.c.x-300*d,m.off.y-120,.75))});after(1.95,()=>{m.y.t=0;})},
    'Hop'(m){if(m.jump)return;m.busy=now+1.2;m.y.t=16;m.eye.feel({bot:.2,smile:1},.9);after(.2,()=>{m.y.t=0;m.jump=true;m.vy=-470})},
    'Double take'(m){m.busy=now+1.9;const s=pick([-1,1]);m.eye.lookAt(m.off.x+m.c.x-250*s,m.off.y+m.c.y,.5);m.tilt.t=-.05*s;
      after(.5,()=>{m.tilt.t=.15*s;m.tilt.kick(3*s);m.eye.feel({size:.72},.8);m.eye.lookAt(m.off.x+m.c.x+400*s,m.off.y+m.c.y,1);m.x.kick(-260*s)});
      after(1.6,()=>{m.tilt.t=0;})},
    'Build'(m){m.busy=now+3;building(m,2.4);m.grow.set(.02);m.open.set(0);m.legs.set(0);m.app.x=m.app.u=m.app.t=m.app.v=0;m.y.x=m.y.u=m.y.t=26;m.grow.to(1,.55);
      after(.62,()=>m.open.to(1,.6));after(.95,()=>{m.legs.to(1,.55);m.y.t=0});after(1.25,()=>{m.app.t=1;m.eye.feel({size:1.1},.6)});after(1.75,()=>{m.eye.blink(2)})}},
  brace(d){if(this.busy>now)return;this.tilt.kick(d*1.3);this.x.kick(d*90);this.eye.feel({top:.33,bot:.25},.9)},
  splashed(){this.y.kick(150);this.tilt.kick(pick([-2.4,2.4]));this.eye.feel({top:.42,bot:.35},.5);this.eye.blink(2)},
  land(){this.jump=false;this.air=0;this.y.kick(330);notice(this,0,60);
    after(.12,()=>{blue.puff.kick(60);blue.k.y.kick(-170);blue.k.st.kick(1.4);green.thump();yellow.flare.kick(2.2)})},
  step(h){
    [this.x,this.y,this.tilt,this.grow,this.open,this.legs,this.app].forEach(s=>s.step(h));
    if(this.jump){this.vy+=1650*h;this.air+=this.vy*h;if(this.air>=0)this.land()}
    const ex=this.off.x+155+this.x.x,ey=this.off.y+182+this.y.x+this.air;this.eye.step(h,ex,ey);
    for(const f of this.feet){if(f.s){f.s.t+=h/.34;const t=Math.min(1,f.s.t);f.x=mix(f.s.a,f.s.b,jerk(t));f.y=-(Math.sin(t*Math.PI)**2)*20;if(t>=1)f.s=null}else f.y=0}
  },
  // The body is always a true circle and the ring keeps one thickness. Each leg starts deep inside the ring, on the line from the
  // centre to its foot, so it meets the edge at a right angle wherever the body goes and no bump or notch can show.
  put(u){const e=this.eye,l=L.x,gr=mix(1,this.grow.x,l),lg=mix(1,this.legs.x,l),W=air.x*l;
    const tilt=(this.tilt.x+e.x.x/43*.05*(e.dx?1:0)+W*.045)*l,bx=155+(this.x.x+W*5)*l,by=184+(this.y.x+this.air+Math.sin(now*1.7)*.8)*l,fa=this.air*l,f=this.feet;
    u.body.value.set(bx,by,tilt,0);u.leg.value=gr;
    const leg=(x,y,hx,hy)=>{const dx=x-bx,dy=y-by,D=Math.hypot(dx,dy)||1,n=90*gr,t=mix(n,Math.max(D,150),lg);return[mix(hx,bx+dx/D*n,l),mix(hy,by+dy/D*n,l),bx+dx/D*t,by+dy/D*t]};
    const a=leg(mix(38.5,f[0].x,l)+(this.air?-this.vy*.012:0)*l,325+f[0].y*l+fa*.92,97.2,253),b=leg(mix(264,f[1].x,l)+(this.air?this.vy*.012:0)*l,324+f[1].y*l+fa*.92,207.9,254.8);
    u.hips.value.set(a[0],a[1],b[0],b[1]);u.feet.value.set(a[2],a[3],b[2],b[3]);
    u.hole.value.set(0,-1.5*(1-l),Math.max(.01,77.3*mix(1,Math.min(1,this.open.x),l)));
    const z=Math.max(.01,e.size.x*mix(1,this.app.x,l)),m=Math.hypot(e.x.x,e.y.x)||1,k=mix(1,Math.min(1,Math.max(0,74-29.5*z)/m),l); // a wide pupil stays inside the ring
    u.lid.value.set(e.lt,e.lb,e.tilt.x,e.smile.x);u.pup.value.set(e.x.x*k,e.y.x*k,z,1)}
};

/* ============ Blue: living liquid that never stops swimming ============
   It moves in small curves around its place. The square eye stays upright and square. The pupil slides round its edge first,
   then the body turns to follow, and a hooked tail grows behind it with speed. Bubbles leave the body, drift, and vanish or merge back. */
const E0={x:544.5,y:187.5},HX=-64,HY=10;
// Blue's outline as 192 points, in thousandths of the body radius, starting at the tip. The front is a true circle. Each side leaves it with the same curvature
// and changes it gradually up to the tip, so there is no flat part and no corner. HOOKED: the full tail. PLAIN: the shape it passes through when the hook changes sides
const HOOKED=[-1600,360,-1602,353,-1604,342,-1606,327,-1609,310,-1611,290,-1612,268,-1613,245,-1612,221,-1610,195,-1606,168,-1600,139,-1593,110,-1584,81,-1572,51,-1559,20,-1543,-10,-1526,-41,-1506,-71,-1485,-101,-1462,-131,-1437,-161,-1410,-191,-1382,-220,-1353,-249,-1322,-278,-1290,-306,-1257,-335,-1224,-364,-1189,-392,-1154,-421,-1117,-450,-1080,-479,-1043,-509,-1004,-538,-965,-568,-926,-598,-886,-628,-844,-659,-803,-689,-760,-719,-716,-748,-672,-777,-626,-806,-579,-833,-530,-859,-481,-884,-430,-907,-377,-929,-323,-948,-268,-964,-211,-978,-153,-988,-94,-996,-35,-999,4,-1000,44,-999,83,-996,122,-992,162,-987,200,-980,239,-971,277,-961,314,-949,352,-936,388,-922,424,-906,460,-888,494,-869,528,-849,561,-828,593,-805,625,-781,655,-756,684,-729,712,-702,740,-673,766,-643,790,-613,814,-581,836,-549,857,-515,877,-481,895,-446,912,-410,927,-374,941,-337,954,-300,965,-262,975,-224,983,-185,989,-146,994,-107,998,-68,1000,-29,1000,11,999,50,996,89,992,129,986,168,978,206,970,245,959,283,947,320,934,357,919,394,903,430,885,465,866,500,846,533,824,566,801,598,777,630,752,660,725,689,697,717,668,744,639,770,608,794,576,817,543,840,510,860,476,880,441,898,405,914,368,930,332,943,294,956,256,967,218,976,179,984,140,990,101,995,62,998,23,1000,-17,1000,-56,998,-96,995,-135,991,-220,976,-266,964,-310,951,-354,935,-396,918,-437,899,-477,879,-516,857,-553,833,-589,808,-624,783,-657,756,-689,728,-720,700,-750,671,-778,642,-806,612,-832,583,-858,553,-884,524,-909,494,-934,466,-958,438,-983,410,-1008,384,-1033,359,-1058,335,-1084,312,-1111,291,-1138,271,-1166,254,-1194,238,-1222,225,-1251,215,-1280,206,-1309,201,-1337,198,-1365,197,-1392,199,-1418,204,-1443,210,-1466,219,-1487,229,-1507,241,-1524,254,-1540,268,-1553,282,-1565,296,-1575,310,-1583,323,-1589,335,-1594,346,-1598,355],
  PLAIN=[-1620,0,-1615,-2,-1606,-4,-1596,-8,-1583,-13,-1569,-18,-1554,-24,-1537,-31,-1520,-38,-1502,-46,-1483,-55,-1463,-65,-1443,-76,-1422,-87,-1401,-99,-1379,-112,-1357,-126,-1334,-141,-1312,-157,-1289,-173,-1265,-191,-1242,-209,-1218,-228,-1195,-248,-1171,-269,-1147,-290,-1123,-312,-1099,-336,-1075,-359,-1051,-383,-1026,-408,-1001,-434,-976,-460,-951,-486,-925,-512,-899,-539,-873,-566,-846,-594,-818,-621,-789,-648,-760,-675,-730,-702,-699,-728,-667,-754,-634,-780,-600,-804,-565,-828,-528,-851,-491,-872,-452,-892,-412,-911,-371,-929,-329,-944,-286,-958,-242,-970,-200,-980,-158,-987,-116,-993,-73,-997,-31,-1000,12,-1000,55,-998,97,-995,140,-990,182,-983,224,-975,265,-964,306,-952,346,-938,386,-922,425,-905,463,-886,501,-866,537,-843,573,-820,607,-794,641,-768,673,-740,704,-710,734,-680,762,-648,789,-615,814,-580,838,-545,861,-509,882,-472,901,-434,919,-395,935,-355,949,-315,962,-274,972,-233,982,-191,989,-149,994,-107,998,-64,1000,-21,1000,21,998,64,994,107,989,149,982,191,972,233,962,274,949,315,935,355,919,395,901,434,882,472,861,509,838,545,814,580,789,615,762,648,734,680,704,710,673,740,641,768,607,794,573,820,537,843,501,866,463,886,425,905,386,922,346,938,306,952,265,964,224,975,182,983,140,990,97,995,55,998,12,1000,-31,1000,-73,997,-116,993,-158,987,-200,980,-286,958,-329,944,-371,929,-412,911,-452,892,-491,872,-528,851,-565,828,-600,804,-634,780,-667,754,-699,728,-730,702,-760,675,-789,648,-818,621,-846,594,-873,566,-899,539,-925,512,-951,486,-976,460,-1001,434,-1026,408,-1051,383,-1075,359,-1099,336,-1123,312,-1147,290,-1171,269,-1195,248,-1218,228,-1242,209,-1265,191,-1289,173,-1312,157,-1334,141,-1357,126,-1379,112,-1401,99,-1422,87,-1443,76,-1463,65,-1483,55,-1502,46,-1520,38,-1537,31,-1554,24,-1569,18,-1583,13,-1596,8,-1606,4,-1615,2],BN=192;
const blue={name:'blue',c:{x:482,y:197},off:{x:0,y:0},busy:0,nextB:1,R:110,
  k:{x:new Spring(HX,34,9),y:new Spring(HY,34,9),st:new Spring(0,60,10),q:new Spring(0,30,8),cap:new Spring(0,26,9),ang:new Key(0),size:new Key(1),prim:new Key(0),wph:new Key(0),wR:new Key(0),wW:new Key(0)},wdir:1,
  puff:new Spring(0,90,11),app:new Spring(1,130,14),
  s:{x:0,y:0,a:-.6,av:0,dir:1,V:new Spring(30,16,8),T:new Spring(0,18,9),next:0,go:0},spin:0,pa:new Key(-.6),hook:new Spring(1,26,9),
  // yin yang: apart 0..1, phi: the angle of this drop round the middle, eye2: 1 when the second eye is open, twin: size of the other drop
  two:false,apart:new Key(0),phi:0,om:0,omT:0,eye2:new Key(0),T2:new Spring(0,14,8),run:new Spring(0,10,7),noTail:0,twin:new Key(1),gapE:94,pairId:0,
  perch:[[588,51,20.5,546,82],[618,91.5,12,594,92.5],[382.5,276.5,17,425,250]],drops:[],
  init(){this.eye=new Eye(this,[14,14],[8.5,-.7],.55);this.eye.slow=1.3;this.eye.pure=1;this.hd=new Track(1,220);for(const b of this.hd.b)b[0]=this.s.a;this.body=new Outline(PATHS.body);this.crest=new Outline(PATHS.crest);
    const q=78;this.sqB=this.body.polygon([[-q,0],[-q,-q],[q,-q],[q,q],[-q,q]]);
    this.logoS=new Float32Array(BN*4);this.body.sample(this.logoS,0,BN);this.sqS=new Float32Array(BN*4);const q0=this.body.p;this.body.p=this.sqB;this.body.sample(this.sqS,0,BN);this.body.p=q0},
  base(){return[E0.x+this.k.x.x+this.s.x,E0.y+this.k.y.x+this.s.y]},
  core(){const[x,y]=this.base(),e=this.two?this.apart.x*this.gapE:0;return[x+Math.cos(this.phi)*e,y+Math.sin(this.phi)*e]}, // the centre of the drop with the first eye
  part(R){const e=this.apart.x*this.gapE;if(e<.5)return R;let a=R*.7,b=R;for(let i=0;i<18;i++){const r=(a+b)/2,q=Math.min(1,e/r),A=2*Math.PI*r*r-(2*r*r*Math.acos(q)-2*e*r*Math.sqrt(1-q*q));if(A>Math.PI*R*R)b=r;else a=r}return(a+b)/2}, // both drops together always hold the same amount of liquid
  neck(){const q=this.apart.x*this.gapE/Math.max(1,this.R);return(44*smooth(.05,.5,q)*(1-smooth(.98,1.16,q))+9*smooth(.9,1.1,q))*L.x}, // it stretches, gets thin and lets go
  join(T=.5){this.pairId++;this.T2.t=0;this.eye2.to(0,.16);this.k.cap.t=1;this.omT=0;this.apart.to(0,T);this.busy=Math.max(this.busy,now+T+.4);const id=this.pairId;after(T+.05,()=>{if(id===this.pairId){this.two=false;this.k.cap.t=0}})}, // when something else needs one Blue
  tail(h){this.s.T.t=now<this.noTail||this.k.prim.x>.4?0:1;this.run.t=smooth(31,60,this.s.V.x);this.run.step(h);this.T2.step(h)}, // T: 1 tail, 0 melted in (only inside Burst and Whirlpool). run: 0 slow, 1 full length
  orbit(h){const s=this.s,k=this.k;for(const q of[this.apart,this.eye2,this.twin])q.step(h);this.om+=(this.omT-this.om)*(1-Math.exp(-2.2*h));this.phi+=this.om*h;
    const d=this.dir2,to=this.phi+d*Math.PI/2;this.pa.q=null;this.pa.x+=wrap(to+.2*d-this.pa.x)*(1-Math.exp(-7*h));this.pa.v=this.pa.a=0;
    s.av+=(11*wrap(to+.6*this.om-s.a)-6.6*s.av)*h;s.a+=s.av*h;s.V.t=Math.abs(this.omT)>.1?90:24;s.V.step(h);s.x*=1-1.4*h;s.y*=1-1.4*h;s.next=now+.25;
    this.tail(h);s.T.step(h);this.hook.t=d;this.hook.step(h);this.hd.put([s.a])},
  swim(h){if(this.two)return this.orbit(h);const s=this.s,busy=this.busy>now;
    const hx=(this.eye.dx||0)*13+air.x*10,hy=(this.eye.dy||0)*10,dx=hx-s.x,dy=hy-s.y,seen=ptr.on&&now-ptr.last<2.6; // it stays near home, and home leans towards whatever it watches
    if(this.spin){this.pa.q=null;this.pa.v+=(this.spin-this.pa.v)*h*4;this.pa.x+=this.pa.v*h;this.pa.a=0;s.next=now+.3}
    else{if(now>s.next){ // 1. the pupil picks a new direction and slides there along the edge
        s.next=now+(busy?rnd(1.6,2.2):rnd(2.1,3.3));if(Math.random()<.22)s.dir*=-1;if(seen)s.dir*=-1;
        const to=seen?Math.atan2(this.eye.dy,this.eye.dx)+s.dir*.6:Math.hypot(dx,dy)>20?Math.atan2(dy,dx)+s.dir*rnd(.2,.7):this.pa.x+s.dir*rnd(1,1.7);
        this.pa.to(this.pa.x+clamp(wrap(to-this.pa.x),-2.5,2.5),1.05);s.go=now+.55}
      this.pa.step(h)}
    s.V.t=busy?20:now>s.go&&now<s.go+1.35?92:30; // 3. then it swims that way
    s.av+=(11*wrap(this.pa.x-s.a)-6.6*s.av)*h; // 2. the body turns after the pupil
    s.V.step(h);s.a+=s.av*h;s.x+=Math.cos(s.a)*s.V.x*h;s.y+=Math.sin(s.a)*s.V.x*h;{const u=s.x-hx,v=s.y-hy,d=Math.hypot(u,v)||1,p=5*Math.max(0,d-24)*h/d;s.x-=u*p;s.y-=v*p} // a soft bowl keeps the loops small

    this.tail(h);if(Math.abs(s.av)>.3)this.hook.t=Math.sign(s.av);this.hook.step(h);s.T.step(h);this.hd.put([s.a]);
  },
  pupil(){const c=Math.cos(this.pa.x),q=Math.sin(this.pa.x),k=18/Math.max(Math.abs(c),Math.abs(q));return[c*k,q*k]}, // on the edge of the square, sides and corners
  add(d){if(this.drops.length<30)this.drops.push({life:0,x:this.core()[0],y:this.core()[1],r:0,tx:0,ty:0,seed:rnd(9),...d})},
  emit(x,y,vx,vy,r){this.add({kind:'fly',x,y,vx,vy,r})},
  toss(tgt,x,y,r){const T=rnd(1,1.2),gx=tgt.off.x+tgt.c.x-this.off.x-x,gy=tgt.off.y+tgt.c.y-this.off.y-y;this.emit(x,y,gx/T,gy/T-.5*620*T,r)},
  // lava-lamp bubble: 'gone' shrinks away at the top, otherwise it cools and sinks back
  bubble(o={}){let a=0;for(let i=0;i<8;i++){a=Math.random()<.7?-Math.PI/2+rnd(-1.1,1.1):rnd(TAU);if(!this.drops.some(d=>d.kind==='lava'&&(d.e||0)<this.R*1.5&&Math.abs(Math.atan2(Math.sin(d.a-a),Math.cos(d.a-a)))<1)&&Math.abs(wrap(a-this.s.a-Math.PI))>1.2)break}
    this.add({kind:'lava',a,D:rnd(70,135),r0:rnd(12,27),T:rnd(6.8,10.5),gone:Math.random()<.5,...o})},
  newPose(){this.bubble({r0:rnd(16,26)})},
  calm(sec){this.nextB=now+sec},
  acts:{
    'Burst'(m){m.busy=now+4;m.noTail=now+2.5;m.calm(4.3);const k=m.k;k.cap.t=1;k.q.t=1;m.eye.feel({size:.85},.9);
      after(.62,()=>k.size.to(.88,.24));
      after(.88,()=>{k.cap.t=0;k.q.t=0;k.size.to(.8,.5);m.eye.feel({size:1.3},1.2);const n=12;for(let i=0;i<n;i++){const a=i/n*TAU+rnd(-.3,.3),big=i%3===0;m.add({kind:'burst',a,D:big?rnd(112,134):rnd(130,188),r0:big?rnd(25,33):rnd(8,19),life:-rnd(.07)})}notice(m)});
      after(2.35,()=>k.size.to(1.04,.7));after(3.05,()=>{k.size.to(1,.6);m.eye.feel({bot:.42,smile:1},1)})},
    'Whirlpool'(m){m.busy=now+4.6;m.noTail=now+3.6;m.calm(4.6);const k=m.k,d=m.wdir=pick([-1,1]);k.cap.t=1;k.size.to(.9,.5);k.wph.set(rnd(TAU));k.wR.set(44);k.wW.set(0);m.eye.feel({size:.9},.5);
      after(.35,()=>{k.wph.to(k.wph.x+d*TAU*2.1,4);k.wR.to(216,1.6);k.wW.to(30,1.1);m.spin=d*4.2;m.eye.feel({size:1.2},1.8);notice(m)});
      after(2.15,()=>{for(let i=0;i<5;i++){const a=i/5*TAU+rnd(.6);m.add({kind:'burst',a,D:rnd(150,185),r0:rnd(7,14),spin:d*1.1})}});
      after(2.5,()=>{k.wR.to(58,1.25);k.size.to(1.08,1.2)});after(3.1,()=>{k.wW.to(0,.7);m.spin=0});
      after(3.75,()=>{k.cap.t=0;k.size.to(1,.7);k.st.kick(1.6);m.eye.feel({bot:.4,smile:1},1.1)})},
    'Lava lamp'(m){m.busy=now+4.4;m.calm(3.2);const k=m.k;k.st.t=.1;k.y.t=HY+22;m.eye.feel({top:.16},3);
      [[-.28,34,150,4.6],[.3,26,138,4.2],[-.02,40,158,5],[.62,18,128,3.8],[-.7,22,124,4.3]].forEach(([a,r0,D,T],i)=>after(i*.42,()=>m.bubble({a:-Math.PI/2+a,r0,D,T,gone:i%2===1})));
      after(.8,()=>m.bubble({a:Math.PI/2+.25,r0:24,D:112,T:4.4,gone:false}));after(3.4,()=>{k.st.t=0;k.y.t=HY})},
    'Split'(m){m.busy=now+4.2;m.calm(4);const k=m.k,s=pick([-1,1]);k.cap.t=.6;k.st.t=-.12;m.eye.feel({size:.9},.4);
      after(.3,()=>{m.add({kind:'half',a:s>0?0:Math.PI,D:186,r0:58,T:3.7,spin:-s*2.9});k.x.t=HX-s*46;m.eye.feel({size:1.2},1)});after(.8,()=>{k.st.t=0;k.cap.t=0;notice(m)});
      after(1.2,()=>m.eye.follow='half');after(3,()=>{k.x.t=HX});after(3.6,()=>{m.eye.follow=null;k.st.kick(1.3);m.eye.feel({bot:.42,smile:1},1.1)})},
    'Yin yang'(m){if(m.two)return;m.busy=now+10.6;m.calm(3.4);const k=m.k,id=++m.pairId,at=(t,f)=>after(t,()=>{if(id===m.pairId)f()}),d=m.dir2=m.s.av<-.2?-1:m.s.av>.2?1:pick([-1,1]);
      nextPair=now+rnd(28,34);k.cap.t=1;k.x.t=HX-24;m.eye.feel({size:.95},.4);m.apart.set(0);m.eye2.set(0);m.twin.set(.55);m.om=m.omT=0;m.T2.x=m.T2.u=m.T2.t=m.T2.v=m.T2.uv=0;
      at(.45,()=>{m.phi=m.s.a-d*Math.PI/2;m.two=true;m.twin.to(1,.7);m.apart.to(1,1.7);notice(m)}); // it draws itself together, then pulls apart to both sides
      at(1.1,()=>m.omT=.95*d);
      at(1.75,()=>{const[x,y]=m.base(),u=m.phi+Math.PI/2;for(let i=0;i<4;i++){const q=(i-1.5)*13;m.add({kind:'bead',x:x+Math.cos(u)*q,y:y+Math.sin(u)*q,vx:Math.cos(u)*q*1.6,vy:Math.sin(u)*q*1.6,r0:[4,8,6,3.5][i]})}}); // the neck breaks into a few beads
      at(1.3,()=>m.T2.t=1);at(1.9,()=>k.cap.t=0);at(2.3,()=>m.eye2.to(1,.42)); // the second eye opens from the middle
      at(3.1,()=>{for(let i=0;i<2;i++)m.bubble({far:i,a:m.phi+i*Math.PI+rnd(-.5,.5),r0:rnd(10,14),D:rnd(56,74),T:rnd(3.4,4),gone:true})});
      at(7.2,()=>m.T2.t=0);at(7.5,()=>{k.cap.t=1;m.eye2.to(0,.28)});at(8,()=>{m.apart.to(0,1.6);m.omT=.35*d}); // one turn later the eye closes and the two flow together
      at(9.65,()=>{m.two=false;m.pairId++;k.cap.t=0;k.x.t=HX;k.q.t=.55;k.st.kick(.8);after(.5,()=>k.q.t=0);after(.45,()=>m.eye.blink())})},
    'Splash'(m){m.busy=now+2.2;m.calm(2.4);const k=m.k;k.y.t=HY+34;k.st.t=-.2;k.cap.t=.7;m.eye.feel({top:.22,bot:.12,size:.9},.4);
      after(.4,()=>{k.y.t=HY-34;k.st.t=.2;m.eye.feel({size:1.28},.8)});
      after(.52,()=>{const[x,y]=m.core(),o=[yellow,yellow,red,green];m.toss(yellow,x+40,y-70,15);m.toss(pick(o),x+10,y-80,12);
        for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.27;m.emit(x+Math.cos(a)*75,y+Math.sin(a)*75,Math.cos(a)*300,Math.sin(a)*(430-Math.abs(i-3)*40),[9,16,11,19,12,15,8][i])}notice(m,0,-120)});
      after(.95,()=>{k.y.t=HY;k.st.t=0;k.cap.t=0;m.eye.feel({bot:.42,smile:1},1.1)})},
    'Build'(m){m.busy=now+3;const k=m.k;building(m,2.5);m.calm(2);m.two=false;m.pairId++;m.drops=[];k.size.set(.02);k.prim.set(1);k.wR.set(0);k.wW.set(0);for(const s of[k.x,k.y,k.st,k.q,k.cap]){s.x=s.t=s.u=s===k.x?HX:s===k.y?HY:0;s.v=s.uv=s.imp=0}m.spin=0;Object.assign(m.s,{x:0,y:0,av:0,next:now+2.6,go:0});for(const q of[m.s.V,m.s.T])q.x=q.t=q.u=q.v=q.uv=0;m.eye.follow=null;m.app.x=m.app.u=m.app.t=0;m.app.v=0;
      k.size.to(1,.55);after(.75,()=>k.prim.to(0,.85));after(1.15,()=>{m.app.t=1;m.eye.feel({size:1.15},.6)});after(1.3,()=>{k.q.t=.5;[-.5,.35,0].forEach((a,i)=>after(i*.25,()=>m.bubble({a:-Math.PI/2+a,T:4.4,r0:18+i*6,gone:i===1})))});after(1.75,()=>{k.q.t=0;m.eye.blink(2)})}},
  step(h){
    const k=this.k;
    if(this.busy<now&&!this.two){k.x.t=HX;k.y.t=HY}
    if(this.two&&L.t<1&&this.apart.e!==0)this.join(.4);
    if(now>this.nextB&&L.x>.6&&!this.two){const n=this.drops.filter(d=>d.kind==='lava').length;if(n<5)this.bubble();this.nextB=now+rnd(.8,1.5)}
    for(const n in k)k[n].step(h);this.puff.step(h);this.app.step(h);this.body.step(h);this.swim(h);
    const[X,Y]=this.core(),[BX,BY]=this.base();this.wx=this.off.x+X;this.wy=this.off.y+Y;
    if(this.eye.follow){const f=this.drops.find(d=>d.kind===this.eye.follow);if(f)this.eye.lookAt(this.off.x+f.x,this.off.y+f.y,.05)}
    this.eye.step(h,this.wx,this.wy);
    let vol=0;const cap=1-clamp(k.cap.x,0,1);
    for(const d of this.drops){d.life+=h;const t=Math.max(0,d.life);
      if(d.kind==='fly'){d.vy+=620*h;d.vx+=air.x*90*h;d.x+=d.vx*h;d.y+=d.vy*h;
        const sp=Math.hypot(d.vx,d.vy)||1,near=smooth(this.R*1.05,this.R*1.7,Math.hypot(d.x-X,d.y-Y)),ln=d.r*(1+Math.min(1.6,sp*.0042))*(.05+.95*near);d.k=mix(30,9,near);d.tx=d.x-d.vx/sp*ln;d.ty=d.y-d.vy/sp*ln;
        if(d.life>.3&&d.vy>0){
          if(Math.hypot(d.x-X,d.y-Y)<this.R*.72){d.dead=1;this.body.poke(d.x,d.y,0,150,90)}
          else for(const m of[red,yellow,green]){const wx=d.x+this.off.x-m.off.x-m.c.x,wy=d.y+this.off.y-m.off.y-m.c.y;
            if(Math.hypot(wx,wy)<(m===yellow?84:112)&&!d.tiny){d.dead=1;m.splashed();notice(m);if(d.r>7)for(let i=0;i<3;i++){const n={kind:'fly',tiny:1,x:d.x,y:d.y,r:d.r*.45,vx:(i-1)*rnd(90,170),vy:rnd(-260,-150)};after(0,()=>this.add(n))}break}}}
        if(d.tiny||d.life>1.1)d.r-=h*13;if(d.r<1)d.dead=1;continue}
      if(d.kind==='bead'){d.x+=d.vx*h;d.y+=d.vy*h;d.tx=d.x;d.ty=d.y;d.r=d.r0*(1-jerk(t/1.5));if(t>1.5)d.dead=1;continue}
      let e,r,a=d.a;const s=t/(d.T||1),far=this.two&&d.far,OX=far?2*BX-X:X,OY=far?2*BY-Y:Y;
      if(d.kind==='lava'){ // slow leave, long hang, soft end
        {const o=wrap(d.a-this.s.a-(far?0:Math.PI)+.25*this.hook.x),n=Math.abs(o);if(n<1.15){d.a+=(o<0?-1:1)*(1.15-n)*4.5*h*clamp(this.s.T.x,0,1);a=d.a}} // it drifts round the tail, so the tip stays clear
        e=this.R*.25+(d.D+this.R*.45)*(d.gone?.8*smooth(0,.3,s)+.2*smooth(.2,1,s):smooth(0,.28,s)*(1-smooth(.72,1,s)));r=d.r0*(.6+.4*smooth(this.R*.8,this.R*1.3,e))*smooth(0,.12,s)*(d.gone?1-jerk((s-.6)/.4):1-smooth(.92,1,s));
        for(const o of this.drops)if(o!==d&&o.kind==='lava'&&!o.far===!d.far){const g=wrap(d.a-o.a),n=Math.abs(g);if(n<.85)d.a+=(g<0||g===0&&d.seed<o.seed?-1:1)*(.85-n)*2.4*h} // bubbles keep away from each other
        a=d.a+Math.sin(t*.8+d.seed)*.13;e*=cap;r*=.35+.65*cap;if(s>=1)d.dead=1}
      else if(d.kind==='half'){const p=jerk(s/.36)*(1-jerk((s-.66)/.34));e=d.D*p;a+=d.spin*jerk(s);r=d.r0*smooth(0,.12,s)*(1-smooth(.93,1,s));if(s>=1)d.dead=1}
      else{ // burst: thrown out fast, drifts almost still, then is drawn home
        const out=1-Math.exp(-t*5.2),back=jerk((t-1.4)/.75);e=(d.D*out*(1-Math.exp(-t*22))+t*9)*(1-back);a+=t*(d.spin||.13);r=d.r0*smooth(0,.12,t);if(t>2.15)d.dead=1}
      const c=Math.cos(a),q=Math.sin(a),v=clamp((e-(d.e??e))/h*.0016,-1,1);d.e=e;
      d.x=OX+c*e*1.04+(d.kind==='lava'?air.x*26*smooth(.1,.6,s)*cap:0);d.y=OY+q*e;d.r=r;const l=r*Math.min(1.5,Math.abs(v)*2.2)+1,g=v<0?.02:d.kind==='lava'?.12:1;d.tx=d.x-c*l*g;d.ty=d.y-q*l*g;vol+=r*r*(d.kind==='half'?.9:.75)}
    this.drops=this.drops.filter(d=>!d.dead);
    // what leaves the core makes it smaller
    this.R=Math.sqrt(Math.max(76*76,118*118-vol-k.wW.x*(k.wR.x-58)*1.35))*k.size.x*(1+clamp(this.puff.x,-9,14)*.006)*(1-(.07+.03*this.run.x)*clamp(this.s.T.x,0,1));if(this.two)this.R=this.part(this.R);
  },
  splashed(){},
  // The tail has a spine. Near the body it points straight back; further out it follows the headings Blue had a moment ago, so it lies along the path it swam and the tip turns last
spine(){const S=this.sp||(this.sp=new Float32Array(36*3)),a=this.s.a,q0=.35,dq=.06;let x=-q0,y=0;
    for(let i=0;i<36;i++){const f=Math.min(218,(i/26)**1.5*.8*240),k=Math.floor(f),old=mix(this.hd.at(k)[0],this.hd.at(k+1)[0],f-k),b=.9*Math.tanh((a-old)/.9)*smooth(1,16,i),c=Math.cos(b),n=Math.sin(b);S[i*3]=x;S[i*3+1]=y;S[i*3+2]=b;x-=c*dq;y+=n*dq}},
  pose(){const l=L.x,k=this.k,[X,Y]=this.core(),R=this.R,st=k.st.x,a=this.s.a,ca=Math.cos(a),sa=Math.sin(a),S=(this.spine(),this.sp),long=1+(.06+.2*this.run.x)*clamp(this.s.T.x,0,1),D=this.pts,pl=this.body.pull;
    const cat=(j,t,o)=>{const p0=S[Math.max(0,j-1)*3+o],p1=S[j*3+o],p2=S[(j+1)*3+o],p3=S[(j+2)*3+o];return p1+.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)))}; // smooth between the points of the spine
    const W=(x,y)=>{const d=Math.hypot(x,y),p=Math.atan2(y,x)+a,f=1-smooth(.9,1.4,d),w=1+f*(.016*Math.sin(2*p+now*.9)+.012*Math.sin(3*p-now*.74)+k.q.x*(.05*Math.sin(2*p+now*4.6)+.03*Math.sin(3*p-now*5.4)));x*=w;y*=w;
      if(x<-.35){const q=Math.min(32.9,(-x-.35)*long/.06),j=Math.floor(q),t=q-j,b=cat(j,t,2),v=y;x=cat(j,t,0)+Math.sin(b)*v;y=cat(j,t,1)+Math.cos(b)*v}
      return[X+(x*ca-y*sa)*R*(1-st*.8),Y+(x*sa+y*ca)*R*(1+st)]};
    const e=smooth(0,1,Math.abs(this.hook.x)),up=this.hook.x>=0,draw=(o,T)=>{T=clamp(T,0,1.03);for(let i=0;i<BN;i++){const j=up?i:(BN-i)%BN,an=Math.PI+i/BN*TAU,
        q=W(mix(Math.cos(an),mix(PLAIN[i*2],HOOKED[j*2],e)/1000,T),mix(Math.sin(an),mix(PLAIN[i*2+1],HOOKED[j*2+1]*(up?1:-1),e)/1000,T));D[o+i*4]=q[0];D[o+i*4+1]=q[1]}};
    draw(0,this.s.T.x);
    for(let i=0;i<BN;i++){const f=i/24,j=Math.floor(f)%8,t=smooth(0,1,f%1),n=(j+1)%8;let x=D[i*4],y=D[i*4+1]; // pokes, the square of the build, and the logo
      if(k.prim.x>0){const z=k.size.x;x=mix(x,X+this.sqS[i*4]*z,k.prim.x);y=mix(y,Y+this.sqS[i*4+1]*z,k.prim.x)}
      x+=mix(pl[j][0].x,pl[n][0].x,t);y+=mix(pl[j][1].x,pl[n][1].x,t);D[i*4]=mix(this.logoS[i*4],x,l);D[i*4+1]=mix(this.logoS[i*4+1],y,l)}
    for(let j=0;j<8;j++){this.body.p[j].x=D[j*96];this.body.p[j].y=D[j*96+1]}
    if(this.two)draw(BN*4,this.T2.x);
    this.crest.rest.forEach((r,i)=>{const a=Math.PI+i*TAU/5,z=16*k.size.x,c=Math.cos(a)*z,s=Math.sin(a)*z;blendA(this.crest.p[i],r,{x:X+c,y:Y+s,ix:s*.4,iy:-c*.4,ox:-s*.4,oy:c*.4},l)})},
  put(u){const l=L.x,e=this.eye,k=this.k,[X,Y]=this.core();this.pose();
    if(!this.two)this.crest.sample(this.pts,1,BN);this.field.two=this.two||l<.9999;const[bx,by]=this.base();if(this.two){const D=this.pts;for(let i=BN*4;i<BN*8;i+=4){const g=this.twin.x;D[i]=2*bx-(X+(D[i]-X)*g);D[i+1]=2*by-(Y+(D[i+1]-Y)*g)}} // the other drop: the same shape with a tail of its own, turned half way round the middle
    this.box=[mix(472,bx,l)-255,mix(195,by,l)-250,510,500];u.glue.value=this.two?this.neck():13*l;
    const ez=this.R/110,[px,py]=this.pupil();
    u.eye.value.set(mix(E0.x,X,l),mix(E0.y,Y,l),0,Math.max(.02,mix(1,this.app.x*ez,l)));
    u.eye2.value.set(1,1,e.shut*.56*l,e.shut*.46*l);u.sq.value.set(mix(43,49.5,l),mix(38,49.5,l),mix(14,8,l),mix(18,24.8,l)); // live: a square 0.45 of the body width, the pupil half of that
    u.eyeB.value.set(2*bx-X,2*by-Y,1-this.eye2.x*(1-e.shut),this.two?Math.max(0,ez*l):0);u.pupB.value.set(-px,-py,0,0);
    u.glint.value.set(mix(.39,LIGHT[0],l),mix(-.47,LIGHT[1],l),mix(.29,LIGHT[2],l),mix(.36,.2,l));
    u.whirl.value.set(k.wph.x,Math.max(1,k.wR.x),this.wdir,k.wW.x*l);u.core.value.set(X,Y);
    u.pup.value.set(mix(8.5,px,l),mix(-.7,py,l),1,1);
    for(let i=0;i<30;i++){const d=this.drops[i],q=i>26&&l<.999?this.perch[i-27]:null; // the three logo drops return only in the logo pose
      if(q){const z=clamp(1-l,0,1);u.drop.value[i].set(q[0],q[1],q[2]*z,0);u.dropB.value[i].set(q[0]+(q[3]-q[0])*z,q[1]+(q[4]-q[1])*z,.8*z,4)}
      else if(d&&d.r*l>.5){u.drop.value[i].set(d.x,d.y,d.r*l,0);u.dropB.value[i].set(d.tx,d.ty,Math.min(.8,d.r*.2),d.kind==='fly'?d.k||10:d.kind==='half'?30:d.kind==='lava'?(this.two?18:32):d.kind==='bead'?12:32)}else u.drop.value[i].set(0,0,0,0)}}
};

/* ============ Yellow: decisive, agile flame ============
   Tails are made of material that only ever moves up: a tail grows out of the body, narrows at its foot, splits off and flies away,
   and the next one is already rising under it. Nothing is ever pulled back.
   The pupil sits in the front corner of the triangle. Pupil, triangle and nose are one piece on one axis, with heavy friction:
   it turns once, slows down and stops. The fire always leaves on the opposite side. */
const MIDY=200,C0={x:772,y:262},TA=-Math.PI/2,FWD=28; // FWD: how far the eye sits towards the nose, so the border round it is even
const wrap=a=>a-TAU*Math.round(a/TAU);
const splitAt=(R,i,t)=>{const a=R[i],b=R[(i+1)%R.length],m=(p,q)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)],p0=[a[0],a[1]],p1=[a[0]+a[4],a[1]+a[5]],p3=[b[0],b[1]],p2=[b[0]+b[2],b[1]+b[3]],
  q0=m(p0,p1),q1=m(p1,p2),q2=m(p2,p3),r0=m(q0,q1),r1=m(q1,q2),s=m(r0,r1),A=[...a],B=[...b];A[4]=q0[0]-p0[0];A[5]=q0[1]-p0[1];B[2]=q2[0]-p3[0];B[3]=q2[1]-p3[1];
  const o=[...R];o[i]=A;o[(i+1)%R.length]=B;o.splice(i+1,0,[s[0],s[1],r0[0]-s[0],r0[1]-s[1],r1[0]-s[0],r1[1]-s[1],0]);return o}; // adds an anchor without changing the curve
/* Yellow's thinking position: a wide, heavy base with two soft lower corners, narrowing upward. The second one ends in one calm point (stillness).
   Both are kept as the distance from the centre in 720 directions, so the body grows straight out of them into a nose on any side. */
const UP=-Math.PI/2,REST=[UP,Math.PI/6,Math.PI*5/6];
const MOUND=(()=>{const make=(P,n=720)=>{const D=[];P.forEach((a,i)=>{const b=P[(i+1)%P.length];for(let k=0;k<80;k++){const t=k/80,u=1-t,A=u*u*u,B=3*u*u*t,C=3*u*t*t,E=t*t*t;D.push([A*a[0]+B*(a[0]+a[4])+C*(b[0]+b[2])+E*b[0],A*a[1]+B*(a[1]+a[5])+C*(b[1]+b[3])+E*b[1]])}});
    return Float32Array.from({length:n},(_,i)=>{const t=i/n*TAU,c=Math.cos(t),q=Math.sin(t);let r=0;D.forEach((a,k)=>{const b=D[(k+1)%D.length],ex=b[0]-a[0],ey=b[1]-a[1],d=c*ey-q*ex;if(Math.abs(d)<1e-9)return;const w=(a[0]*ey-a[1]*ex)/d,v=(a[0]*q-a[1]*c)/d;if(w>0&&v>=-1e-6&&v<=1+1e-6)r=Math.max(r,w)});return r})};
  const base=[[0,83,-92,0,92,0],[163,51,4,20,-5,-23]],left=[-163,51,-5,-23,4,20].map((v,k)=>k===4?-4:k===5?20:v);left[2]=5;left[3]=-23;
  return[make([base[0],base[1],[76,-86,17,29,-13,-23],[0,-126,31,0,-31,0],[-76,-86,13,-23,-17,29],left]),
         make([base[0],base[1],[76,-86,17,29,-15,-26],[23,-172,12,30,-9,-24],[0,-240,7,24,-7,24],[-23,-172,9,-24,-12,30],[-76,-86,15,-26,-17,29],left])]})();
// 96 directions for drawing it, closer together where the edge bends
const RAYS=(()=>{const M=[],n=720;for(let i=0;i<n;i++){const a=i/n*TAU,r=MOUND[0][i];M.push([r*Math.cos(a),r*Math.sin(a)])}const at=i=>M[(i+n)%n],W=[];let S=0;
  for(let i=0;i<n;i++){const a=at(i-4),b=at(i),c=at(i+4),d=at(i+1),t=Math.abs(wrap(Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0])));S+=Math.hypot(d[0]-b[0],d[1]-b[1])/900+t*.05;W.push(S)}
  return Array.from({length:96},(_,k)=>W.findIndex(w=>w>=(k+.5)/96*S)/n*TAU)})();
const polar=(M,a)=>{const f=((a/TAU%1+1)%1)*720,i=Math.floor(f)%720;return mix(M[i],M[(i+1)%720],f-Math.floor(f))};
const yellow={name:'yellow',c:{x:776,y:225},off:{x:0,y:0},busy:0,ph:0,drops:[],tm:0,turn:0,
  th:new Key(-Math.PI/2),pa:new Key(-Math.PI/2),goal:null,hold:0,rest:0,plan:[],P:[1,0],calm:new Key(0),quiet:0,
  // med: 1 is the thinking position, 0 is on the move. out: 0 pupil in the centre, 1 at the edge. swing: how far the fire still is from the magnet's side. go: the dash
  med:new Key(1),out:new Key(0),swing:new Key(0),dash:[new Key(0),new Key(0)],mode:'think',next:3.2,last:0,moves:0,
  get px(){return this.x.x+this.dash[0].x},get py(){return this.y.x+this.dash[1].x},
  tail:new Spring(TA,150,20),lift:new Spring(1,40,9),st:new Spring(1,70,10),flare:new Spring(0,30,7),size:new Spring(.95,60,10),
  x:new Spring(0,50,11),y:new Spring(0,60,12),fl:new Spring(6,30,9),prim:new Key(0),grow:new Key(1),app:new Spring(1,130,14),
  init(){this.eye=new Eye(this,[12,14],[1,-11],.7);this.eye.pace=.6;this.eye.slow=.85;this.eye.pure=1;const O=this.body=new Outline(splitAt(splitAt(PATHS.flame,2,.3),3,.4));O.rest[3].c=1;O.p[3].c=1; // the third tail grows from two extra anchors
    this.tri=O.polygon([[767,146],[873,329],[661,329]]);this.tr=new Track(11);this.settled();this.still()},
  still(){this.tail.x=this.tail.u=this.tail.t=this.aim();this.tail.v=this.tail.uv=0;const v=this.vals();for(const b of this.tr.b)b.set(v)},
  look(){return this.pa.x}, // where the pupil points
  aim(){return this.th.x+Math.PI+1.35*Math.tanh((this.pa.x-this.th.x)/1.35)*this.out.x+this.swing.x}, // the pupil pushes the root of the fire to its other side; the body holds it back a little on a long slide
  pupil(){const f=this.pa.x-this.th.x,c=Math.cos(f),q=Math.sin(f),k=13.1/Math.max(-c,.5*c+.866*Math.abs(q))*this.out.x;return[2.25+c*k,q*k]}, // on a smaller triangle inside the white one: along the edges, round the corners
  face(g){const d=Math.abs(g-this.pa.x);this.far=d>1.3;this.pa.to(g,this.far?.17+.15*d:.17+.1*d);this.goal=g;this.hold=0}, // 1. the pupil slides and the fire swings away from it
  // --- think, decide, act, settle ---
  decide(g,run=pick([1,1,2])){ // the pupil leaves the centre and the magnet wakes: the fire leaves its upward path and is blown to the far side
    if(this.mode==='act'){this.moves=run-1;this.plan=[g];this.rest=0;return}
    const c=REST.map(r=>r+TAU*Math.round((g-r)/TAU)),d=Math.min(...c.map(r=>Math.abs(r-g))),from=pick(c.filter(r=>Math.abs(r-g)<d+.01));
    const fire=this.tail.x;this.med.set(this.med.x);this.out.set(this.out.x);this.pa.set(g);if(this.med.x>.98)this.th.set(from);this.swing.set(0);
    const o=wrap(fire-this.aim());this.swing.set(Math.abs(o)>3.1?Math.PI*pick([-1,1]):o);this.swing.to(0,.24+.1*Math.abs(o));const up=Math.abs(o)>2.5;this.out.to(1,up?.46:.2); // going up, the fire has the longest way round, so the pupil waits for it
    this.mode='act';this.goal=g;this.hold=now+(up?.5:.36);this.far=false;this.fresh=true;this.plan=[];this.moves=run-1;this.last=g;this.rest=1e9},
  go(g,T){ // the body follows in one move: the nearest lower corner grows into the nose
    this.th.to(g,T);const c=Math.cos(g),q=Math.sin(g),blueEdge=blue.c.x+blue.off.x+blue.k.x.x+118,D=this.windy?0:c<-.5?clamp(C0.x-158-blueEdge,8,62):c>.5?(green.bondOn?6:46):62;
    this.dash[0].to(c*D,T+.04);this.dash[1].to(Math.abs(c)>.5?MIDY-C0.y:q>0?D*.35:-74,T+.04); // left and right: it rises to the middle line of the four
    if(this.med.x>0)this.med.to(0,T+.02)},
  settle(){ // and back: the pupil returns to the centre, the fire rises again, and the weight sinks into the base
    if(this.mode!=='act')return;this.mode='settle';this.goal=null;this.plan=[];const g=this.th.x,c=REST.map(r=>r+TAU*Math.round((g-r)/TAU)).sort((a,b)=>Math.abs(a-g)-Math.abs(b-g))[0];
    const o=wrap(UP-this.tail.x),end=(Math.abs(o)>3.1?Math.PI*pick([-1,1]):o)-(c-this.tail.x+Math.PI);this.out.to(0,.3);this.swing.to(end,.62);
    after(.1,()=>{if(this.mode!=='settle')return;this.th.to(c,.6);this.med.to(1,.75);this.dash.forEach(d=>d.to(0,.75))});after(.9,()=>{if(this.mode==='settle')this.settled()})},
  settled(t=UP){this.mode='think';this.med.set(1);this.out.set(0);this.th.set(t);this.pa.set(t);this.swing.set(0);this.swing.set(wrap(UP-this.aim()));this.dash.forEach(d=>d.set(0));this.next=now+rnd(3,5)},
  redraw(k){ // the outline as distances from the centre: blend the running shape with the thinking position
    const D=this.pts,X=C0.x+this.px,Y=C0.y+this.py,mid=this.calm.x>0?UP:this.th.x,A=[...RAYS];for(let i=0;i<32;i++){const u=(i-15.5)/15.5;A.push(((mid+.42*u*Math.abs(u)**.4)/TAU%1+1)%1*TAU)}A.sort((a,b)=>a-b);
    const P=D.slice(0,512),out=A.map(a=>{const c=Math.cos(a),q=Math.sin(a);let r=0;if(k<.999)for(let i=0;i<512;i+=4){const j=(i+4)%512,x=P[i]-X,y=P[i+1]-Y,ex=P[j]-P[i],ey=P[j+1]-P[i+1],d=c*ey-q*ex;if(Math.abs(d)<1e-9)continue;const v=(x*q-y*c)/d;if(v<0||v>1)continue;const w=(x*ey-y*ex)/d;if(w>r)r=w}
      return this.warp(X+c*Math.max(r,1),Y+q*Math.max(r,1),k)});
    out.forEach((p,i)=>{D[i*4]=p[0];D[i*4+1]=p[1]})},
  warp(x,y,k){ // from the running shape to the thinking position, straight out from the centre
    const X=C0.x+this.px,Y=C0.y+this.py,dx=x-X,dy=y-Y,r=Math.hypot(dx,dy)||1,a=Math.atan2(dy,dx),up=Math.max(0,-dy/r),c=this.calm.x,z=clamp(this.size.x,.35,1.2)/.95;
    const m=mix(polar(MOUND[0],a),polar(MOUND[1],a),c)*z*this.grow.x*(1+up*up*(.013*Math.sin(now*1.25)+(this.st.x-1)*.35)*(1-c)),t=mix(1,m/r,k);return[X+dx*t,Y+dy*t]}, // only the top breathes, the base never moves
  vals(){const f=clamp(this.flare.x,-.4,2.2);return[this.px,this.py,this.tail.x,clamp(this.st.x+f*.17,.5,1.6),clamp(this.size.x+f*.035,.35,1.25),(this.fl.x+Math.max(0,f)*5)*(1-this.calm.x),this.prim.x,this.ph,f,this.calm.x,this.th.x]},
  acts:{
    'Flare up'(m){m.busy=now+2.2;m.st.t=.74;m.y.t=9;m.fl.t=3;m.eye.feel({top:.2,bot:.25},.42);after(.42,()=>{m.st.t=1.28;m.flare.kick(9);m.y.t=-18;m.fl.t=9;m.eye.feel({size:1.3},1);notice(m,0,-120);for(let i=0;i<4;i++)after(.12+i*.17,()=>m.spark(i%3,1.35))});after(1.05,()=>{m.st.t=1;m.y.t=0})},
    'Left'(m){m.decide(Math.PI,1)},
    'Right'(m){m.decide(0,1)},
    'Up'(m){m.decide(UP,1)},
    'Down'(m){m.decide(-UP,1)},
    'Flicker'(m){m.busy=now+2.6;m.eye.feel({size:.82},1.6);[0,.42,.84,1.26].forEach((t,i)=>after(t,()=>{m.st.t=i%2?1.2:.8;m.fl.t=11;m.spark(i%3,.9)}));after(1.7,()=>{m.st.t=1;m.fl.t=6;m.eye.feel({size:1.15},.6)})},
    'Still'(m){if(m.calm.x>0||m.calm.q)return;const T=.95;m.busy=now+T+2.9;m.plan=[];m.rest=now+T+3;m.quiet=now+T+2.2;m.eye.b=0;m.eye.nextB=0;if(m.mode==='act')m.settle();m.next=now+T+4;m.calm.to(1,T)}, // the thinking position with one point of fire
    'Nearly out'(m){m.busy=now+3.5;gust(pick([-1,1]),1.35);after(.42,()=>{m.size.t=.5;m.st.t=.72;m.fl.t=3;m.eye.feel({size:.75},1.9);notice(m)});after(1.5,()=>m.eye.blink(2));
      after(2.3,()=>{m.size.t=1.02;m.st.t=1.26;m.fl.t=9;m.flare.kick(9);m.eye.feel({size:1.3},1);notice(m,0,-100);for(let i=0;i<4;i++)after(.12+i*.15,()=>m.spark(i%3,1.35))});after(2.9,()=>{m.size.t=.95;m.st.t=1})},
    'Build'(m){m.busy=now+3;building(m,2.5);m.drops=[];m.plan=[];m.calm.set(0);m.quiet=0;m.settled();m.goal=null;m.next=now+4.4;m.grow.set(.02);m.prim.set(1);m.app.x=m.app.u=m.app.t=m.app.v=0;for(const s of[m.x,m.y,m.flare]){s.x=s.t=s.u=s.v=s.uv=s.imp=0}m.lift.t=1;m.size.t=.95;m.still();
      m.grow.to(1,.55);after(.75,()=>m.prim.to(0,.85));after(1.2,()=>{m.app.t=1;m.eye.feel({size:1.08},.7)});after(1.35,()=>{m.st.t=1.16;m.flare.kick(4)});after(1.7,()=>m.st.t=1)}},
  // the end of the stillness: the candle point splits off and flies, like every other tail, and the fire starts again
  stir(){this.quiet=0;if(!this.calm.q&&this.calm.x<=0)return;const c=this.calm.x;this.calm.set(0);this.busy=this.rest=now;
    if(c>.5){const z=clamp(this.size.x,.35,1.2),X=C0.x+this.px,Y=C0.y+this.py,a=this.tail.x,dt=.11;
      this.drops.push({q:0,W:40,a:1.25,dt,age:5*dt,side:pick([-1,1]),s:rnd(6),w:0,t:a,n:[236,208,172,138,105,72].map(p=>({x:X+Math.cos(a)*p*z,y:Y+Math.sin(a)*p*z,on:true,t:a}))})}
    this.tm=.05;this.turn=0;after(.06,()=>this.launch(0));after(.12,()=>this.launch(2));this.flare.kick(5)},
  splashed(){this.stir();if(this.size.x>.8){this.size.kick(-3);this.st.kick(-3)}this.x.kick(pick([-160,160]));this.eye.feel({top:.42,bot:.4,tilt:.12},.45);after(.5,()=>{this.flare.kick(7);this.eye.feel({size:1.2},.7)})},
  spark(k,z=1){this.launch(k,z)}, // a flare simply sends an extra, bigger tail
  launch(k,z=1){if(this.drops.length>=10||this.prim.x>.02||L.x<.6)return;const mid=k===1;
    this.drops.push({q:([-60,rnd(-7,7),60][k]+rnd(-4,4))*mix(1,.72,this.med.x),W:(mid?29:24)*mix(1,1.14,this.med.x)*rnd(.9,1.1)*Math.sqrt(z),a:(mid?1.2:.95)*rnd(.92,1.08)*Math.sqrt(z),dt:rnd(.104,.118),age:0,side:pick([-1,1]),s:rnd(6),w:0,t:this.tail.x,n:Array.from({length:6},()=>({x:0,y:0,on:false,t:0}))})},
  // Every tail is six points on a string, tip first. Each point leaves the body in turn and is then carried by the rising air.
  fly(h,rate){const turn=wrap(this.tail.x-(this.tailWas??this.tail.x));this.tailWas=this.tail.x;const z=clamp(this.size.x,.35,1.2),V=150*clamp(this.st.x+Math.max(0,this.flare.x)*.12,.75,1.6)*rate*Math.pow(z,.6),X=C0.x+this.px,Y=C0.y+this.py;
    for(const d of this.drops){d.age+=h*rate;const T=5*d.dt,after=d.age-T,held=1-smooth(0,.16,after);d.t+=turn*held;const ca=Math.cos(d.t),sa=Math.sin(d.t);
      if(held>0&&Math.abs(turn)>1e-7)for(const n of d.n)if(n.on){const x=n.x-X,y=n.y-Y,w=turn*held*(1-.8*smooth(70,230,Math.hypot(x,y))),c=Math.cos(w),e=Math.sin(w);n.x=X+x*c-y*e;n.y=Y+x*e+y*c;n.t+=w}
      d.n.forEach((n,i)=>{const rel=d.age-i*d.dt;let ca=Math.cos(d.t),sa=Math.sin(d.t);
        if(!n.on){const p=(60+140*d.a*Math.min(0,rel))*z,q=d.q*z;n.x=X+p*ca-q*sa;n.y=Y+p*sa+q*ca;if(rel>=0){n.on=true;n.t=d.t}return}
        n.t+=(d.t-n.t)*(1-Math.exp(-2.6*h))*held;ca=Math.cos(n.t);sa=Math.sin(n.t);
        const dx=n.x-X,dy=n.y-Y,p=(dx*ca+dy*sa)/z,q=(-dx*sa+dy*ca)/z,up=smooth(70,170,p),v=(V+.62*V/140*clamp(p-60,0,260))*d.a;
        const side=up*(62*Math.sin(this.ph*6.2-p*.021+d.s*.07)+20*Math.sin(this.ph*10.1-p*.034+d.s))*rate-q*.3*(1-smooth(120,190,p)); // the wave climbs the tail; the feet draw together
        n.x+=(ca*v-sa*side+air.x*55*up)*h;n.y+=(sa*v+ca*side-46*up*(1-.7*Math.max(0,sa)))*h});
      if(after>.12)for(let i=5;i>1;i--){const n=d.n[i],m=d.n[i-1],k=5.5*smooth(.12,.3,after)*rate*h;n.x+=(m.x-n.x)*k;n.y+=(m.y-n.y)*k} // once free, the foot catches up with the tip
    }
    this.drops=this.drops.filter(d=>d.age<5*d.dt+.86)},
  outline(d,row){ // skin the string: round foot, pointed tip, and a second small tip once it is free, so it looks like the flame itself
    const l=smooth(.15,.9,L.x),z=clamp(this.size.x,.35,1.2),af=d.age-5*d.dt,burn=1-jerk((af-.28)/.56),W=d.W*z*burn*l,g=smooth(.2,.42,af),pin=Math.exp(-(((af-.03)/.13)**2));d.w=W;
    const T0=d.n[0],N=d.n.map(n=>({x:T0.x+(n.x-T0.x)*mix(.25,1,burn),y:T0.y+(n.y-T0.y)*mix(.25,1,burn)})),R=[0,.42,.76,1,1.04-.34*pin,.82-.56*pin].map(x=>x*W),tn=N.map((n,i)=>{const a=N[Math.max(0,i-1)],b=N[Math.min(5,i+1)],x=a.x-b.x,y=a.y-b.y,m=Math.hypot(x,y)||1;return[x/m,y/m]});
    const P=(i,s)=>({x:N[i].x-tn[i][1]*R[i]*s,y:N[i].y+tn[i][0]*R[i]*s}),A=[{x:N[5].x-tn[5][0]*R[5]*.9,y:N[5].y-tn[5][1]*R[5]*.9}];
    const arm=s=>{const o=[5,4,3,2,1].map(i=>P(i,s));if(s!==d.side)return o;const a=o[3],b=o[4],t=tn[2],len=Math.hypot(b.x-a.x,b.y-a.y),e=(q,k,n)=>({x:mix(a.x,b.x,q)+t[0]*k-t[1]*n*s,y:mix(a.y,b.y,q)+t[1]*k+t[0]*n*s});
      const st=e(.34,len*.42*g,W*.42*g),no=e(.6,-len*.12*g,-W*.2*g);st.c=g>.25?1:0;return[...o.slice(0,4),st,no,b]};
    A.push(...arm(-1),{x:N[0].x+tn[0][0]*3,y:N[0].y+tn[0][1]*3,c:1},...arm(1).reverse());const m=A.length; // 14 anchors
    A.forEach((p,i)=>{const a=A[(i+m-1)%m],b=A[(i+1)%m],la=Math.hypot(a.x-p.x,a.y-p.y),lb=Math.hypot(b.x-p.x,b.y-p.y);
      if(p.c){p.ix=(a.x-p.x)*.3;p.iy=(a.y-p.y)*.3;p.ox=(b.x-p.x)*.3;p.oy=(b.y-p.y)*.3}
      else{const x=b.x-a.x,y=b.y-a.y,q=Math.hypot(x,y)||1;p.ix=-x/q*la*.34;p.iy=-y/q*la*.34;p.ox=x/q*lb*.34;p.oy=y/q*lb*.34}});
    d.pts=A;let o=row*56*4,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const D=this.tpts;
    for(let i=0;i<m;i++){const a=A[i],b=A[(i+1)%m];for(let k=0;k<4;k++){const t=k/4,v=1-t,q=v*v*v,w=3*v*v*t,e=3*v*t*t,f=t*t*t,x=q*a.x+w*(a.x+a.ox)+e*(b.x+b.ix)+f*b.x,y=q*a.y+w*(a.y+a.oy)+e*(b.y+b.iy)+f*b.y;D[o]=x;D[o+1]=y;o+=4;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
    const X=(x0+x1)/2,Y=(y0+y1)/2;this.tb[row].set(X,Y,Math.hypot(x1-X,y1-Y)+1,W>.8?1:0)},
  step(h){
    const W=clamp(air.x,-1.5,1.5),a=Math.abs(W),X=this.off.x+C0.x+this.px,Y=this.off.y+C0.y+this.py;
    this.calm.step(h);const go=1-this.calm.x;if(this.quiet){this.eye.blinkT=Math.max(this.eye.blinkT,.8);this.flare.x*=1-6*h;if(now>this.quiet||a>.6)this.stir()}
    this.eye.step(h,X,Y);
    for(const k of[this.med,this.out,this.swing,...this.dash])k.step(h);const m1=this.med.x;
    this.eye.slow=mix(.85,1.7,m1); // it blinks slowly while it thinks
    // 1. think: nothing moves but the fire. 2. decide on left, right, up or down. 3. act once or twice. 4. settle
    if(L.t<1&&this.mode==='act')this.settle();if(L.x<.5&&this.mode==='think'&&this.th.x!==REST[1])this.settled(REST[1]); // from the logo the eye needs only a small turn to stand upright
    const windy=a>.45,ready=L.x>.9&&this.prim.x<.01&&!this.quiet;
    if(this.mode==='think'&&ready){
      if(windy){this.windy=true;this.decide(W>0?Math.PI:0,1)} // it always turns its nose into a strong wind
      else if(now>this.next&&this.busy<now){this.windy=false;const see=ptr.on&&now-ptr.last<2.6,ex=this.eye.dx||0,ey=this.eye.dy||0,all=[0,-UP,Math.PI,UP].filter(g=>Math.abs(wrap(g-this.last))>.1&&!(g===0&&green.bondOn));
        this.decide(see?(Math.abs(ex)>Math.abs(ey)?(ex>0?0:Math.PI):(ey>0?-UP:UP)):pick(all))}}
    if(this.mode==='act'){if(windy&&!this.windy){this.windy=true;this.moves=0;this.plan=[]} // a strong wind overrules its own plan
      if(this.windy){const g=W>0?Math.PI:0;if(windy&&this.goal===null&&!this.th.q&&Math.abs(wrap(g-this.th.x))>1){this.plan=[this.th.x+wrap(g-this.th.x)]}else if(!windy&&this.goal===null&&!this.th.q&&a<.3){this.windy=false;this.settle()}}
      else if(this.goal===null&&!this.th.q&&now>this.rest&&!this.plan.length){if(this.moves>0){this.moves--;this.plan=[this.th.x+pick([-1,1])*Math.PI/2]}else this.settle()}
      if(this.goal===null&&!this.th.q&&this.plan.length&&(this.windy||now>this.rest)){this.last=wrap(this.plan[0]);this.face(this.plan.shift())}
    }
    this.pa.step(h);
    if(this.goal!==null){if(!this.pa.q&&!this.hold)this.hold=now+.16; // a short stop at the edge, then triangle and nose snap round to the pupil in one turn
      if(this.far&&Math.abs(this.pa.x-this.th.x)>.55||this.hold&&now>this.hold){const d=Math.abs(this.goal-this.th.x),T=this.fresh?.3:this.far?.12+.12*d:.24+.11*d;
        this.fresh=false;this.go(this.goal,T);this.goal=null;this.rest=now+T+rnd(.35,.6)}}
    this.th.step(h);this.P=[Math.cos(this.th.x),Math.sin(this.th.x)];
    if(this.busy<now){this.st.t=1-Math.max(0,a-.45)*.18+.035*Math.sin(this.ph*4.1)+.022*Math.sin(this.ph*9.7);this.x.t=(this.P[0]*8+W*8)*(1-m1);this.y.t=(this.P[1]*5+Math.sin(now*1.3)*2)*(1-m1);this.size.t=.95-Math.max(0,a-.8)*.16;this.fl.t=5+a*9;
      if(a>.75){this.eye.mood.top=Math.max(this.eye.mood.top,.2);this.eye.mood.bot=Math.max(this.eye.mood.bot,.2);this.sq=1}else if(this.sq){this.sq=0;this.eye.feel({size:1.12},.6);this.flare.kick(4)}}
    [this.lift,this.st,this.flare,this.size,this.x,this.y,this.fl,this.prim,this.grow,this.app].forEach(s=>s.step(h));this.body.step(h);
    this.tail.x=this.tail.t=this.aim();
    this.ph+=h*(1+a*.9+Math.max(0,this.flare.x)*.4)*go;this.tr.put(this.vals());
    // launch the next tail in each place just as the last one leaves, so two or three always stand
    const rate=1+a*.6+Math.max(0,this.flare.x)*.25;
    this.tm-=h*rate;if(this.tm<0&&!this.quiet){this.launch([1,0,2][this.turn++%3]);this.tm=rnd(.19,.23)}
    this.fly(h,rate);
  },
  shape(H){ // the round body in flame space: q across, p along. It only breathes; the tails do the moving
    const t=H[7],b=(i,k)=>k*Math.sin(t*3.1+i*1.7),C=H[9],v=(q,p,q1,p1)=>[mix(q,q1,C),mix(p,p1,C)],pt=[[0,-146],[-95,2],v(-82+b(1,2),70,-80,66),v(-60,99+b(2,3),-52,116),v(-32,113+b(3,3),-21,178),v(0,120+b(4,3),0,236),v(32,113+b(5,3),21,178),v(60,99+b(6,3),52,116),v(82+b(7,2),70,80,66),[95,2]]; // C: 1 is one calm candle point
    const o=pt.map(p=>({x:p[0],y:p[1]})),n=o.length;
    o.forEach((p,i)=>{const a=o[(i+n-1)%n],c=o[(i+1)%n],la=Math.hypot(a.x-p.x,a.y-p.y),lc=Math.hypot(c.x-p.x,c.y-p.y),x=c.x-a.x,y=c.y-a.y,q=Math.hypot(x,y),k=i<2||i>8?.37:.34;p.ix=-x/q*la*k;p.iy=-y/q*la*k;p.ox=x/q*lc*k;p.oy=y/q*lc*k});
    Object.assign(o[0],{ix:21,iy:0,ox:-21,oy:0});Object.assign(o[1],{ix:4,iy:-52,ox:-1,oy:28});Object.assign(o[9],{ix:1,iy:28,ox:-4,oy:-52}); // the front narrows to a soft nose
    if(C>0){const t=o[5];t.ix=mix(t.ix,-9,C);t.iy=mix(t.iy,-26,C);t.ox=mix(t.ox,9,C);t.oy=mix(t.oy,-26,C);for(const[i,s]of[[4,-1],[6,1]]){const p=o[i];p.ix=mix(p.ix,i===4?s*17:-s*10,C);p.iy=mix(p.iy,i===4?-34:28,C);p.ox=mix(p.ox,i===4?-s*10:s*17,C);p.oy=mix(p.oy,i===4?28:-34,C)}}
    return o},
  pose(){const l=L.x,O=this.body,now0=this.tr.at(0);
    O.rest.forEach((r,i)=>{const far=[0,0,.3,.85,.6,1,.6,.85,.3,0][i],H=this.tr.at(far*.07*240),w=[0,.3,.78,1,1,1,1,1,.78,.3][i],B=l<.985&&this.mode==='think'?UP:this.th.x+Math.PI,A=B+1.2*Math.tanh(wrap(H[2]-B)/1.2)*w,ca=Math.cos(A),sa=Math.sin(A),a=this.shape(H)[i];
      const W=(q,p)=>{const w=clamp((p+30)/270,0,1.3);if(p>0)p*=mix(1,H[3],smooth(-30,110,p));q=q/Math.sqrt(mix(1,H[3],.5))+H[5]*w*(Math.sin(H[7]*6.5-w*4.2)+.3*Math.sin(H[7]*10.3-w*6.5+1));
        return[C0.x+(p*ca-q*sa)*H[4]+H[0],C0.y+(p*sa+q*ca)*H[4]+H[1]]};
      const o=O.p[i];carry(o,a,W);if(H[6]>0){const g=this.tri[i],z=.92*this.grow.x,cx=767,cy=268;blendA(o,o,{x:cx+(g.x-cx)*z,y:cy+(g.y-cy)*z,ix:g.ix*z,iy:g.iy*z,ox:g.ox*z,oy:g.oy*z},H[6])}blendA(o,r,o,l)});O.finish()},
  put(u){const l=L.x,e=this.eye,f=clamp(this.flare.x,-.4,2.2),s=clamp(this.size.x+f*.035,.35,1.25),X=this.px*l,Y=this.py*l;this.pose();this.body.sample(this.pts,0);{const k=this.med.x*(1-this.prim.x)*l;if(k>0){if(l>.985)this.redraw(k);else for(let i=0;i<512;i+=4){const q=this.warp(this.pts[i],this.pts[i+1],k);this.pts[i]=q[0];this.pts[i+1]=q[1]}}} // from the logo pose every point travels on its own, so the logo stays exact
    this.box=[C0.x+X-430+60*Math.cos(this.tail.x)*l,C0.y+Y-430+60*Math.sin(this.tail.x)*l,860,860];{let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<512;i+=4){const x=this.pts[i],y=this.pts[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}this.bb.set((x0+x1)/2,(y0+y1)/2,Math.hypot(x1-x0,y1-y0)/2+1,0)}
    for(let i=0;i<10;i++){const d=this.drops[i];if(d&&l>.05)this.outline(d,i);else this.tb[i].w=0}
    const a=wrap(this.th.x)*l,c=Math.cos(a),n=Math.sin(a);
    const[qx,qy]=this.pupil();
    u.eye.value.set(C0.x+mix(-10,this.px+this.P[0]*FWD*s*(1-this.med.x),l),C0.y+mix(-4,this.py+mix(this.P[1]*FWD*s,3,this.med.x),l),a,Math.max(.02,mix(1,s*this.app.x,l)));u.eye2.value.set(1,Math.max(.01,1-e.shut*l),mix(50,48.93,l),mix(57,58.75,l));
    const li=Math.hypot(LIGHT[0],LIGHT[1]),ux=(LIGHT[0]*c+LIGHT[1]*n)/li,uy=(LIGHT[1]*c-LIGHT[0]*n)/li,ld=Math.min(13.5,8.9/Math.max(-ux,.5*ux+.866*Math.abs(uy))),lx=ux*ld,ly=uy*ld;u.glint.value.set(lx,ly,8.2); // turned back by the eye angle, so the light never turns with the eye
    u.pup.value.set(mix(2.25,qx,l),mix(0.0,qy,l),1,1);}
};

/* ============ Green: two linked rings, one eye each. A relationship: it holds, pulls, parts and finds itself again ============
   The rings never bend. They stretch, slide and turn. To part, one end of ring A opens like two arms and ring B slides out between them,
   along the diagonal of ring A, so no bar ever passes through another. The way back is the same. */
const K0={cx:1131.8,cy:214.3,a:.738,b:.759,L:[102.2,108.6],R:[53.8,61.8],w:22.8,g:8.6};
const DU=[Math.cos(K0.a),Math.sin(K0.a)]; // the diagonal of ring A: the way out and the way back
// The circle: every long ring holds two partners. LINK: distance between two knots along a ring, HALF: ring length beyond a knot, LOOP: loop radius
const LINK=264,HALF=105,LOOP=58,FAR=(HALF+LINK)/HALF,SIDE=LINK*Math.SQRT1_2;
const green={name:'green',
  even:new Key(0),solo:false,second:{w:new Key(1),arc:new Key(1),shut:new Key(1)},kids:[0,1].map(()=>({w:new Key(0),arc:new Key(0),p:new Key(-HALF),shut:new Key(0)})),
  // eight loops can carry an eye: 0 1 ends of ring A, 2 3 of ring B, 4 5 of the new ring above, 6 7 of the new ring below. more: the ones that are awake besides the pair of Green
  more:new Set(),wake:Array.from({length:8},()=>new Spring(0,230,17)),spots:[],
  // A: ring with the left eye, B: ring with the right eye. x y: place, a: turn, m p: length towards the lower and the upper number end. s: size of both, cut: 0 closed, 1 open
  A:{x:new Key(0),y:new Key(0),a:new Key(0),m:new Key(1),p:new Key(1)},B:{x:new Key(0),y:new Key(0),a:new Key(0),m:new Key(1),p:new Key(1)},s:new Key(1),cut:new Key(0),tr:new Spring(0,60,14),bond:0,bondOn:false,gaze:[null,null],c:{x:K0.cx,y:K0.cy},off:{x:0,y:0},sc:new Spring(1,80,11),la:new Spring(1,60,9),lb:new Spring(1,60,9),w:new Spring(1,70,10),y:new Spring(0,140,14),
  open:[0,1,2,3].map(()=>new Spring(0,230,17)),big:[1,0,0,1].map(x=>new Spring(x,70,10)),pos:[[0,0],[0,0],[0,0],[0,0]],set:[0,3],love:0,shy:false,busy:0,gl:new Key(1),gr:new Key(1),gw:new Key(1),
  init(){this.eyes=[0,1].map(()=>new Eye(this,[7,8],[0,0],.55));this.open[0].x=this.open[3].x=1;this.extra=this.wake.map(()=>new Eye(this,[7,8],[0,0],.55));this.gaps()},
  gaps(){const l=L.x;[[1,-1],[1,1],[0,-1],[0,1]].forEach(([a,s],i)=>{const len=this.len(i)+(l<1?Math.max(0,1-(i<2?this.la:this.lb).x)*70*l*(1-l):0),an=this.ang(a),S=mix(1,this.sc.x*this.s.x,l);
      const G=i<2?this.A:this.B,z=an+G.a.x*l,T=this.shake(i<2?-1:1)*l;this.pos[i]=[K0.cx+G.x.x*l+T+Math.cos(z)*len*s*S,K0.cy+G.y.x*l-Math.abs(T)+Math.sin(z)*len*s*S+this.y.x*l]})},
  kidAt(i){return i?[SIDE,SIDE]:[SIDE,-SIDE]}, // the new knots: 0 above, 1 below, seen from the first knot
  kidEye(i,e){const k=this.kids[i],G=i?this.B:this.A,S=this.sc.x*this.s.x,[x,y]=this.kidAt(i),q=Math.SQRT1_2,n=e?k.p.x:-HALF;return[K0.cx+G.x.x+(x+q*n)*S,K0.cy+G.y.x+(y+(i?-q:q)*n)*S+this.y.x]},
  // How far a point is from the nearest green line, in every ring that is there
  clear(x,y){let m=1e4;for(const r of this.lines){const dx=(x-r.x)/r.S,dy=(y-r.y)/r.S,a=dx*r.c+dy*r.s,b=dy*r.c-dx*r.s,t=clamp((a+r.m)/Math.max(.01,r.m+r.p),0,1);m=Math.min(m,(Math.abs(Math.hypot(a+r.m-t*(r.m+r.p),b)-mix(r.r0,r.r1,t))-r.w)*r.S)}return m},
  // The eye keeps a gap to all of them: it moves away from a line that comes close, and gets smaller only if the loop is too narrow
  room(x,y,r,gap){let bx=x,by=y,bd=-1e4;for(let i=0;i<16;i++){const d=this.clear(x,y);if(d>bd){bd=d;bx=x;by=y}if(d>=r+gap)break;const h=.4,gx=this.clear(x+h,y)-this.clear(x-h,y),gy=this.clear(x,y+h)-this.clear(x,y-h),n=Math.hypot(gx,gy)||1,k=Math.min(6,(r+gap-d)*.6+.15);x+=gx/n*k;y+=gy/n*k}
    return[bx,by,Math.min(r,bd-gap)]},
  shake(d){return d*this.tr.x*1.7*Math.sin(now*58)},
  ang(a){const e=this.even.x*L.x,q=Math.PI/4;return a?mix(K0.a,q,e):-mix(K0.b,q,e)},
  len(i){return mix(mix(K0.L[0],K0.L[1],this.big[i].x),HALF,this.even.x*L.x)*mix(1,(i<2?this.la:this.lb).x*this.gl.x*(i<2?this.A:this.B)[i%2?'p':'m'].x,L.x)},rad(i){return Math.max(.02,mix(mix(K0.R[0],K0.R[1],this.big[i].x),LOOP,this.even.x*L.x)*mix(1,this.gr.x,L.x))},
  acts:{
    'Stretch'(m){m.busy=now+3;const f=(a,b)=>{m.la.t=a;m.lb.t=b};f(1.36,.8);m.w.t=.9;m.eyes.forEach(e=>e.feel({size:1.15},.6));notice(m);after(.85,()=>f(.8,1.36));after(1.7,()=>{f(1.28,1.28);m.w.t=.8});after(2.4,()=>{f(1,1);m.w.t=1})},
    'Thicken'(m){m.busy=now+2.8;m.w.t=.62;m.sc.t=.97;after(.5,()=>{m.w.t=1.42;m.sc.t=1.05;m.eyes.forEach(e=>e.feel({bot:.3,smile:1},1.2));notice(m)});after(1.75,()=>{m.w.t=.86});after(2.15,()=>{m.w.t=1;m.sc.t=1})},
    'Distance'(m){const at=m.start(11.4);m.tense(at,1.35);
      at(1.65,()=>{m.cut.to(.5,.45);m.look('gap','gap')});at(2.2,()=>m.cut.to(1,.45)); // a small gap opens at the end of ring A, then the arms open wide
      at(2.55,()=>{m.slide(1,1.3);m.eyes.forEach(e=>e.feel({top:.2},1.2))});
      at(3.8,()=>{m.stand(1,1.1);m.cut.to(0,.6);m.look('out','out');notice(m)}); // each one closes up and stands alone
      at(4.9,()=>{m.A.a.to(.46,.9);m.B.a.to(-.44,.9);m.A.x.to(-112,1.1);m.B.x.to(98,1.1)});
      at(6.35,()=>{m.look('other');m.A.a.to(.98,.6);m.eyes[0].feel({size:1.12},.9)});at(7.05,()=>{m.look('other','other');m.B.a.to(-.96,.6);m.eyes[1].feel({size:1.18},.9)}); // one looks back, then the other
      at(7.75,()=>{m.slide(1,1);m.cut.to(1,.8)});at(8.8,()=>m.slide(0,1.15));at(9.85,()=>m.cut.to(0,.45));m.held(at,10.15)},
    'Reach'(m){const at=m.start(9.9);m.tense(at,.6);
      at(.75,()=>m.cut.to(1,.6));at(1.15,()=>{m.slide(1,1.15);m.look('gap','out')});at(2.25,()=>{m.stand(.62,1);m.cut.to(0,.55);m.look('other','out');notice(m)});
      at(3.2,()=>{m.B.x.to(94,.9);m.B.a.to(-.34,.9);m.eyes[1].feel({top:.28},1.6)}); // the partner turns away
      at(3.75,()=>{const A=m.A;m.B.x.to(46,.9);A.x.to(-132,.8);A.y.to(14,.8);A.a.to(-K0.a,.8);A.m.to(.36,.8);A.p.to(.5,.8);m.cut.to(1,.85);m.B.a.to(-.74,.9);m.B.m.to(1,.9);m.B.p.to(1,.9)});
      at(4.65,()=>{m.A.p.to(2.92,1.15);m.w.t=.86;m.eyes[0].feel({size:1.2},1.4)}); // the other turns and stretches out both arms, one over and one under
      at(5.75,()=>{m.cut.to(0,.5);m.w.t=1});at(5.95,()=>{m.look('other','other');m.eyes[1].feel({size:1.25},.9)}); // the arms close: held
      at(6.6,()=>{for(const G of[m.A,m.B]){G.x.to(0,1.35);G.y.to(0,1.35);G.a.to(0,1.35);G.m.to(1,1.35);G.p.to(1,1.35)}m.s.to(1,1.35)});m.held(at,8.1)},
    'Circle'(m){const O=4.7,at=m.start(18.5),[a,b]=m.kids,z=.58,px=-14-SIDE*z,on=(t,f)=>at(t+O,f);m.eyes.forEach(e=>e.feel({size:1.1},.6));m.even.to(1,1);
      // one: the partner lets go and leaves, one ring is alone
      at(.2,()=>m.solo=true);at(.35,()=>{m.second.shut.set(1);m.second.shut.to(0,.4)});at(.65,()=>m.B.p.to(-1,1.05));at(1.6,()=>m.second.arc.to(0,.45));at(1.85,()=>{m.second.w.to(0,.28);m.look('out')});
      // two: a partner grows through it, and they are Green again
      at(2.75,()=>{m.look('other');m.second.w.to(1,.3);m.second.arc.to(1,.6)});at(3.3,()=>m.B.p.to(1,.8));at(4,()=>m.second.shut.to(1,.4));at(4.25,()=>{m.solo=false;m.look('other','other');m.eyes.forEach(e=>e.feel({bot:.35,smile:1},.7));notice(m)});
      // four: it steps back to make room, both rings stretch along their diagonals, and a new partner grows around each end
      on(.4,()=>{m.s.to(z,1.1);for(const G of[m.A,m.B]){G.x.to(px,1.1);G.y.to(6,1.1)}});
      on(1,()=>{m.A.p.to(FAR,1.25);m.B.p.to(FAR,1.25);m.look('other','out');notice(m)});
      const sprout=(k,t)=>{on(t,()=>{k.p.set(-HALF);k.shut.set(0);k.w.to(1,.3);k.arc.to(1,.65)});on(t+.6,()=>k.p.to(HALF,.85))}; // first the loop, then two arms, one over and one under
      sprout(a,2.1);sprout(b,2.25);on(1.75,()=>m.more.add(2));on(2.95,()=>m.more.add(4));on(3.2,()=>m.more.add(6));on(3.5,()=>m.more.add(1));on(3.65,()=>b.shut.to(1,.4));on(4,()=>{m.more.add(7);m.look('other','other')});on(6.45,()=>m.more.add(5)); // each eye opens when its loop is ready: four corners, four pairs

      on(4.2,()=>b.p.to(HALF+LINK,1));on(4.95,()=>a.p.to(HALF+LINK,1.15));on(6.1,()=>a.shut.to(1,.45)); // they meet on the far side, and the last link closes the circle
      on(6.8,()=>{[...m.eyes,...m.extra].forEach(e=>e.feel({bot:.42,smile:1},1.4));m.w.t=1.12;m.sc.kick(.6);notice(m);yellow.flare.kick(2)});on(7.5,()=>{m.w.t=1;m.sc.kick(.4)});
      const leave=(k,t)=>{on(t,()=>k.shut.to(0,.35));on(t+.3,()=>k.p.to(-HALF,1.1));on(t+1.3,()=>k.arc.to(0,.45));on(t+1.55,()=>k.w.to(0,.28))};
      [[9.45,5],[9.8,7],[10.15,1],[10.35,4],[10.7,6],[11.3,2]].forEach(([t,i])=>on(t,()=>m.more.delete(i)));leave(a,9.6);leave(b,9.95);on(9.7,()=>m.look('other','out')); // they let go one by one
      on(11.5,()=>{m.A.p.to(1,1.1);m.B.p.to(1,1.1)});on(12.1,()=>{m.s.to(1,1.1);m.even.to(0,1.1);for(const G of[m.A,m.B]){G.x.to(0,1.1);G.y.to(0,1.1)}});m.held(at,O+12.7)},
    'Hug'(m){m.busy=now+2.6;m.love=now+2.6;m.la.t=m.lb.t=1.12;after(.35,()=>{m.la.t=m.lb.t=.84;m.w.t=1.14;m.sc.t=1.05;m.eyes.forEach(e=>e.feel({bot:.5,smile:1},1.7));notice(m)});
      [.95,1.35].forEach(t=>after(t,()=>{m.sc.kick(1.2);yellow.flare.kick(2.4)}));after(2.1,()=>{m.la.t=m.lb.t=m.w.t=m.sc.t=1})},
    'Peekaboo'(m){m.busy=now+3;m.shy=true;m.w.t=1.2;after(.35,()=>{m.set=[2,1];m.shy=false;m.w.t=1;m.eyes.forEach(e=>e.feel({top:.3},.5))});after(1.35,()=>{m.shy=true;m.w.t=1.2});after(1.75,()=>{m.set=[0,3];m.shy=false;m.w.t=1;m.love=now+1.4;m.eyes.forEach(e=>e.feel({bot:.45,smile:1},1.1))})},
    'Build'(m){m.rejoin(.02);m.busy=now+3;building(m,2.6);m.set=[0,3];m.shy=true;m.open.forEach(o=>{o.x=o.u=o.t=o.v=0});m.gl.set(0);m.gr.set(0);m.gw.set(.02);m.gw.to(1,.35);
      after(.3,()=>m.gl.to(1,.65));after(.95,()=>m.gr.to(1,.65));after(1.5,()=>{m.shy=false;m.love=now+1.5})}},
  start(T){const id=++this.bond;this.bondOn=true;this.busy=now+T;this.set=[0,3];this.shy=false;this.love=0;this.la.t=this.lb.t=this.w.t=this.sc.t=1;return(t,f)=>after(t,()=>{if(id===this.bond)f()})},
  look(a,b){this.gaze[0]=a??this.gaze[0];if(b)this.gaze[1]=b},
  tense(at,T){ // both pull along their own diagonal, get thin and tremble
    const f=(a,w)=>{this.la.t=this.lb.t=a;this.w.t=w};f(T>1?1.3:1.16,T>1?.82:.9);this.A.x.to(-10,.7);this.A.y.to(-9,.7);this.B.x.to(10,.7);this.B.y.to(-9,.7);this.eyes.forEach(e=>e.feel({size:1.15},T));
    at(T*.3,()=>this.tr.t=1);at(T,()=>{this.tr.t=0;f(1,1);this.s.to(.9,.6);for(const G of[this.A,this.B]){G.x.to(0,.5);G.y.to(0,.5)}})},
  slide(on,T){const D=205*on,[c,q]=DU,A=this.A,B=this.B;A.x.to(-c*D*.7,T);A.y.to(-q*D*.5,T);B.x.to(c*D*.3,T);B.y.to(q*D*.5,T);for(const G of[A,B]){G.a.to(0,T);G.m.to(1,T*.8);G.p.to(1,T*.8)}this.s.to(on?.9:1,T)}, // along the diagonal of ring A
  stand(len,T){const A=this.A,B=this.B,n=len===1?.45:len;A.x.to(-90,T*.8);A.y.to(2,T*1.1);A.a.to(.62,T);B.x.to(90,T*.8);B.y.to(2,T*1.1);B.a.to(-.6,T);A.m.to(.45,T*.5);A.p.to(.4,T*.45);B.m.to(n,T*.45);B.p.to(n,T*.5);this.s.to(.84,T)},
  held(at,t){at(t,()=>{this.gaze=[null,null];this.love=now+1.6;this.la.t=this.lb.t=.88;this.w.t=1.14;this.eyes.forEach(e=>e.feel({bot:.45,smile:1},1.1));notice(this)});at(t+.75,()=>{this.la.t=this.lb.t=this.w.t=1});at(t+1.1,()=>{this.bondOn=false})},
  rejoin(T=.7){this.bond++;this.bondOn=false;this.gaze=[null,null];this.tr.t=0;for(const G of[this.A,this.B]){G.x.to(0,T);G.y.to(0,T);G.a.to(0,T);G.m.to(1,T);G.p.to(1,T)}this.s.to(1,T);this.cut.to(0,T);this.even.to(0,T);this.solo=false;this.second.w.to(1,T*.5);this.second.arc.to(1,T*.6);this.second.shut.to(1,T);this.more.clear();for(const k of this.kids)k.w.to(0,T*.45);this.la.t=this.lb.t=this.w.t=1;this.busy=now+T}, // when another gesture needs one knot
  brace(){this.w.kick(1.6);this.sc.kick(-.7);this.eyes.forEach(e=>e.feel({top:.25,bot:.2},.6))},
  thump(){this.y.kick(-170);this.sc.kick(.8);this.eyes.forEach(e=>e.feel({size:1.15},.5))},
  splashed(){this.shy=true;this.sc.kick(-1.6);this.w.kick(1.6);after(.4,()=>{this.shy=false;this.love=now+1.2})},
  step(h){
    if(this.busy<now){this.la.t=1+Math.sin(now*.9)*.07;this.lb.t=1-Math.sin(now*.9)*.07;this.w.t=1+Math.sin(now*.62+1)*.06;this.sc.t=1}
    [this.sc,this.la,this.lb,this.w,this.y,this.gl,this.gr,this.gw,this.s,this.cut,this.tr,...Object.values(this.A),...Object.values(this.B),this.even,this.second.w,this.second.arc,this.second.shut,...this.kids.flatMap(k=>[k.w,k.arc,k.p,k.shut])].forEach(s=>s.step(h));if(this.bondOn&&L.t<1)this.rejoin(.4);this.gaps();
    this.open.forEach((o,i)=>{const s=this.set.includes(i);o.t=!this.shy&&s&&!(i===3&&this.solo)?1:0;o.step(h);this.big[i].step(h)});
    const p=this.set.map(i=>this.pos[i]),lov=now<this.love;
    this.eyes.forEach((e,i)=>{const o=p[1-i],g=this.gaze[i],S=i?1:-1;if(g){const q=p[i],t=g==='other'?o:g==='gap'?[q[0]+DU[0]*200,q[1]+DU[1]*200]:[q[0]+S*220,q[1]-40+30*Math.sin(now*1.1+i)];e.lookAt(this.off.x+t[0],this.off.y+t[1],.05)}
      else if(lov)e.lookAt(this.off.x+o[0],this.off.y+o[1],.05);
      else if(!e.pt||now>e.pt){e.pt=now+rnd(2,5);if(Math.random()<.5)e.lookAt(this.off.x+o[0],this.off.y+o[1],rnd(.6,1.3))}
      e.step(h,this.off.x+p[i][0],this.off.y+p[i][1])});
    for(let i=4;i<8;i++)this.pos[i]=this.kidEye(i>5?1:0,i%2);
    this.wake.forEach((o,i)=>{const on=this.more.has(i);o.t=on?1:0;o.step(h);if(!on&&o.x<.01)return;const e=this.extra[i],q=this.pos[i],o1=this.pos[[2,6,0,4,3,7,1,5][i]],mid=[K0.cx-14,K0.cy+6],t=Math.sin(now*.9+i*1.7)>-.2?o1:mid; // its partner in the same corner, or the middle of the circle
      e.lookAt(this.off.x+t[0],this.off.y+t[1],.05);e.step(h,this.off.x+q[0],this.off.y+q[1])});
    if(this.eyes[0].b>0&&this.eyes[0].b<h*1.5&&!this.eyes[1].b)after(.09,()=>this.eyes[1].blink());
  },
  put(u){const l=L.x,m=s=>mix(1,s.x,l),gr=mix(1,this.gr.x,l),w=K0.w*m(this.w)*m(this.gw);
    const S=m(this.sc)*mix(1,this.s.x,l),A=this.A,B=this.B,sa=this.shake(-1),sb=this.shake(1),cu=clamp(this.cut.x,0,1)*l;u.knot.value.set(K0.cx,K0.cy+this.y.x*l,0,S);u.apart.value.set((A.x.x+sa)*l/S,(A.y.x-Math.abs(sa))*l/S,(B.x.x+sb)*l/S,(B.y.x-Math.abs(sb))*l/S);u.cut.value.set(Math.min(1,cu/.7)*Math.PI/2,Math.max(0,cu-.7)/.3*16);u.bend.value.set(0,smooth(.4,.9,gr)*K0.g,clamp(1-gr/.4,0,1));
    {const q=Math.PI/4,[a,b]=this.kids,th=k=>k.shut.x>.0005?(1-Math.min(1,k.shut.x))*Math.PI/2:Math.PI-clamp(k.arc.x,0,1)*Math.PI/2,on=k=>k.w.x*w*l,p0=this.kidAt(0),p1=this.kidAt(1),v=u.apart.value;
      u.kidA.value.set(q,HALF,a.p.x,on(a));u.kidB.value.set(-q,HALF,b.p.x,on(b));u.kidAt.value.set(v.x+p0[0],v.y+p0[1],v.x+p1[0],v.y+p1[1]);u.kidCut.value.set(th(a),th(b),LOOP,l*th(this.second))}
    u.ringA.value.set(this.ang(1)+A.a.x*l,this.len(0),this.len(1),w);u.ringB.value.set(this.ang(0)+B.a.x*l,this.len(2),this.len(3),w*mix(1,this.second.w.x,l));u.rad.value.set(this.rad(0),this.rad(1),this.rad(2),this.rad(3));
    {const L4=[],add=(x,y,a,m,p,r0,r1,wd)=>L4.push({x,y,c:Math.cos(a),s:Math.sin(a),m,p,r0,r1,w:wd,S}),v=u.apart.value,oy=this.y.x*l,X=q=>K0.cx+q*S,Y=q=>K0.cy+oy+q*S,g=u.ringA.value,q=u.ringB.value,ka=u.kidA.value,kb=u.kidB.value,at=u.kidAt.value;
      add(X(v.x),Y(v.y),g.x,g.y,g.z,this.rad(0),this.rad(1),w);if(q.w>2.5)add(X(v.z),Y(v.w),q.x,q.y,q.z,this.rad(2),this.rad(3),q.w);if(ka.w>2.5)add(X(at.x),Y(at.y),ka.x,ka.y,ka.z,LOOP,LOOP,ka.w);if(kb.w>2.5)add(X(at.z),Y(at.w),kb.x,kb.y,kb.z,LOOP,LOOP,kb.w);this.lines=L4;
      for(let i=0;i<8;i++){const j=i<4?this.set.indexOf(i):-1,e=j<0?(this.more.has(i)||this.wake[i].x>.01||i>3?this.extra[i]:this.eyes[0]):this.eyes[j],s=clamp(Math.max(i<4?this.open[i].x:0,this.wake[i].x),0,1.3),E=u.ey.value[i];if(s<.02){E.z=0;continue}
        const big=e.size.x*Math.pow(S,.75),x=this.pos[i][0],y=this.pos[i][1],f=this.room(x+e.x.x*Math.sqrt(S),y+e.y.x*Math.sqrt(S),18.5*big*Math.max(1,s),4.5*Math.sqrt(S));this.spots[i]=f;
        E.set(mix(x+e.x.x,f[0],l),mix(y+e.y.x,f[1],l),Math.min(s,1)*mix(1,Math.max(0,f[2])/18.5/e.size.x,l),0);u.look.value[i].set(0,0,e.size.x,l);u.lid4.value[i].set(e.lt,e.lb,0,e.smile.x)}}}
};
const cast=[red,blue,yellow,green];
const ringPts=(cx,cy,rx,ry,t,f)=>[0,1,2,3].map(i=>{const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a),K=.5523,q=(x,y)=>f(cx+x*rx,cy+y*ry),p=q(c,s),h=q(c-s*K,s+c*K),g=q(c+s*K,s-c*K);return{x:p[0],y:p[1],ox:h[0]-p[0],oy:h[1]-p[1],ix:g[0]-p[0],iy:g[1]-p[1]}});
red.anchors=function(){const u=this.u,b=u.body.value,q=u.leg.value,p=u.hips.value,h=u.hole.value,f=u.feet.value,c=Math.cos(b.z),s=Math.sin(b.z),W=(x,y)=>[b.x+(x*c-y*s)*q,b.y+(x*s+y*c)*q];
  const o=ringPts(0,0,125,125,0,W);if(h.z>4)o.push(...ringPts(h.x,h.y,h.z,h.z,0,W));if(this.legs.x>.1||L.x<.5)o.push(...[[f.x,f.y],[f.z,f.w],[p.x,p.y],[p.z,p.w]].map(([x,y])=>({x,y,c:1,ix:0,iy:0,ox:0,oy:0})));return o};
blue.anchors=function(){const D=this.pts,ring=o=>Array.from({length:16},(_,k)=>{const i=k*12,g=q=>o+((q+BN)%BN)*4,a=g(i-1),b=g(i+1),c=g(i),tip=i===0; // 16 anchor points
    return{x:D[c],y:D[c+1],c:tip?1:0,ix:tip?(D[a]-D[c])*4:(D[a]-D[b])*2,iy:tip?(D[a+1]-D[c+1])*4:(D[a+1]-D[b+1])*2,ox:tip?(D[b]-D[c])*4:(D[b]-D[a])*2,oy:tip?(D[b+1]-D[c+1])*4:(D[b+1]-D[a+1])*2}});
  return[...ring(0),...(this.two?ring(BN*4):[]),...(L.x<.5?this.crest.p:this.drops.filter(d=>d.r>6&&d.kind!=='fly').map(d=>({x:d.x,y:d.y,ix:0,iy:0,ox:0,oy:0})))]};
yellow.anchors=function(){const k=this.med.x*(1-this.prim.x)*L.x,W=(x,y)=>this.warp(x,y,k);return[...this.body.p.map(p=>{const o={c:p.c};carry(o,p,W);return o}),...this.drops.flatMap(d=>d.pts&&d.w>4?d.pts:[])]};
green.anchors=function(){const u=this.u,k=u.knot.value,R=u.rad.value,t0=u.bend.value.x,P=u.apart.value,cu=u.cut.value,o=[],ring=(g,r0,r1,ox,oy,open)=>{const c=Math.cos(g.x),s=Math.sin(g.x),W=(x,y)=>{const X=x*c-y*s+ox,Y=x*s+y*c+oy,t=k.z+t0*Math.exp(-(X*X+Y*Y)/9000),C=Math.cos(t),S=Math.sin(t);return[k.x+(X*C-Y*S)*k.w,k.y+(X*S+Y*C)*k.w]};
    const add=(x,y,hx,hy)=>{const p=W(x,y),a=W(x+hx,y+hy);o.push({x:p[0],y:p[1],ox:a[0]-p[0],oy:a[1]-p[1],ix:0,iy:0})};
    if(r0<6){add(-g.y,0,0,0);add(g.z,0,0,0);return}
    add(-g.y,-r0,-r0*.55,0);add(-g.y,r0,-r0*.55,0);add(-g.y-r0,0,0,r0*.55);add(g.z,-r1,r1*.55,0);add(g.z,r1,r1*.55,0);if(open>.05){const a=Math.min(open,Math.PI/2);for(const q of[-1,1])add(g.z+r1*Math.cos(a)-cu.y,q*r1*Math.sin(a),0,0)}else add(g.z+r1,0,0,r1*.55)};
  ring(u.ringA.value,R.x,R.y,P.x,P.y,cu.x);ring(u.ringB.value,R.z,R.w,P.z,P.w,0);return o};
cast.forEach(m=>m.vis=new Spring(0,60,14));
const building=(m,sec)=>{m.build=now+sec};

/* ============ director: idle life and chain reactions ============ */
let nextBig=3.4,lastWho=null;
// Blue is slow and Yellow is fast, and each has one rare moment of the other. They take turns, so each comes about once a minute.
let nextRare=rnd(16,24),rare=0,nextPair=rnd(9,13),nextBond=rnd(22,28),bonds=0,nextCircle=rnd(48,56); // Green's story comes about every 40 seconds: Distance and Reach take turns. // about every 30 seconds Blue parts into two and flows together again
const RARE=[['blue','Burst'],['yellow','Still']],onlyOnClick={blue:['Whirlpool','Splash','Burst','Yin yang'],yellow:['Still','Left','Right','Up','Down'],green:['Distance','Reach','Circle']};
const small={red:()=>red.busy<now&&pick([()=>red.acts['Double take'](red),()=>red.acts.Tiptoe(red)])(),blue:()=>{blue.puff.kick(45);blue.newPose()},yellow:()=>yellow.flare.kick(4),green:()=>{green.love=now+1.5}};
function direct(){
  if(L.t<1||now<nextBig)return;
  if(now>nextRare){const[w,a]=RARE[rare%2],m=cast.find(c=>c.name===w);if(m.busy<now){rare++;nextRare=now+rnd(24,36);lastWho=m;play(w,a);nextBig=now+rnd(6,7.5);return}}
  if(now>nextBond&&green.busy<now){lastWho=green;play('green',bonds++%2?'Reach':'Distance');nextBig=now+rnd(5.5,7);return}
  if(now>nextCircle&&green.busy<now){lastWho=green;play('green','Circle');nextBig=now+rnd(6,8);return}
  if(now>nextPair&&blue.busy<now){lastWho=blue;play('blue','Yin yang');nextBig=now+rnd(4.5,6);return}
  const m=pick(cast.filter(c=>c!==lastWho));lastWho=m;if(m.busy>now){nextBig=now+1;return}
  play(m.name,pick(Object.keys(m.acts).filter(a=>a!=='Build'&&!(onlyOnClick[m.name]||[]).includes(a))));nextBig=now+rnd(4.6,7.4);
  if(m!==red&&Math.random()<.4)after(rnd(.9,1.5),()=>red.busy<now&&red.acts.Inspect(red,m));
  else if(Math.random()<.5)after(rnd(1,2),()=>small[pick(cast.filter(c=>c!==m&&c.busy<now)||cast)?.name||'green']());
}
function play(who,act){const m=cast.find(c=>c.name===who);if(!m||!m.acts[act])return;
  if(m===green&&m.bondOn&&act!=='Build'){m.rejoin();after(.75,()=>play(who,act));return}
  if(m===green&&(act==='Distance'||act==='Reach')){nextBond=now+rnd(38,44);nextCircle=Math.max(nextCircle,now+rnd(18,22))}
  if(m===green&&act==='Circle'){nextCircle=now+rnd(58,66);nextBond=Math.max(nextBond,now+rnd(24,30))}
  if(m===blue&&act!=='Build'&&(m.two||m.apart.q)){if(act!=='Yin yang'){if(m.two)m.join();after(.7,()=>{if(!m.two)play(who,act)})}return} // first back to one, then the next gesture
  L.t=1;syncSettle();if(m===yellow&&act!=='Still')m.stir();notice(m);nextBig=Math.max(nextBig,now+3.5);m.acts[act](m)}

/* ============ UI: the toolbar above the stage ============ */
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let paused=false,quietUntil=0;
const syncSettle=()=>{$('settle').setAttribute('aria-pressed',L.t<1);$('settle').textContent=L.t<1?'Bring to life':'Logo pose'};
const wake=()=>{if(paused)$('pause').click()};
$('settle').addEventListener('click',()=>{wake();L.t=L.t<1?1:0;if(L.t===1)nextBig=now+1.2;syncSettle()});
const buildAll=()=>{nextBig=now+4.2;[red,blue,yellow,green].forEach((m,i)=>after(i*.16,()=>m.acts.Build(m)))};
const hideFirst=()=>{red.grow.set(.02);red.open.set(0);red.legs.set(0);red.app.x=red.app.u=red.app.t=0;blue.k.size.set(.02);blue.k.prim.set(1);blue.app.x=blue.app.u=blue.app.t=0;blue.drops=[];yellow.grow.set(.02);yellow.prim.set(1);yellow.app.x=yellow.app.u=yellow.app.t=0;green.gl.set(0);green.gr.set(0);green.gw.set(.01);green.shy=true;green.open.forEach(o=>o.x=o.u=o.t=0);blue.nextB=9;for(const b of yellow.tr.b)b.set(yellow.vals())};
$('buildAll').addEventListener('click',()=>{wake();L.t=1;syncSettle();buildAll()});
$('ptsBtn').addEventListener('click',()=>{showPts=!showPts;$('ptsBtn').setAttribute('aria-pressed',showPts);$('gl').style.touchAction=showPts?'none':'';if(paused)draw()});
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').setAttribute('aria-pressed',paused);$('pause').textContent=paused?'Resume':'Pause'});
const windText=()=>{const v=+$('wind').value,a=Math.abs(v);air.base=v/100;$('windOut').textContent=a<6?'Still':(a<35?'Light':a<70?'Strong':'Gale')+(v>0?', to the right':', to the left')};
$('wind').addEventListener('input',()=>{windText();wake();if(L.t<1){L.t=1;syncSettle()}});windText();

/* ============ three.js ============ */
const view={x:0,y:0,w:1420,h:560};
let cap=2,slow=0;
let R3,scene,cam,quads=[],streaks=[],ready=false;
function boot(){
  const T=THREE,cv=$('gl');
  R3=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'high-performance'});
  R3.setClearColor(0,0);R3.autoClear=false;
  scene=new T.Scene();cam=new T.OrthographicCamera(0,1,0,1,-1,1);
  const v4=()=>new T.Vector4(),v4s=n=>Array.from({length:n},v4),V=x=>({value:x}),hex=h=>V(new T.Vector3((h>>16&255)/255,(h>>8&255)/255,(h&255)/255));
  const shared={px:V(1),time:V(0),live:V(1)};
  const eyeU=()=>({eye:V(v4()),eye2:V(new T.Vector4(1,1,0,0)),lid:V(v4()),pup:V(v4())});
  const mk=(m,frag,un,b)=>{const u={...shared,off:V(m.off=new T.Vector2()),...un};
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([b[0],b[1],0,b[2],b[1],0,b[2],b[3],0,b[0],b[3],0]),3));g.setIndex([0,1,2,0,2,3]);
    const q=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:frag,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}));
    q.frustumCulled=false;q.renderOrder=quads.length;m.u=u;m.quad=q;scene.add(q);quads.push(q)};
  mk(red,RED,{...eyeU(),body:V(v4()),hips:V(v4()),feet:V(v4()),leg:V(1),hole:V(new T.Vector3()),col:hex(0xf00b29)},[-90,-90,400,380]);
  mk(green,GREEN,{knot:V(v4()),ringA:V(v4()),ringB:V(v4()),rad:V(v4()),apart:V(v4()),kidA:V(v4()),kidB:V(v4()),kidAt:V(v4()),kidCut:V(v4()),cut:V(new T.Vector2()),bend:V(new T.Vector3()),ey:V(v4s(8)),look:V(v4s(8)),lid4:V(v4s(8)),col:hex(0x03964e)},[K0.cx-340,K0.cy-320,K0.cx+340,K0.cy+320]);
  const s2=new T.Scene(),fq=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:FV,fragmentShader:F_SDF,depthTest:false,depthWrite:false,uniforms:{pts:V(null),box0:V(v4()),rows:V(1)}})),c2=new T.Camera();fq.frustumCulled=false;s2.add(fq);
  const curveField=(m,rows,N,n=128)=>{m.pts=new Float32Array(n*2*4);const t=new T.DataTexture(m.pts,n,2,T.RGBAFormat,T.FloatType);t.minFilter=t.magFilter=T.NearestFilter;
    const rt=new T.WebGLRenderTarget(N,N,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
    return m.field={rt,box:v4(),n:new T.Vector2(N,N),run(){t.needsUpdate=true;this.box.set(...m.box);const u=fq.material.uniforms;u.pts.value=t;u.box0.value.copy(this.box);u.rows.value=this.two===false?1:rows;R3.setRenderTarget(rt);R3.render(s2,c2)}}};
  R3.extensions.get('EXT_color_buffer_float')||R3.extensions.get('EXT_color_buffer_half_float');
  const fy=curveField(yellow,1,448),fb=curveField(blue,2,380,BN);
  yellow.tpts=new Float32Array(56*10*4);{const tt=new T.DataTexture(yellow.tpts,56,10,T.RGBAFormat,T.FloatType);tt.minFilter=tt.magFilter=T.NearestFilter;yellow.tb=v4s(10);
    const pt=new T.DataTexture(yellow.pts,128,2,T.RGBAFormat,T.FloatType);pt.minFilter=pt.magFilter=T.NearestFilter;
    const mat=new T.ShaderMaterial({vertexShader:FV,fragmentShader:F_FIRE,depthTest:false,depthWrite:false,uniforms:{pts:V(pt),tng:V(tt),box0:V(v4()),tb:V(yellow.tb),bb:V(yellow.bb=v4()),melt:V(20)}});
    fy.run=function(){pt.needsUpdate=tt.needsUpdate=true;this.box.set(...yellow.box);mat.uniforms.box0.value.copy(this.box);mat.uniforms.melt.value=.01+15*clamp(L.x,0,1);const old=fq.material;fq.material=mat;R3.setRenderTarget(this.rt);R3.render(s2,c2);fq.material=old}}
  mk(yellow,YELLOW,{...eyeU(),sdf:V(fy.rt.texture),texN:V(fy.n),box0:V(fy.box),glint:V(new T.Vector3()),col:hex(0xffc800)},[270,-250,1280,780]);
  mk(blue,BLUE,{...eyeU(),sdf:V(fb.rt.texture),texN:V(fb.n),box0:V(fb.box),drop:V(v4s(30)),dropB:V(v4s(30)),whirl:V(v4()),sq:V(v4()),glint:V(v4()),core:V(new T.Vector2()),glue:V(0),eyeB:V(v4()),pupB:V(v4()),col:hex(0x0041e0)},[-1500,-1300,2500,1700]);
  // faint streaks make the wind visible
  for(let i=0;i<9;i++){const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthTest:false,side:T.DoubleSide,uniforms:{a:V(0),s:V(rnd(9)),L:V(200)},
    vertexShader:`varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp float;varying vec2 q;uniform float a,s,L;void main(){float y=q.y*30.+sin(q.x*7.+s)*6.;float w=2.2*sqrt(max(0.,1.-4.*q.x*q.x));float d=abs(y)-w;gl_FragColor=vec4(.08,.07,.05,a*clamp(.5-d/max(fwidth(y),.001),0.,1.));}`}));
    m.frustumCulled=false;m.renderOrder=-1;scene.add(m);streaks.push({m,x:rnd(),y:rnd(),v:rnd(.8,1.3)})}
  boot.shared=shared;
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;$('msg').textContent='The graphics context was lost. Reload the page to start again.'});
  cast.forEach(m=>m.init());
  const ro=new ResizeObserver(resize);ro.observe($('stage'));resize();
}
function resize(){
  const w=$('stage').clientWidth,h=$('stage').clientHeight;if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,cap);R3.setPixelRatio(dpr);R3.setSize(w,h,false);
  const A={w:1490,h:520},B={w:700,h:930},sa=Math.min(w/A.w,h/A.h),sb=Math.min(w/B.w,h/B.h),row=sa>=sb*.92,s=Math.max(row?sa:sb,.05);
  const nw=w/s,nh=h/s,old=view.w/view.h;
  Object.assign(view,{w:nw,h:nh,x:row?665-nw/2:350-nw/2,y:row?200-nh/2:440-nh/2});
  // base place, then extra room that opens only while the mascots are alive
  const P=row?[[0,0,-52,8],[0,0,-24,8],[0,0,40,8],[0,0,80,8]]:[[20,45,-32,0],[40,45,16,0],[-610,470,-8,0],[-625,440,8,0]];
  cast.forEach((m,i)=>m.place=P[i]);settlePlaces();
  cam.left=view.x;cam.right=view.x+nw;cam.top=view.y;cam.bottom=view.y+nh;cam.updateProjectionMatrix();
  boot.shared.px.value=1/(s*dpr);$('over').width=w*dpr;$('over').height=h*dpr;
  if(ready&&paused)draw();
}

const settlePlaces=()=>cast.forEach(m=>m.off.set(m.place[0]+m.place[2]*L.x,m.place[1]+m.place[3]*L.x));
/* ============ loop ============ */
const H=1/240;let acc=0;
function step(dt){
  acc+=dt;
  while(acc>=H){acc-=H;now+=H;
    if(queue.length){const q=queue.filter(e=>e[0]<=now);if(q.length){queue=queue.filter(e=>e[0]>now);q.forEach(e=>e[1]())}}
    for(const w of[...tweens]){w.t+=H/w.dur;if(w.t>=1){tweens.delete(w);w.f(1);w.done&&w.done()}else w.f(w.t);}
    const poke=now-ptr.last<.25&&Math.hypot(ptr.x-yellow.off.x-776,ptr.y-yellow.off.y-190)<230?clamp(ptr.vx/1600,-1.1,1.1):0;
    air.gust.step(H);air.s.t=clamp(air.base+Math.sin(now*.6)*.07+air.gust.x+poke,-1.6,1.6);air.x=air.s.step(H);
    if(grab)pullAnchor();
    L.step(H);direct();cast.forEach(m=>{m.vis.t=showPts||now<(m.build||0)?1:0;m.vis.step(H)});cast.forEach(m=>m.step(H));
  }
  settlePlaces();
  if(now-ptr.last<.12&&!grab)for(const m of[blue,yellow])for(const o of[m.body])o.poke(ptr.x-m.off.x,ptr.y-m.off.y,clamp(ptr.vx,-1600,1600)*dt*4.2,clamp(ptr.vy,-1600,1600)*dt*4.2,75);
  ptr.vx*=.8;ptr.vy*=.8;
  streaks.forEach(s=>{const W=air.x*L.x;s.x+=W*s.v*dt*.75;if(s.x>1.2||s.x<-.2){s.x=W>0?-.15:1.15;s.y=rnd(.06,.94)}
    const ln=120+Math.abs(W)*230;s.m.scale.set(ln,30,1);s.m.position.set(view.x+s.x*view.w,view.y+s.y*view.h,0);s.m.material.uniforms.a.value=clamp(Math.abs(W)-.3,0,1)*.17});
}
function draw(){boot.shared.time.value=now;boot.shared.live.value=L.x;cast.forEach(m=>m.put(m.u));blue.field.run();yellow.field.run();R3.setRenderTarget(null);R3.clear();R3.render(scene,cam);overlay()}
/* Anchor overlay: filled squares are corners, open circles are smooth points, lines are handles. */
let grab=null;
function overlay(){const c=$('over'),g=c.getContext('2d'),s=c.width/view.w,px=c.width/$('stage').clientWidth;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
  cast.forEach(m=>{const v=clamp(m.vis.x,0,1);if(v<.02||!m.anchors)return;const X=x=>(x+m.off.x-view.x)*s,Y=y=>(y+m.off.y-view.y)*s;g.globalAlpha=v;g.lineWidth=1.5*px;g.strokeStyle='#14110c';
    m.anchors().forEach(a=>{const x=X(a.x),y=Y(a.y),q=[[a.ix,a.iy],[a.ox,a.oy]];
      for(const[hx,hy]of q){if(Math.hypot(hx,hy)<5)continue;const ex=X(a.x+hx*v),ey=Y(a.y+hy*v);g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.strokeStyle='#fef7e8';g.lineWidth=3.5*px;g.stroke();g.strokeStyle='#14110c';g.lineWidth=1.5*px;g.stroke();g.beginPath();g.arc(ex,ey,2.8*px,0,7);g.fillStyle='#14110c';g.fill()}
      const r=(grab&&grab.a===a?7.5:5.2)*px*v;g.beginPath();if(a.c)g.rect(x-r*.85,y-r*.85,r*1.7,r*1.7);else g.arc(x,y,r,0,7);g.fillStyle=a.c?'#14110c':'#fef7e8';g.fill();g.strokeStyle=a.c?'#fef7e8':'#14110c';g.lineWidth=2*px;g.stroke()})});g.globalAlpha=1}
function pullAnchor(){const{o,i,m}=grab,n=o.p.length,a=o.p[i],dx=clamp(ptr.x-m.off.x-a.bx,-170,170),dy=clamp(ptr.y-m.off.y-a.by,-170,170);
  o.pull.forEach((s,j)=>{const k=Math.min((j-i+n)%n,(i-j+n)%n),w=k===0?1:k===1?.34:0;s[0].t=dx*w;s[1].t=dy*w});m.eye.lookAt(ptr.x,ptr.y,.2)}
const letGo=()=>{if(!grab)return;grab.o.pull.forEach(s=>{s[0].t=s[1].t=0});grab.m.eye.feel({size:1.2},.5);grab=null};
$('stage').addEventListener('pointerdown',e=>{if(!showPts||L.t<1)return;const[x,y]=toWorld(e);let bd=26*view.w/$('stage').clientWidth;for(const m of[blue,yellow])for(const o of[m.body])o.p.forEach((a,i)=>{const d=Math.hypot(a.x+m.off.x-x,a.y+m.off.y-y);if(d<bd){bd=d;grab={o,i,m,a}}});
  if(grab){ptr.x=x;ptr.y=y;wake();$('stage').setPointerCapture(e.pointerId);dragged=true}});
addEventListener('pointerup',letGo);addEventListener('pointercancel',letGo);
let dragged=false;
let lastT=0,seen=true,manual=false;
function loop(t){requestAnimationFrame(loop);if(!ready||manual)return;const dt=Math.min((t-lastT)/1000||.016,.05);lastT=t;if(paused||!seen||document.hidden)return;step(dt);draw();
  slow=mix(slow,dt,.03);if(slow>.026&&cap>.8&&t>4000){cap=Math.max(.8,Math.min(cap,devicePixelRatio||1)*.75);slow=.012;resize()}}

const toWorld=e=>{const r=$('gl').getBoundingClientRect();return[view.x+(e.clientX-r.left)/r.width*view.w,view.y+(e.clientY-r.top)/r.height*view.h]};
let pt=0;
$('stage').addEventListener('pointermove',e=>{const[x,y]=toWorld(e),t=performance.now(),dt=Math.max(.008,(t-pt)/1000);pt=t;
  if(ptr.on&&dt<.2){ptr.vx=mix(ptr.vx,(x-ptr.x)/dt,.5);ptr.vy=mix(ptr.vy,(y-ptr.y)/dt,.5)}else ptr.vx=ptr.vy=0;ptr.x=x;ptr.y=y;ptr.on=true;ptr.last=now;
  const v=Math.hypot(ptr.vx,ptr.vy);
  if(v>1700&&now>quietUntil&&L.t===1&&!grab&&Math.hypot(x-blue.off.x-482,y-blue.off.y-197)<140){quietUntil=now+.5;blue.puff.kick(40);blue.eye.feel({size:1.2},.6);for(let i=0;i<3;i++)blue.emit(x-blue.off.x,y-blue.off.y-30,clamp(ptr.vx*.14,-300,300)+rnd(-90,90),clamp(ptr.vy*.12,-300,60)-rnd(160,330),rnd(6,13))}});
$('stage').addEventListener('pointerleave',()=>{ptr.on=false});
$('stage').addEventListener('click',e=>{if(dragged){dragged=false;return}const[x,y]=toWorld(e);let b=null,bd=190;cast.forEach(m=>{const d=Math.hypot(x-m.off.x-m.c.x,y-m.off.y-m.c.y);if(d<bd){bd=d;b=m}});if(b){wake();play(b.name,pick(Object.keys(b.acts)))}});

try{
  boot();ready=true;$('msg').remove();
  if(calm){L.x=L.t=0;syncSettle()}
  if(!calm)hideFirst();step(.02);draw();if(!calm){nextBig=9;after(.25,buildAll)}
  const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting});io.observe($('stage'));
  requestAnimationFrame(loop);
}catch(err){console.error(err);$('msg').textContent='The mascots could not start. This page needs WebGL.'}

return{
  ready:()=>ready,
  play(who,act){if(!ready)return;wake();play(who,act)},
  // Play one of a mascot's own moves (who: red, blue, yellow or green) and return roughly how long it lasts, in seconds
  act(who,act){const m=cast.find(c=>c.name===who);if(!ready||!m||!m.acts[act])return 0;wake();const late=m===green&&green.bondOn?.75:0;play(who,act); // Niko first lets go of a story it is in
    const T={Inspect:2.9,'Double take':1.9,'Yin yang':10.6,Burst:4,'Flare up':2.2,Left:2.2,Right:2.2,Up:2.2,Down:2.2,Circle:18.5,Reach:9.9};return(T[act]??Math.max(1.5,m.busy-now))+late},
  // for checking from the console
  state:()=>({now,alive:L.x,paused,busy:Object.fromEntries(cast.map(m=>[m.name,Math.max(0,m.busy-now)])),yellow:yellow.mode,blueTwo:blue.two,greenBond:green.bondOn}),
  manual(on){manual=on},advance(sec,fps=60){for(let i=0;i<sec*fps;i++)step(1/fps);draw()}};
}
