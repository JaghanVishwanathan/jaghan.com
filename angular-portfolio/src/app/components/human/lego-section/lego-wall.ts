// @ts-nocheck
// The photos that follow the rocket. One set of bricks builds every photo: scrolling breaks a photo
// apart, scatters its bricks across the screen and gathers them into the next one, ending with all nine.
// Ported from the design prototype, which is plain JavaScript; only the exported signature is typed.
// Models: MODELS. Last screen: WALL. Timing: INTRO (ms) and SCROLL (screen heights).
import { CLICKS } from './lego-clicks';
import type { LegoDrawing } from './lego-scene';

export interface LegoWall {
  /** Load the photos. Until they are ready, begin() waits. */
  load(drawings: Record<string, LegoDrawing>): Promise<void>;
  /** Let the bricks rain down and build the first photo. */
  begin(): void;
  /** Clear the screen for the rocket. */
  reset(): void;
  /** Reduced motion: show the photos as a simple list. */
  setStill(still: boolean): void;
  destroy(): void;
}

export function initWall(root: HTMLElement, photos: string): LegoWall {
/* ── 1. Models. When a photo arrives, replace drawing and back with photo:'<file name>'.
      focus is the part of the photo, left to right, to keep when it is cropped. ── */
const MODELS=[
 {name:'The Artemis Launch System',photo:'artemis',alt:'Tall brick-built Artemis rocket with an orange core stage and white boosters on a black launch stand.'},
 {name:'Shuttle Discovery',photo:'shuttle',alt:'White and black space shuttle model on a stand, beside a small model of a space telescope.'},
 {name:'Lunar Rover',photo:'lunar',alt:'Lunar rover model seen head-on, with white wheels, two antennas and round blue lamps.'},
 {name:'F1 Mercedes AMG Petronas',focus:.6,photo:'f1',alt:'Black and teal Formula 1 car model with a driver in a teal helmet.'},
 {name:'Batmobile',photo:'batmobile',alt:'Low grey Batmobile model with large black tyres, seen from the front corner.'},
 {name:'Batman',focus:.38,photo:'batman',alt:'Batman minifigure in a grey archway beside a minifigure in a pinstripe suit.'},
 {name:'The Office of Dumbledore',focus:.6,photo:'office',alt:'Small brown desk and chair with a pointed hat, books, a red bird and a wizard minifigure.'},
 {name:'Back to the Future car',drawing:'timecar',back:'#2C5470',alt:'Brick drawing of a low silver car with dark windows.'},
 {name:'Ferrari 499P',drawing:'racer',back:'#E3CFA4',alt:'Brick drawing of a red racing car with a tall rear wing.'}];
const LAST=MODELS.length;                                 // the step after the last model: all of them at once
const INTRO={drop:1900,rise:1000,sharpen:800,overlap:350}; // ms
const SCROLL={hold:.14,change:.62,end:.3};                 // in screen heights, per model
/* The last wall, measured in bricks: [model, x, y, width, height]. Artemis stands in the middle. One brick between photos.
   The number of bricks here is the number used throughout. */
const WALL={
 wide:{cols:69,rows:51,at:[[0,22,0,25,51],[1,0,0,21,12],[2,0,13,21,12],[4,0,26,21,12],[7,0,39,21,12],[3,48,0,21,12],[6,48,13,21,12],[5,48,26,21,12],[8,48,39,21,12]]},
 phone:{cols:37,rows:49,at:[[0,12,11,13,27],[1,0,0,18,10],[4,19,0,18,10],[2,0,11,11,13],[5,0,25,11,13],[3,26,11,11,13],[6,26,25,11,13],[7,0,39,18,10],[8,19,39,18,10]]}};
const NAV=68,STEP=SCROLL.hold+SCROLL.change;

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),seg=(v,a,b)=>clamp((v-a)/(b-a)),ease=t=>t*t*(3-2*t),$=s=>root.querySelector(s);
const section=root,stage=$('.lego-stage'),canvas=$('.lego-wall'),caption=$('.lego-caption'),capName=$('.lego-caption b'),capCount=$('.lego-caption span'),picks=$('.lego-picks'),replay=$('#lego-ctl');
const stacked=matchMedia('(max-width:820px) and (orientation:portrait)');
section.style.setProperty('--screens',1+STEP*LAST+SCROLL.hold+SCROLL.end);
MODELS.forEach((m,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Show '+m.name);b.tabIndex=-1;picks.append(b);
  b.onpointerenter=b.onfocus=()=>hint=i;b.onpointerleave=b.onblur=()=>hint=-1;b.onclick=e=>{e.stopPropagation();goTo(i)}});

/* ── 2. The bricks. Each one is an instance; all movement happens in this shader. ── */
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 v;      // brick shape, in brick widths; z=0 is the face
layout(location=1) in vec3 n;
layout(location=2) in vec3 part;   // face uv, kind: 0 side, 1 face, 2 stud side, 3 stud top
layout(location=3) in vec3 A;      // place in the first photo: x, y, present
layout(location=4) in vec3 Bp;     // place in the next photo
layout(location=7) in vec4 self;   // order in the sweep, random, place on the full screen
layout(location=5) in vec3 cA; layout(location=6) in vec3 cB;
uniform vec4 uvA,uvB;              // grid size and texture crop of each photo
uniform vec2 size,screen,centre;   // brick size in A and B; canvas size; middle of the photo
uniform float big,photoA,photoB,flip,yaw,D,p,drop,sharpen,tilt,zoom,hover,ringT; uniform vec2 mouse,ring;
out vec3 vc; out vec2 vuv; out vec2 fuv; flat out float kind; flat out float side; out float flatness; out float haze; out vec3 N;
float ease(float t){return t*t*(3.-2.*t);}
float lag(float t,float d,float s){return clamp(t*(1.+s)-d*s,0.,1.);}
mat3 turn(vec3 a,float r){float c=cos(r),s=sin(r),k=1.-c;return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
void main(){
  float rnd=self.y,o=mix(self.x,1.-self.x,flip);
  // travel from A to B
  // burst out until the bricks fill the screen, change colour there, then gather again
  float gone=ease(lag(clamp((p-.12)/.3,0.,1.),o,.8)),home2=ease(lag(clamp((p-.56)/.32,0.,1.),o,.8)),air=gone*(1.-home2);
  float q=ease(lag(clamp((p-.36)/.28,0.,1.),o,1.2)),onB=step(.5,q);
  float s=mix(size.x,size.y,q);
  vec2 home=mix(A.xy*size.x,Bp.xy*size.y,q);
  // photo <-> brick
  float a=ease(lag(clamp(p/.24,0.,1.),o,.9)),b=ease(lag(clamp((p-.76)/.24,0.,1.),o,.9));
  float brick=max(1.-ease(lag(sharpen,o,.9)),mix(a,1.-b,onB));
  // the bricks under the pointer, and a ring where you tap
  float d=distance(home,mouse),near=hover*smoothstep(1.,.25,d/(size.x*(p<.5?1.:0.)+size.y*(p<.5?0.:1.))/9.);
  float w=ringT*1100.,rd=distance(home,ring),wave=ringT>0.&&ringT<1.?exp(-pow((rd-w)/70.,2.))*(1.-ringT):0.;
  brick=clamp(max(brick,max(near,wave*1.6)),0.,1.);
  brick=max(brick,mix(1.-photoA,1.-photoB,onB)); // the final wall has no photo to turn into
  float z=near*s*1.1+wave*s*4.+sin(3.14159*mix(a,b,onB))*s*.9*(1.-air);

  vec2 xy=home;
  // first arrival: rain down the whole screen, then gather on the plate
  float g=lag(drop,rnd*.55+o*.45,1.6),fall=(1.-g)*(1.-g);
  float away=max(air,ease(1.-g)); s=mix(s,big*mix(.75,1.2,fract(rnd*7.3)),away);
  float there=mix(A.z,Bp.z,q)*step(.0001,g);
  mat3 R=turn(normalize(vec3(cos(rnd*9.),sin(rnd*9.),.35)),6.28318*(.35*gone+.3*q+.35*home2+fall*.8*(rnd>.5?1.:-1.)));
  vec3 l=v; float up=brick;
  if(part.z>1.5) l.z=l.z*up-(1.-step(.02,up))*.05;
  if(part.z<1.5) l.z*=smoothstep(0.,.12,up);                 // at rest a brick is a flat piece of the photo
  l.xy*=mix(1.04,.965,smoothstep(0.,.15,brick));
  vec3 P=R*(l*s*there);
  N=R*n;
  haze=0.;
  // tip the whole thing back to the rocket's isometric angle
  float rz=.7853982*tilt*yaw,rx=-.9553166*tilt; mat3 T=turn(vec3(1,0,0),rx)*turn(vec3(0,0,1),rz);
  float deep=D*mix(-1.7,.42,pow(fract(rnd*13.7),1.7)); // most bricks drift far behind, a few come close
  vec3 full=vec3((self.zw*screen*1.1+vec2(0,pow(1.-g,1.4)*screen.y*1.15)-centre)*(D-deep)/D,deep);
  P=T*P*mix(zoom,1.,away)+mix(T*vec3(xy,z)*zoom,full,away); N=T*N;
  haze=away*.78*smoothstep(-.05,-1.6,deep/D); float W=D-P.z; vec2 c=centre/(screen*.5);
  gl_Position=vec4(c*W+P.xy/(screen*.5)*D,(4.1*W-.8*D)/3.9,W);
  vc=mix(cA,cB,smoothstep(.42,.58,q)); fuv=part.xy; kind=part.z; side=onB; flatness=1.-brick;
  vec4 u=onB>.5?uvB:uvA; vec2 at=onB>.5?Bp.xy:A.xy;
  vuv=vec2(.5)+vec2(at.x+l.x,-(at.y+l.y))/u.xy*u.zw;
}`;
const FS=`#version 300 es
precision highp float;
in vec3 vc; in vec2 vuv; in vec2 fuv; flat in float kind; flat in float side; in float flatness; in float haze; in vec3 N;
uniform sampler2D tA,tB; out vec4 o;
void main(){
  vec3 n=normalize(N);
  vec3 L=normalize(vec3(-.34,.62,.72)); float k=.50+.62*max(dot(n,L),0.)+.05*n.z;
  vec3 c=vc*k; float r=length(fuv),e=max(abs(fuv.x),abs(fuv.y)),aa=max(fwidth(e),.001);
  if(kind<1.5){ c*=1.-.42*smoothstep(.465-aa,.485,e); }                                  // dark seams, like the rocket's outlines
  if(kind>.5&&kind<1.5){ float sh=length(fuv-vec2(.05,-.07)); c*=1.-.32*(1.-smoothstep(.29,.4,sh)); }
  if(kind>2.5){ c=mix(c,vec3(1),.07); c*=1.-.3*smoothstep(.255,.295,r); }
  if(kind>.5&&kind<1.5){ vec3 ph=side>.5?texture(tB,vuv).rgb:texture(tA,vuv).rgb; c=mix(c,ph,smoothstep(0.,1.,flatness)); }
  o=vec4(mix(c,vec3(.043,.051,.063),haze),1);           // far bricks fade into the dark
}`;


const gl=canvas.getContext('webgl2',{antialias:true,alpha:true});
let U={},N=0,verts=0,view=[],box,cx=0,cy=0,cw=0,ch=0,made='',ready=false,pair='';
function shape(){ // one brick: a box and its stud
  const out=[],D=.62,q=(a,b,c,d,n,k)=>{const uv=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],p=[a,b,c,d];for(const i of[0,1,2,0,2,3])out.push(...p[i],...n,...uv[i],k)},h=.5;
  q([-h,-h,0],[h,-h,0],[h,h,0],[-h,h,0],[0,0,1],1);q([h,-h,-D],[-h,-h,-D],[-h,h,-D],[h,h,-D],[0,0,-1],0);
  q([-h,-h,-D],[h,-h,-D],[h,-h,0],[-h,-h,0],[0,-1,0],0);q([h,h,-D],[-h,h,-D],[-h,h,0],[h,h,0],[0,1,0],0);
  q([h,-h,-D],[h,h,-D],[h,h,0],[h,-h,0],[1,0,0],0);q([-h,h,-D],[-h,-h,-D],[-h,-h,0],[-h,h,0],[-1,0,0],0);
  const S=12,r=.3,H=.24;for(let i=0;i<S;i++){const a=i/S*6.283185,b=(i+1)/S*6.283185,A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)];
    const push=(P,z,n,k)=>out.push(P[0]*r,P[1]*r,z,...n,P[0]*r,P[1]*r,k);
    for(const[P,z]of[[A,0],[B,0],[B,H],[A,0],[B,H],[A,H]])push(P,z,[P[0],P[1],0],2);
    push([0,0],H,[0,0,1],3);push(A,H,[0,0,1],3);push(B,H,[0,0,1],3)}
  return new Float32Array(out)}

function setup(){
  const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const g=gl.createProgram();gl.attachShader(g,sh(gl.VERTEX_SHADER,VS));gl.attachShader(g,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(g);if(!gl.getProgramParameter(g,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(g));gl.useProgram(g);
  for(let i=0;i<gl.getProgramParameter(g,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(g,i);U[u.name]=gl.getUniformLocation(g,u.name)}
  const all=shape(),seen=new Map,uniq=[],order=[];for(let i=0;i<all.length;i+=9){const v=all.slice(i,i+9),key=v.join();if(!seen.has(key)){seen.set(key,seen.size);uniq.push(...v)}order.push(seen.get(key))}
  verts=order.length;gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uniq),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(order),gl.STATIC_DRAW);
  [[0,0],[1,12],[2,24]].forEach(([i,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,o)});
  for(let i=3;i<8;i++){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1)}
  MODELS.forEach(m=>m.tex=texture(m.img));
  gl.uniform1i(U.tA,0);gl.uniform1i(U.tB,1);gl.enable(gl.DEPTH_TEST)}
function texture(img){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);pair='';gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}

/* ── 3. Turning photos into bricks ── */
const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
/* One average colour per brick, for a grid laid over the photo. */
function mosaic(m,cols,rows){
  const iw=m.img.width,ih=m.img.height,g=cols/rows,w0=Math.min(iw,ih*g),h0=w0/g;
  let w=cols*16,h=rows*16,c=make(w,h);c.getContext('2d').drawImage(m.img,(iw-w0)/2,(ih-h0)/2,w0,h0,0,0,w,h);
  while(w>cols){const k=make(w/2,h/2);k.getContext('2d').drawImage(c,0,0,w/2,h/2);c=k;w/=2;h/=2}
  const d=c.getContext('2d').getImageData(0,0,cols,rows).data,list=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=(y*cols+x)*4,r=[d[i],d[i+1],d[i+2]],l=.3*r[0]+.59*r[1]+.11*r[2];
    list.push({x:x-(cols-1)/2,y:(rows-1)/2-y,c:r.map(v=>clamp((l+(v-l)*1.2-128)*1.12+134,10,250)/255)})}
  return{cols,rows,crop:[w0/iw,h0/ih],list,photo:1}}
/* All nine photos laid out as one picture, so the same bricks can build it and sharpen it like any other. */
const wallTex={};
function everything({cols,rows,at},kind){
  const q=kind==='phone'?44:28,c=make(cols*q,rows*q),x=c.getContext('2d');x.fillStyle='#0B0D10';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';
  for(const[k,X,Y,w,h]of at){const m=MODELS[k],iw=m.img.width,ih=m.img.height,g=w/h,sw=Math.min(iw,ih*g),sh=sw/g;x.drawImage(m.img,clamp(iw*(m.focus||.5)-sw/2,0,iw-sw),(ih-sh)/2,sw,sh,X*q,Y*q,w*q,h*q)}
  if(!wallTex[kind])wallTex[kind]=texture(c);
  const v=mosaic({img:c},cols,rows);v.list=v.list.filter(b=>{const X=b.x+(cols-1)/2,Y=(rows-1)/2-b.y;return at.some(([,x,y,w,h])=>X>=x&&X<x+w&&Y>=y&&Y<y+h)});v.at=at;v.tex=wallTex[kind];return v}
/* Pair bricks so left stays left and top stays top: the wall reshapes instead of scrambling. */
function strips(list,k=36){const s=[...list].sort((a,b)=>a.x-b.x||a.y-b.y),n=Math.ceil(s.length/k),out=[];for(let i=0;i<s.length;i+=n)out.push(...s.slice(i,i+n).sort((a,b)=>b.y-a.y||a.x-b.x));return out}

let own;
function build(kind){
  made=kind;pair='';const wall=WALL[kind];N=wall.at.reduce((n,a)=>n+a[3]*a[4],0);for(const v of view)gl.deleteBuffer(v.buf);if(own)gl.deleteBuffer(own);
  view=[...MODELS.map(m=>{const a=m.img.width/m.img.height,c=Math.round(Math.sqrt(N*a));return mosaic(m,c,Math.floor(N/c))}),everything(wall,kind)];
  for(const v of view){const s=strips(v.list),f=new Float32Array(N*6);for(let i=0;i<N;i++){const b=s[i]||s[s.length-1];f.set([b.x,b.y,s[i]?1:0,...b.c],i*6)}
    v.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v.buf);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);v.list=null}
  const per=Math.ceil(N/36),f=new Float32Array(N*4);for(let i=0;i<N;i++){const h=k=>{const n=Math.sin(i*k+3)*43758.5453;return n-Math.floor(n)},r=h(127.1),strip=Math.floor(i/per),len=Math.min(per,N-strip*per);
    f.set([clamp(i/N*.8+r*.2),r,(strip+.5+(h(269.5)-.5)*1.3)/Math.ceil(N/per)-.5,.5-(i%per+.5+(h(419.2)-.5)*3)/len],i*4)}
  own=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,own);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);gl.vertexAttribPointer(7,4,gl.FLOAT,false,16,0)}
function layout(){
  const dpr=Math.min(2,devicePixelRatio||1);cw=canvas.clientWidth;ch=canvas.clientHeight;const V=Math.min(ch,innerHeight),phone=stacked.matches,pad=phone?20:clamp(cw*.06,28,120),w=Math.min(cw-2*pad,1240);
  canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);gl.viewport(0,0,canvas.width,canvas.height);
  const gap=phone?42:22;box={x:(cw-w)/2,y:NAV+gap,w,h:V-NAV-gap-58};cx=0;cy=ch/2-(box.y+box.h/2);
  const kind=phone?'phone':'wide';if(kind!==made)build(kind);
  for(const v of view)v.s=Math.min(box.w/v.cols,box.h/v.rows);
  const v=view[LAST],x0=cw/2-v.cols*v.s/2,y0=box.y+box.h/2-v.rows*v.s/2;
  for(const[k,x,y,w,h]of v.at)picks.children[k].style.cssText='left:'+(x0+x*v.s)+'px;top:'+(y0+y*v.s)+'px;width:'+w*v.s+'px;height:'+h*v.s+'px';
  dirty=true}

/* ── 4. Drawing ── */
/* Move in as the wall tips back, but never so close that a corner leaves the frame. */
function fit(a,b,m,tilt){if(tilt<.0001)return 1;const w=a.cols*a.s*(1-m)+b.cols*b.s*m,h=a.rows*a.s*(1-m)+b.rows*b.s*m,z=Math.PI/4*tilt,x=.9553*tilt;
  return Math.min(1+.3*tilt,box.w*(1+.04*tilt)/(w*Math.cos(z)+h*Math.sin(z)),box.h*(1-.16*Math.sin(Math.PI*Math.min(1,tilt*1.3)))/((w*Math.sin(z)+h*Math.cos(z))*Math.cos(x)))}
function use(i,j){if(pair===i+'>'+j)return;pair=i+'>'+j;
  [[i,3,5],[j,4,6]].forEach(([k,place,col])=>{gl.bindBuffer(gl.ARRAY_BUFFER,view[k].buf);gl.vertexAttribPointer(place,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12)});
  [i,j].forEach((k,n)=>{gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,k===LAST?view[LAST].tex:MODELS[k].tex)})}
function draw(intro,i,j,p,h){
  const I=INTRO,t1=I.drop-I.overlap,t2=t1+I.rise-I.overlap,drop=seg(intro,0,I.drop),stand=ease(seg(intro,t1,t1+I.rise)),sharp=seg(intro,t2,t2+I.sharpen);
  const tilt=Math.max(1-stand,ease(seg(p,.04,.4))*(1-ease(seg(p,.6,.96)))),m=ease(seg(p,.3,.7)),a=view[i],b=view[j];
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(intro<=0)return;use(i,j);
  gl.uniform4f(U.uvA,a.cols,a.rows,...a.crop);gl.uniform4f(U.uvB,b.cols,b.rows,...b.crop);gl.uniform2f(U.size,a.s,b.s);gl.uniform2f(U.screen,cw,ch);gl.uniform2f(U.centre,cx,cy);
  const odd=Math.min(i,j)%2;
  for(const[k,v]of Object.entries({D:ch*2.1,p,drop,sharpen:sharp,tilt,zoom:fit(a,b,m,tilt),hover:h.on*(1-tilt),ringT:h.ring,big:Math.sqrt(.95*cw*ch/N),photoA:a.photo,photoB:b.photo,flip:odd,yaw:odd?-1:1}))gl.uniform1f(U[k],v);
  gl.uniform2f(U.mouse,h.x,h.y);gl.uniform2f(U.ring,h.rx,h.ry);gl.drawElementsInstanced(gl.TRIANGLES,verts,gl.UNSIGNED_SHORT,0,N)}
const introEnd=INTRO.drop+INTRO.rise+INTRO.sharpen-2*INTRO.overlap;

/* One quiet line under the photo. It steps aside while the bricks are moving. */
let hint=-1;
function label(intro,i,j,p){
  const k=p<.5?i:j,v=view[k],on=(k===i?1-seg(p,.03,.16):seg(p,.86,.98))*seg(intro,introEnd-500,introEnd),all=k===LAST;
  const name=all?(hint<0?'Pick one to see it again':MODELS[hint].name):MODELS[k].name,num=all?'':(k+1)+' / '+LAST;
  if(capName.textContent!==name)capName.textContent=name;if(capCount.textContent!==num)capCount.textContent=num;
  caption.style.opacity=on.toFixed(3);caption.style.transform='translateY('+(box.y+box.h/2+v.rows*v.s/2+16).toFixed(1)+'px)';
  const live=all&&on>.6;if(picks.classList.contains('on')!==live){picks.classList.toggle('on',live);for(const b of picks.children)b.tabIndex=live?0:-1;if(!live)hint=-1}
  replay.classList.toggle('on',intro>=introEnd&&k===0&&on>.6)}

// faint stars behind the bricks, seen only while they are apart
const sky=$('.lego-sky');for(let i=0;i<110;i++){const q=k=>{const n=Math.sin(i*k+1.7)*43758.5453;return n-Math.floor(n)};sky.insertAdjacentHTML('beforeend','<circle cx="'+(q(12.99)*100).toFixed(2)+'%" cy="'+(q(78.23)*100).toFixed(2)+'%" r="'+(.5+q(37.7)*.9).toFixed(2)+'" opacity="'+(.25+q(91.3)*.6).toFixed(2)+'"/>')}
const h={on:0,want:0,x:0,y:0,tx:0,ty:0,ring:0,rx:0,ry:0};
const place=e=>{const r=canvas.getBoundingClientRect();return[e.clientX-r.left-cw/2-cx,ch/2-(e.clientY-r.top)-cy]};
stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;[h.tx,h.ty]=place(e);if(!h.want&&h.on<.05){h.x=h.tx;h.y=h.ty}h.want=1});
stage.addEventListener('pointerleave',()=>h.want=0);
stage.addEventListener('click',e=>{if(e.target.closest('button')||!running)return;[h.rx,h.ry]=place(e);h.ring=.001});

/* ── 5. Scrolling ── */
/* Scroll position to step: 2.0 rests on the third model, 2.5 is halfway to the fourth. */
const stepAt=s=>{const k=clamp(Math.floor(s/STEP),0,LAST);return k>=LAST?LAST:k+seg(s-k*STEP,SCROLL.hold,STEP)};
const top0=()=>section.getBoundingClientRect().top+scrollY;
let jump=null;
function goTo(i){jump={from:LAST,to:i,t:0};hint=-1;scrollTo({top:top0()+(i*STEP+SCROLL.hold*.5)*ch,behavior:'instant'})} // the bricks go straight there

/* Soft brick clicks, counted out by how far the bricks have moved: they follow the scroll and stop with it.
   Few while a photo comes apart, more as the next one comes together, then a last one as it closes. */
const TICKS={rain:15,apart:12,together:34}; // rain: a second; the others: per change of photo
let owed=0,was=null;
function ticks(dt,raining,p,key){
  const pan=()=>Math.random()*1.4-.7;
  if(raining){owed+=dt/1000*TICKS.rain*seg(intro,150,500)*(1-seg(intro,INTRO.drop+INTRO.rise-500,INTRO.drop+INTRO.rise));if(owed>=1){owed=0;CLICKS.tick(.55,pan())}was=null;return}
  if(!was||was.key!==key){was={key,p};return}
  const d=p-was.p,from=was.p;was.p=p;if(!d)return;
  const q=d>0?p:1-p,q0=d>0?from:1-from,joining=q>.55; // 0 to 1 in the direction of travel
  owed=Math.min(1,owed+Math.abs(d)*(joining?TICKS.together*(1-seg(q,.93,.97)):TICKS.apart*seg(q,.03,.12)*(1-seg(q,.36,.46))));
  if(owed>=1){owed=0;CLICKS.tick(joining?.4+.4*seg(q,.55,.92):.4,pan())}
  if(q0<.96&&q>=.96)CLICKS.settle()}

let raf=0,seen=false,dead=false,dirty=true,running=false,intro=0,shown=0,last=0,ringing=false,capKey='';
function frame(now){
  raf=requestAnimationFrame(frame);const dt=Math.min(50,now-last);last=now;
  const s=-section.getBoundingClientRect().top/ch,target=stepAt(s),inIntro=running&&intro<introEnd;
  if(inIntro)intro=Math.min(introEnd,intro+dt*(s>.08?2.5:1));                            // hurry if they are already scrolling
  const was=shown;if(jump){jump.t+=dt/1700;shown=target;if(jump.t>=1){jump=null;dirty=true}}
  else if(running&&!inIntro){shown+=(target-shown)*(1-Math.exp(-dt/80));if(Math.abs(target-shown)<.0006)shown=target}
  const k=1-Math.exp(-dt/90),on=h.on;h.on+=((inIntro||jump?0:h.want)-h.on)*k;if(h.on<.002)h.on=0;const mx=h.x,my=h.y;h.x+=(h.tx-h.x)*k;h.y+=(h.ty-h.y)*k;
  if(h.ring)h.ring=h.ring+dt/1100>=1?0:h.ring+dt/1100;
  const moving=Math.abs(h.on-on)>.0005||h.on&&Math.hypot(h.x-mx,h.y-my)>.05||h.ring||ringing;ringing=!!h.ring;
  if(!(dirty||inIntro||jump||shown!==was||moving||capKey!==hint+''))return;dirty=false;capKey=hint+'';
  const i=jump?jump.from:Math.min(LAST-1,Math.floor(shown)),j=jump?jump.to:i+1,p=jump?ease(jump.t):shown-i;
  ticks(dt,inIntro,p,jump?'jump'+jump.to:i);draw(intro,i,j,p,h);label(intro,i,j,p);
  sky.style.opacity=(seg(p,.12,.36)*(1-seg(p,.62,.88))).toFixed(3);sky.style.transform='translateY('+((.5-p)*5).toFixed(2)+'%)'}

/* ── 6. Start, pause, clean-up ── */
let waiting=false,plain=false;
const wake=()=>{const on=ready&&seen&&!plain&&!dead;if(on&&!raf){last=performance.now();dirty=true;raf=requestAnimationFrame(frame)}else if(!on&&raf){cancelAnimationFrame(raf);raf=0}};
const begin=()=>{waiting=true;root.classList.add('lego-away');if(ready){running=true;intro=1;dirty=true}};
const reset=()=>{root.classList.remove('lego-away');waiting=running=false;intro=shown=0;jump=null;dirty=true;replay.classList.remove('on')};
const setPlain=v=>{plain=v;root.classList.toggle('lego-plain',v);wake()}; // no movement: the photos as a simple list
const watch=new IntersectionObserver(([e])=>{seen=e.isIntersecting;wake()});watch.observe(root); // nothing is drawn while the section is off screen
let size=[0,0];
const onResize=()=>{if(!ready||plain)return;const n=[canvas.clientWidth,innerHeight];if(n[0]!==size[0]||Math.abs(n[1]-size[1])>130){size=n;layout()}}; // ignores phone toolbars sliding away
addEventListener('resize',onResize);
// phones may drop the graphics context while the tab is in the background
const onLost=e=>{e.preventDefault();ready=false;wake()};
const onRestored=()=>{if(dead)return;made='';view=[];own=null;for(const k in wallTex)delete wallTex[k];setup();layout();ready=true;wake()};
canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);

function drawingUrl({viewBox,svg},back){const W=1400,H=800,css='path{stroke:#0B0D10;stroke-width:.045;stroke-linejoin:round}';
  return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><style>'+css+'</style><rect width="100%" height="100%" fill="'+back+'"/><svg x="110" y="60" width="'+(W-220)+'" height="'+(H-120)+'" viewBox="'+viewBox.join(' ')+'">'+svg+'</svg></svg>')}
async function load(drawings){
  const list=$('.lego-list');
  for(const m of MODELS){m.src=m.photo?photos+m.photo+'.jpg':drawingUrl(drawings[m.drawing],m.back);
    const f=document.createElement('figure'),i=new Image,c=document.createElement('figcaption');i.loading='lazy';i.alt=m.alt;i.src=m.src;c.textContent=m.name;f.append(i,c);list.append(f)}
  try{
    if(!gl)throw Error('WebGL2 is not available');
    await Promise.all(MODELS.map(async m=>{const i=new Image;i.src=m.src;await i.decode();m.img=make(i.naturalWidth,i.naturalHeight);m.img.getContext('2d').drawImage(i,0,0)}));
    if(dead)return;setup();layout();size=[cw,innerHeight];ready=true;if(waiting)begin();wake();
  }catch(e){if(!dead){console.warn('LEGO photos: showing the simple list instead.',e);failed=true;setPlain(true)}}}
let failed=false;

return{
  load,begin,reset,
  setStill(v){if(v)root.classList.remove('lego-away');setPlain(v||failed);if(!plain&&ready){size=[canvas.clientWidth,innerHeight];layout()}},
  destroy(){dead=true;wake();watch.disconnect();removeEventListener('resize',onResize);canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);gl?.getExtension('WEBGL_lose_context')?.loseContext()}
};
}
