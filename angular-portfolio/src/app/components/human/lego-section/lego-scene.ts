// @ts-nocheck
// Ported from the design prototype, which is plain JavaScript. Changes: the exported signature
// is typed, NAV keeps the drawing clear of the fixed site header, and scrolling is locked while it plays.
// Timing: T (build) and L (launch). Rocket: ROCKET. Colours: COL. Models and photos: MODELS.

export interface LegoScene {
  play(): void;
  /** Freeze the scene at a moment, in milliseconds. */
  seek(ms: number): void;
  destroy(): void;
}

/* Draws and runs the section. Returns { play, seek, destroy }. No dependencies. */
export function initLego(root: HTMLElement,{photos:PHOTOS='lego/'}: { photos?: string }={}): LegoScene {
const NAV=65; // height of the fixed site header; matches --nav in the CSS
const $=id=>root.querySelector('#lego-'+id), clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), seg=(v,a,b)=>clamp((v-a)/(b-a)), ease=t=>t*t*(3-2*t), out=t=>1-(1-t)**4;

/* ── 1. Brick renderer ──────────────────────────────────────────
   Units are studs. x runs down-right, y runs down-left, z is up.
   B = full brick height, P = plate height. */
const B=1.2,P=.4,C30=Math.cos(Math.PI/6);
const COL={ // top, left, right
  darkgrey:['#858C96','#666D77','#4B515A'], grey:['#BCC2C7','#A2A9AF','#878F96'], orange:['#D9753C','#BF5B26','#994417'],
  white:['#FFFFFF','#EBEEF0','#CBD1D6'], black:['#5C636E','#424851','#2E333B'], teal:['#2CD5C4','#12B3A3','#0B8D81'],
  silver:['#D3D8DC','#B3BAC0','#929AA1'], blue:['#6CCBF5','#3AA9DB','#2485B3'], brown:['#9A6A45','#7D5232','#613D24'],
  purple:['#8D6BB8','#6F4E9A','#553A79'], gold:['#EBC25A','#CFA338','#A98023'], red:['#E04A3C','#BF2F24','#94211A'], yellow:['#FFDD4A','#EDC21F','#C79E0C']};
const pr=(x,y,z)=>[(x-y)*C30,(x+y)/2-z];
const path=pts=>'M'+pts.map(p=>p[0].toFixed(3)+' '+p[1].toFixed(3)).join('L')+'Z';
const brick=(x,y,z,w,d,h,c,step=0,o={})=>({x,y,z,w,d,h,c,step,t:0,...o}); // t = taper: how far the top is inset

function corners(b){const t=b.t,q=(i,z)=>[[b.x+i,b.y+i],[b.x+b.w-i,b.y+i],[b.x+b.w-i,b.y+b.d-i],[b.x+i,b.y+b.d-i]].map(p=>pr(p[0],p[1],z));return{lo:q(0,b.z),hi:q(t,b.z+b.h)}}
function hull(p){p=[...p].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const X=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const half=q=>{const r=[];for(const v of q){while(r.length>1&&X(r.at(-2),r.at(-1),v)<=0)r.pop();r.push(v)}r.pop();return r};return half(p).concat(half(p.reverse()))}
function studs(b){const out=[];if(b.t)return out;for(let i=0;i<Math.round(b.w);i++)for(let j=0;j<Math.round(b.d);j++)out.push([b.x+i+.5,b.y+j+.5]);return out}
function studPath(x,y,z,r=.3,h=.18){const[a,b]=pr(x,y,z),R=r*1.2247,S=R/Math.sqrt(3);const f=n=>n.toFixed(3);
  return{side:`M${f(a-R)} ${f(b-h)}V${f(b)}A${f(R)} ${f(S)} 0 0 0 ${f(a+R)} ${f(b)}V${f(b-h)}Z`,top:`M${f(a-R)} ${f(b-h)}A${f(R)} ${f(S)} 0 1 1 ${f(a+R)} ${f(b-h)}A${f(R)} ${f(S)} 0 1 1 ${f(a-R)} ${f(b-h)}Z`}}
function drawBrick(b,attr=''){const{lo,hi}=corners(b),[T,L,R]=COL[b.c];
  let s=`<path fill="${L}" d="${path([hi[3],hi[2],lo[2],lo[3]])}"/><path fill="${R}" d="${path([hi[2],hi[1],lo[1],lo[2]])}"/><path fill="${T}" d="${path(hi)}"/>`;
  for(const[x,y]of studs(b)){const p=studPath(x,y,b.z+b.h);s+=`<path fill="${L}" d="${p.side}"/><path fill="${T}" d="${p.top}"/>`}
  return`<g class="b ${b.c==='black'?'bk':''}" ${attr}>${s}</g>`}

/* Painter's order. Two boxes only matter to each other if they share a line of
   sight; along (1,1,1) that is when x-y, x-z and y-z ranges all overlap. */
const E=1e-6;
const over=(a,b)=>{const S=.2,r=(p,q)=>[[p.x-p.y-p.d,p.x+p.w-p.y],[p.x-p.z-p.h-S,p.x+p.w-p.z],[p.y-p.z-p.h-S,p.y+p.d-p.z]][q];
  return[0,1,2].every(q=>{const m=r(a,q),n=r(b,q);return m[0]<n[1]-E&&n[0]<m[1]-E})};
const under=(a,b)=>over(a,b)&&(a.z+a.h<=b.z+E?true:b.z+b.h<=a.z+E?false:a.x+a.w<=b.x+E||a.y+a.d<=b.y+E);
function backToFront(list){const left=[...list],out=[];while(left.length){let i=left.findIndex(b=>!left.some(a=>a!==b&&under(a,b)));if(i<0){console.warn('layer cycle');i=0}out.push(left.splice(i,1)[0])}return out}
function bounds(list){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const k of list){const q=corners(k);for(const p of[...q.lo,...q.hi]){a=Math.min(a,p[0]);c=Math.max(c,p[0]);b=Math.min(b,p[1]-(k.t?0:.2));d=Math.max(d,p[1])}}return[a-.12,b-.12,c-a+.24,d-b+.24]}
function svgAttrs(list){const v=bounds(list);return`viewBox="${v.map(n=>n.toFixed(2)).join(' ')}" style="--w:${v[2].toFixed(2)};--h:${v[3].toFixed(2)}"`}

/* ── 2. The rocket: data only ─────────────────────────────────── */
const ROCKET=[];
const add=(g,...a)=>ROCKET.push(Object.assign(brick(...a),{g}));
for(let i=0;i<5;i++)add('base',i*2,0,0,2,10,P,'darkgrey',1);
add('base',3,3,P,2,4,P,'grey',1);add('base',5,3,P,2,4,P,'grey',1);add('base',7,1,P,2,2,P,'grey',1);add('base',1,7,P,2,2,P,'grey',1);
for(const[x,y]of[[3,3],[6,3],[3,6],[6,6]])add('core',x,y,.8,1,1,B,'darkgrey',2);
for(let i=0;i<10;i++){const z=2+i*B;if(i%2){add('core',3,3,z,2,4,B,'orange',2);add('core',5,3,z,2,4,B,'orange',2)}else{add('core',3,3,z,4,2,B,'orange',2);add('core',3,5,z,4,2,B,'orange',2)}}
{const at={left:[1,7],right:[7,1]};let z=.8;const pair=(h,c,o={})=>{for(const s of['left','right'])add(s,...at[s],z,2,2,h,c,3,o);z+=h};
 pair(B,'black');for(let i=0;i<4;i++)pair(B,'white');pair(P,'black');pair(B,'white');pair(B,'white',{t:.6})}
ROCKET.at(-1).lost=true; // the piece on the floor
{let z=2+10*B;const up=(x,w,d,h,c,o)=>{add('top',x,x,z,w,d,h,c,4,o);z+=h};
 add('top',3,3,z,2,4,P,'white',4);add('top',5,3,z,2,4,P,'white',4);z+=P;
 up(3,4,4,B,'white',{t:1});up(4,2,2,B,'white');up(4,2,2,P,'grey');up(4,2,2,B,'white');up(4,2,2,B,'white',{t:.5});up(4.5,1,1,B,'white');up(4.5,1,1,B,'white',{t:.32})}
const TOP=Math.max(...ROCKET.map(b=>b.z+b.h)), H_UP=TOP-5, HALFW=10*C30, H_ALL=H_UP+10; // extents around the base

for(const g of['base','core','left','right','top']){const list=ROCKET.filter(b=>b.g===g);
  $(g==='base'?'base':'rocket').insertAdjacentHTML('beforeend',`<g id="lego-g-${g}">${backToFront(list).map(b=>drawBrick(b,`data-i="${ROCKET.indexOf(b)}"`)).join('')}</g>`)}
ROCKET.forEach((b,i)=>{b.el=root.querySelector(`[data-i="${i}"]`);});

const PUFFS=[ // direction on the ground, distance, size, delay, height reached (back ones first)
  [-1,-.4,7,2,0,1.5],[-.4,-1,7.4,2,.03,.8],[-1,-1,4.6,1,.08,2.6],
  [1,-.75,8.6,2,.03,.9],[-.75,1,8.2,2,.01,1.3],[1,-.55,8.6,1,.09,3.6],[-.6,1,9.4,1,.11,3.1],
  [1,.25,7.6,2,.02,.6],[.2,1,8,2,.05,.4],[1,.9,5.6,1,.1,1.6]
 ].map(([dx,dy,r,s,del,up],i)=>{const host=i<3?'back':'front',h=s>1?B:.8;$(host).insertAdjacentHTML('beforeend',drawBrick(brick(-s/2,-s/2,0,s,s,h,i%3?'white':'grey')));return{dx,dy,r,del,up,el:$(host).lastElementChild}});


/* ── 3. The models. To add a photo, give a set `alt` and a matching
      image; without one it is shown as a brick drawing. ───────── */
const S=(...a)=>brick(...a);
const wheels=(...xs)=>xs.flatMap(x=>[S(x,0,0,2,1,1.4,'black'),S(x,3,0,2,1,1.4,'black'),S(x,1,.3,2,2,1.1,'darkgrey')]);
const TIMECAR=[...wheels(1,7),S(0,0,.4,1,4,1,'darkgrey'),S(3,0,.3,4,4,1.1,'silver'),S(9,0,.3,2,4,.8,'silver'),S(11,0,.3,.5,4,.5,'black',0,{t:.02}),
  S(0,0,1.4,3,4,P,'silver'),S(3,0,1.4,4,4,P,'silver'),S(7,0,1.4,2,4,P,'silver'),
  S(3,0,1.8,4,4,1.3,'black',0,{t:.75}),S(4,1,3.1,2,2,.3,'silver'),
  S(0,0,1.8,1,4,.9,'darkgrey'),S(1,0,1.8,1,1,.9,'black'),S(1,3,1.8,1,1,.9,'black'),S(1,1,1.8,1,2,.5,'grey')];
const RACER=[...wheels(1,8),S(0,0,.3,1,4,.9,'black'),S(3,0,.2,5,4,.8,'red'),S(10,0,.2,2,4,.5,'red'),S(12,0,.1,1,4,.3,'black'),
  S(1,0,1.4,2,1,.5,'red'),S(1,3,1.4,2,1,.5,'red'),S(8,0,1.4,2,1,.5,'red'),S(8,3,1.4,2,1,.5,'red'),
  S(8,1,1.4,2,2,.2,'yellow'),S(3,1,1,5,2,.6,'red'),S(4,1,1.6,3,2,1.2,'black',0,{t:.5}),S(1,1,1.4,2,2,.9,'red'),S(3,1,1.6,1,2,.9,'red'),
  S(0,1,1.2,1,1,1.8,'black'),S(0,2,1.2,1,1,1.8,'black'),S(0,0,3,1,4,P,'red')];

const MODELS=[ // name, column, share of the column's height, shape on phones
 {id:'artemis',name:'The Artemis Launch System',in:'.c2',alt:'Tall brick-built Artemis rocket with an orange core stage and white boosters on a black launch stand.'},
 {id:'shuttle',name:'Shuttle Discovery',in:'.c1',f:28.2,r:'16/9',alt:'White and black space shuttle model on a stand, beside a small model of a space telescope.'},
 {id:'lunar',name:'Lunar Rover',in:'.c1',f:31.4,r:'1.55',alt:'Lunar rover model seen head-on, with white wheels, two antennas and round blue lamps.'},
 {id:'batmobile',name:'Batmobile',in:'.c1',f:30.2,r:'1.66',alt:'Low grey Batmobile model with large black tyres, seen from the front corner.'},
 {id:'f1',name:'F1 Mercedes AMG Petronas',in:'.c3',f:32.4,r:'1.5',alt:'Black and teal Formula 1 car model with a driver in a teal helmet.'},
 {id:'office',name:'The Office of Dumbledore',in:'.c3',f:28.4,r:'1.78',alt:'Small brown desk and chair with a pointed hat, books, a red bird and a wizard minifigure.'},
 {id:'batman',name:'Batman',in:'.c3',f:29,r:'1.65',alt:'Batman minifigure in a grey archway beside a minifigure in a pinstripe suit.'},
 {id:'timecar',name:'Back to the Future car',in:'#lego-two',draw:TIMECAR},
 {id:'racer',name:'Ferrari 499P',in:'#lego-two',draw:RACER}];
for(const m of MODELS)root.querySelector(m.in).insertAdjacentHTML('beforeend',`<figure id="lego-f-${m.id}" style="--f:${m.f||1};--r:${m.r||1}">${m.draw?`<div class="plate"><svg ${svgAttrs(m.draw)} aria-hidden="true">${backToFront(m.draw).map(b=>drawBrick(b)).join('')}</svg></div>`:`<img src="${PHOTOS}${m.id}.jpg" alt="${m.alt}" decoding="async">`}<figcaption>${m.name}</figcaption></figure>`);

/* ── 4. Timeline, in milliseconds ─────────────────────────────── */
const T={wire:[450,1250],build:[1000,3850],fly:720,found:4850,words:5450,lift:6750,end:9900};
const L={go:380,apart:1080,away:1620,join:1830,photos:1900}; // launch beats, counted from T.lift
const parts=ROCKET.filter(b=>b.g!=='base'),lost=ROCKET.find(b=>b.lost),flyers=parts.filter(b=>!b.lost);
flyers.forEach((b,i)=>{const x=i/(flyers.length-1);b.go=T.build[0]+(T.build[1]-T.build[0])*(.45*x+.55*ease(x))}); // unhurried start, quicker middle, careful finish
lost.go=T.found;
for(const b of parts){$('loose').insertAdjacentHTML('beforeend',drawBrick({...b,x:0,y:0,z:0}));b.lo=$('loose').lastElementChild}

// blueprint: the outline the bricks fill in
const wire=b=>{const{lo,hi}=corners(b);return`<path d="${path(hull([...lo,...hi]))}M${[[hi[3],hi[2]],[hi[2],hi[1]],[hi[2],lo[2]]].map(l=>l.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L')).join('M')}"/>`};
{const y=2+10*B+P,z=.8+7*B+P-B;$('wire').firstElementChild.innerHTML=[S(3,3,2,4,4,10*B+P,'orange'),...[[1,7],[7,1]].flatMap(([a,b])=>[S(a,b,.8,2,2,z-.8,'white'),S(a,b,z,2,2,B,'white',0,{t:.6})]),
  S(3,3,y,4,4,B,'white',0,{t:1}),S(4,4,y+B,2,2,2*B+P,'white'),S(4,4,y+3*B+P,2,2,B,'white',0,{t:.5}),S(4.5,4.5,y+4*B+P,1,1,B,'white'),S(4.5,4.5,y+5*B+P,1,1,B,'white',0,{t:.32})].map(wire).join('')}
// flames: three stepped bricks under each engine, drawn from the nozzle down
Object.assign(COL,{fire1:['#FFF1B8','#FFE08A','#FFD15C'],fire2:['#FFC15A','#FFA63D','#F98A1E'],fire3:['#FB8A3C','#F97316','#D9580B']});
const FIRE=[[5,5,1.45,'core'],[2,8,1,'side'],[8,2,1,'side']].map(([x,y,k,who])=>{const z=[[.8,1.5,1.9,'fire3'],[1.25,1.2,.8,'fire2'],[1.7,.9,0,'fire1']];
  $('fire').insertAdjacentHTML('beforeend',`<g>${z.map(([w,h,d,c])=>drawBrick(brick(-w*k/2,-w*k/2,-(d+h)*k,w*k,w*k,h*k,c,0,{t:.001}))).join('')}</g>`);const[a,b]=pr(x,y,.85);return{el:$('fire').lastElementChild,a,b,who}});
const STARS=Array.from({length:58},(_,i)=>{const f=n=>{const v=Math.sin(i*n+4.1)*43758.5453;return v-Math.floor(v)};$('stars').insertAdjacentHTML('beforeend','<line/>');const d=.35+f(7.31)*.65;return{x:f(12.99),y:f(78.23),d,el:$('stars').lastElementChild}});

const stacked=matchMedia('(max-width:820px) and (orientation:portrait)'); // same query as the stacked heading in the CSS
const model=$('model'),title=$('title'),[wL,wR]=title.children,sides=[$('g-left'),$('g-right')],ctl=$('ctl'),wall=$('wall');
const figs=[['f-artemis',0],['f-shuttle',110],['f-f1',170],['f-lunar',240],['f-office',300],['f-batmobile',360],['f-batman',400]].map(([id,d])=>({el:$(id),d}));
let still=false,small=false,W=0,H=0,V=0,geo={},t=0,rate=0,raf=0,last=0;

/* Lay the loose pieces on the floor around the baseplate, tidy and square to it. */
function scatter(){
  const{u,cx,by}=geo,x0=-cx/u+.8,x1=(W-cx)/u-.8,y0=Math.max(-by/u+(small?2.5:3.5),(NAV+8-by)/u),y1=(V-by)/u-.7,G=small?.8:1.25,put=[{x:-.9,y:-.9,w:11.8,d:11.8}];
  const cand=[];for(let x=-34;x<44;x+=.5)for(let y=-34;y<44;y+=.5){const[a,b]=pr(x,y,0);if(a>x0-1&&a<x1+1&&b>y0-1&&b<y1+1)cand.push([x,y])}
  const kind=b=>[b.w,b.d,b.h,b.t,b.c].join(),order=[lost,...parts.filter(b=>!b.lost).sort((p,q)=>(q.g==='core')-(p.g==='core')||q.w*q.d-p.w*p.d||kind(p).localeCompare(kind(q))||q.go-p.go)];
  let under_=null;
  for(const b of order){
    // on a phone, equal bricks wait in stacks of two; the one used first is on top
    if(small&&under_&&!b.t&&b.h===B&&kind(under_)===kind(b)){b.fx=under_.fx;b.fy=under_.fy;b.fz=B;under_=null;continue}
    const early=b.g==='core',H2=small&&b.h===B&&!b.t?2*B:b.h;b.fz=0;
    let best=null,score=1e9;
    for(const[x,y]of cand){
      const l=(x-y-b.d)*C30,r=(x+b.w-y)*C30,top=(x+y)/2-H2-.2,bot=(x+y+b.w+b.d)/2;
      if(l<x0||r>x1||top<y0||bot>y1)continue;
      const mx=(l+r)/2,my=(top+bot)/2;
      if(!small&&Math.abs(mx)<10&&my<4)continue;                 // keep clear behind the rocket
      const c=b.lost?(small?(mx-6)**2+(my-12)**2:(mx-12)**2+(my-8)**2):small?(early?(mx/1.2)**2+(my+3)**2:(mx/1.6)**2+(my-13)**2):(mx/1.45)**2+(my-3.5)**2;
      if(c>=score||put.some(p=>x<p.x+p.w+G&&p.x<x+b.w+G&&y<p.y+p.d+G&&p.y<y+b.d+G))continue;
      score=c;best=[x,y]}
    if(!best){best=[12,12];console.warn('no room',b.g)}
    put.push({x:best[0],y:best[1],w:b.w,d:b.d});[b.fx,b.fy]=best;under_=b}
  for(const b of parts){const f=pr(b.fx,b.fy,b.fz),h=pr(b.x,b.y,b.z);b.at=f;b.dx=f[0]-h[0];b.dy=f[1]-h[1]}
  for(const q of backToFront(parts.map(b=>({...b,x:b.fx,y:b.fy,z:b.fz,src:b}))))$('loose').append(q.src.lo);
}
function layout(){
  // H is the full height of the drawing; V is what the visitor can see of it (phone toolbars change this).
  W=root.clientWidth;H=model.clientHeight;V=Math.min(H,innerHeight);small=stacked.matches;root.style.setProperty('--th',title.offsetHeight+'px');
  // The rocket is always centred between the site header and the bottom of the visible screen.
  const A=V-NAV,wh=wL.offsetHeight,words=small?Math.min(2*wh,A*.2):0,centre=u=>NAV+A/2+(H_UP-10)*u/2;
  if(small){const u=Math.min((W-56)/(HALFW*2),(A-2*(words+16))/H_ALL);geo={u,cx:W/2,by:centre(u)}}
  else{const u=Math.min(A*.89/H_ALL,W*.4/(HALFW*2));geo={u,cx:W/2,by:centre(u)}}
  // where the two words stand beside the rocket, measured from where they end up
  const mid=geo.by-3.2*geo.u,gap=7.1*geo.u+(W>1300?30:22),ty=title.offsetTop+wL.offsetTop-title.offsetTop+wL.offsetHeight/2;
  const room=W/2-gap-28,sc=Math.min(1,room/Math.max(wL.offsetWidth,wR.offsetWidth));
  // stacked: the two words sit midway between the header and the nose cone
  const k=words/(2*wh),wy=(NAV+geo.by-H_UP*geo.u)/2,stackY=(e,i)=>wy+(i-.5)*wh*k-(e.offsetTop+wh/2);
  geo.wl=small?[0,stackY(wL,0),k]:[W/2-gap-wL.offsetWidth*(1+sc)/2-abs(wL),mid-ty,sc];
  geo.wr=small?[0,stackY(wR,1),k]:[W/2+gap-wR.offsetWidth*(1-sc)/2-abs(wR),mid-ty,sc];
  scatter();render();
}
const abs=e=>{let x=0;for(;e&&e!==root;e=e.offsetParent)x+=e.offsetLeft;return x};

/* Everything on screen is a function of t, so it can be frozen or replayed. */
const move=(e,x,y,o)=>{const q=`translate(${x.toFixed(3)} ${y.toFixed(3)})`;if(e._q!==q){e._q=q;e.setAttribute('transform',q)}if(e._o!==o){e._o=o;e.style.opacity=o;e.style.display=o?'':'none'}};
const fall=v=>v<.68?-(1-(v/.68)**2):-.05*Math.sin(Math.PI*(v-.68)/.32);
function render(){
  const p=still?T.lift-1:t,{u,cx,by}=geo;
  ROCKET.forEach((b,i)=>{if(b.g==='base'){const v=seg(p,i*28,i*28+330);move(b.el,0,fall(v)*5,clamp(v*4))}});
  for(const b of parts){
    const far=Math.hypot(b.at[0]/1.6,b.at[1]-5),v=seg(p,60+far*20,60+far*20+330),f=seg(p,b.go,b.go+T.fly);
    move(b.lo,b.at[0],b.at[1]+fall(v)*5,f>0?0:clamp(v*4));
    if(!f){move(b.el,0,0,0);b.hot=false;b.el.style.removeProperty('--k');continue}
    // lift, glide to a point just above its place, then press down
    const g=ease(seg(f,0,.8)),press=1-seg(f,.8,1)**2,arc=Math.sin(Math.PI*g)*(b.lost?3.4:1.8+Math.min(3,Math.abs(b.dx)*.14));
    move(b.el,b.dx*(1-g),b.dy*(1-g)-arc-1.5*press*seg(f,0,.5),1);
    const hot=f===1&&p<b.go+T.fly+240&&!still;if(b.hot!==hot){b.hot=hot;hot?b.el.style.setProperty('--k','#7DD3FC'):b.el.style.removeProperty('--k')}
  }
  const q=still?0:p-T.lift,m=`translate(${cx.toFixed(2)} ${by.toFixed(2)}) scale(${u.toFixed(3)})`;
  // launch: ignition, then the camera follows the rocket while the ground drops away
  const power=seg(q,0,L.go),up=Math.max(0,q-L.go),ground=(up/900)**2.1*(H/u)*.95,shake=power*(1-seg(q,L.away,L.away+300))*.07;
  const leave=(Math.max(0,q-L.away)/520)**2.3*(H/u+6)*.8,lift=1.1*ease(seg(q,L.go,L.go+700))-.22*Math.sin(Math.PI*seg(q,0,L.go))+leave;
  const g=m+` translate(0 ${ground.toFixed(3)})`,near=ground<H/u+12;
  for(const n of['base','loose','back','front']){$(n).setAttribute('transform',g);$(n).style.display=near?'':'none'}
  $('rocket').setAttribute('transform',m+` translate(${(Math.sin(p*.11)*shake).toFixed(3)} ${(Math.sin(p*.083)*shake*.6-lift).toFixed(3)})`);
  $('rocket').style.display=q>L.away+760?'none':'';
  // blueprint, revealed from the pad upwards
  $('wire').setAttribute('transform',m);$('wire').style.display=q>0||still||p<T.wire[0]?'none':'';$('wire').style.opacity=.62;
  const sc=ease(seg(p,...T.wire));$('scanr').setAttribute('y',(10-sc*(H_ALL+1)).toFixed(2));
  // boosters let go
  sides.forEach((e,i)=>{const v=Math.max(0,q-L.apart)/760,d=i?1:-1,[x,y]=pr(i?8:2,i?2:8,5);e.setAttribute('transform',v?`translate(${(d*(1.3*Math.min(1,v*2.5)+4.2*v*v)).toFixed(3)} ${(v*v*(H/u)*.95).toFixed(3)}) rotate(${(d*38*v*v+d*7*v).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`:'');e.style.display=v>1.3?'none':''});
  for(const f of FIRE){const on=f.who==='side'?q<L.apart:q<L.away+760,w=power*on;f.el.style.display=w>.02?'':'none';
    const len=(.25+1.1*seg(ground+lift,.2,6)+(f.who==='core'?.5*seg(q,L.away-120,L.away+200):0))*(1+.13*Math.sin(p*.047+f.a)+.09*Math.sin(p*.113+f.b));
    f.el.setAttribute('transform',`translate(${f.a.toFixed(3)} ${f.b.toFixed(3)}) scale(${(w*(1+.05*Math.sin(p*.09+f.a))).toFixed(3)} ${(w*len).toFixed(3)})`)}
  // stars come out as the rocket is finished, and stretch as it gathers speed
  const sky=still?.8:seg(p,T.found-500,T.words+500)*(1-seg(q,L.photos+300,L.photos+1000)),far=(up/900)**2.1*H*.75,speed=up?Math.min(150,(up/900)**1.1*62):0;
  $('stars').style.opacity=sky;$('stars').style.display=sky?'':'none';
  if(sky)for(const k of STARS){const x=k.x*W,y=((k.y*H+far*k.d)%(H+170))-20,l=.1+speed*k.d;k.el.setAttribute('x1',x.toFixed(1));k.el.setAttribute('x2',x.toFixed(1));k.el.setAttribute('y1',(y-l).toFixed(1));k.el.setAttribute('y2',y.toFixed(1));k.el.setAttribute('stroke-width',(1+k.d*1.5).toFixed(2));k.el.setAttribute('opacity',(.25+k.d*.55).toFixed(2))}
  for(const f of PUFFS){const w=seg(q,60+f.del*2200,60+f.del*2200+900),e=1-(1-w)**2.4,n=Math.hypot(f.dx,f.dy),r=f.r*e*(small?.8:1.15),[a,b]=pr(5+f.dx/n*r,5+f.dy/n*r,.8+e*f.up);
    f.el.setAttribute('transform',`translate(${a.toFixed(3)} ${b.toFixed(3)}) scale(${(Math.min(1,w*4)*(1+.5*e)).toFixed(3)})`);f.el.style.display=w?'':'none'}
  model.style.visibility=q>L.photos+1000?'hidden':'visible';
  // the words slide out from behind the rocket, wait, then meet as the heading
  const s1=out(seg(p,T.words,T.words+650)),s2=out(seg(p,T.words+140,T.words+790)),join=still?0:ease(seg(q,L.join,L.join+720));
  const word=(e,[x,y,sc],s,dir)=>{const slide=small?60:geo.u*9;e.style.opacity=small?s:seg(s,.1,.45);e.style.transform=`translate(${((x+dir*slide*(1-s))*(1-join)).toFixed(1)}px,${(y*(1-join)).toFixed(1)}px) scale(${(sc+(1-sc)*join).toFixed(4)})`};
  word(wL,geo.wl,s1,1);word(wR,geo.wr,s2,-1);
  for(const{el,d}of figs){const s=T.lift+L.photos+(small?0:d),v=still?1:seg(p,s,s+850),e=out(v);el.style.transform=v<1?`translateY(${((1-e)*(H+60)).toFixed(1)}px)`:'none';el.style.visibility=v?'visible':'hidden'}
  ctl.style.visibility=p>=T.end?'visible':'hidden';
}
function loop(n){t=Math.min(T.end,t+Math.min(60,n-last)*rate);last=n;pin(n);render();if(t<T.end&&rate)raf=requestAnimationFrame(loop);else{raf=0;rate=0;lock(false)}}
/* The page cannot be scrolled while the animation plays; it is held with the section filling the screen. */
const hold=e=>e.preventDefault(); // iOS keeps scrolling on touch even when the page is hidden-overflow
const lock=on=>{const h=document.documentElement;if(on===h.classList.contains('lego-lock'))return;
  h.style.scrollbarGutter=on&&innerWidth>h.clientWidth?'stable':''; // stops the page shifting when a real scrollbar goes
  h.classList.toggle('lego-lock',on);
  for(const n of['touchmove','wheel'])on?addEventListener(n,hold,{passive:false}):removeEventListener(n,hold)};
/* Glide the section to the top of the screen, then keep it exactly there. Set by hand on every frame, because
   scrollIntoView can be cut short by touch momentum and treats scroll padding differently between browsers. */
const GLIDE=450;let from=0,began=0;
const pin=now=>{const top=root.getBoundingClientRect().top,want=from*(1-ease(clamp((now-began)/GLIDE)));if(Math.abs(top-want)>.5)scrollTo({top:scrollY+top-want,behavior:'instant'})};
function play(){if(still)return;layout();t=0;rate=1;lock(true);began=performance.now();from=root.getBoundingClientRect().top;if(!raf){last=began;raf=requestAnimationFrame(loop)}}
const onCtl=()=>play();
ctl.addEventListener('click',onCtl);
// Starts the first time half of it is on screen. If the visitor is already past it, show the end state.
const start=new IntersectionObserver(([e])=>{
  if(e.boundingClientRect.top<-H*.5){start.disconnect();t=T.end;render()}
  else if(e.intersectionRatio>=.5){start.disconnect();play()}},{threshold:[0,.5]});
// The last two land like bricks as they come into view.
const lands=[...$('two').children];
const seen=new IntersectionObserver(es=>{es.filter(e=>e.isIntersecting).forEach((e,i)=>{e.target.style.animationDelay=i*110+'ms';e.target.classList.replace('wait','land');seen.unobserve(e.target)})},{threshold:.15});

/* ── 5. Start, reduced motion, clean-up ───────────────────────── */
function setStill(v){still=v;root.classList.toggle('still',v);
  if(v){rate=0;lock(false);start.disconnect();seen.disconnect();lands.forEach(f=>f.classList.remove('wait','land'))}else t=T.end;layout()}
const rm=matchMedia('(prefers-reduced-motion: reduce)'),onRm=()=>setStill(rm.matches);rm.addEventListener('change',onRm);
const ro=new ResizeObserver(()=>{if(root.clientWidth!==W||model.clientHeight!==H)layout()});
// toolbars showing or hiding, or the phone turning, while it plays
const onResize=()=>{if(rate&&Math.min(model.clientHeight,innerHeight)!==V)layout()};addEventListener('resize',onResize);
let dead=false;
if(rm.matches)setStill(true);else{lands.forEach(f=>{f.classList.add('wait');seen.observe(f)});layout()}
document.fonts.ready.then(()=>{if(dead)return;layout();if(!still)start.observe(model);ro.observe(model)}); // word positions need the real font
return{
  play,
  seek(ms){rate=0;lock(false);t=clamp(ms,0,T.end);render()}, // freeze at a moment, for testing
  destroy(){dead=true;cancelAnimationFrame(raf);rate=0;lock(false);start.disconnect();seen.disconnect();ro.disconnect();removeEventListener('resize',onResize);rm.removeEventListener('change',onRm);ctl.removeEventListener('click',onCtl)}
};
}
