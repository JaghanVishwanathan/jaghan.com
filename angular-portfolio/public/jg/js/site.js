/* Jaghan's site: Home, My Work, The Human Side.
   initSite(root,{assets,start,boarding,onNavigate,onSend}) returns { go, view, replay, destroy }.
     assets      path the img/ folder sits in, ending in '/' (default: next to the page)
     start       'home' | 'work' | 'human'
     boarding    'once' per visit (default) | 'always' | 'never'
     onNavigate  called with the view name whenever the page changes
     onSend      async ({name,email,message}) => {}: send the form here; throw if it fails
   Needs: d3-geo (as d3) and window.JG_LAND (js/land.js). initLego (js/lego.js) runs the LEGO section. */
function initSite(root,{assets:BASE='',start:first_='home',boarding='once',onNavigate=null,onSend=null}={}){
const LAND=window.JG_LAND,ac=new AbortController(),signal=ac.signal;let dead=false;
const page={get scrollTop(){return scrollY},set scrollTop(v){scrollTo({top:v,behavior:'instant'})},scrollTo:o=>scrollTo(o)};
const $=id=>document.getElementById(id),all=(q,r=document)=>[...r.querySelectorAll(q)],clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),seg=(v,a,b)=>clamp((v-a)/(b-a)),out=t=>1-(1-t)**4,io=t=>t<.5?4*t*t*t:1-(2-2*t)**3/2;

/* ── Icons: 24×24, one orange detail each ─────────────────────── */
const P=(d,c='')=>`<path pathLength="1" ${c&&'class="a"'} d="${d}"/>`,C=(x,y,r,c='')=>`<circle pathLength="1" ${c&&'class="a"'} cx="${x}" cy="${y}" r="${r}"/>`,E=(x,y)=>`<ellipse pathLength="1" class="a" cx="${x}" cy="${y}" rx="1.7" ry=".95"/>`;
const ICONS={
 plane:P('M12 2.4c.9 0 1.5 1.3 1.5 3v4.1l7.2 4.3v2l-7.2-2.2v3.9l2.2 1.7v1.5L12 19.6l-3.700 1.100v-1.500l2.200-1.700v-3.900l-7.200 2.200v-2l7.200-4.300V5.400c0-1.700.6-3 1.500-3z')+P('M12 5.300v1.500',1),
 rocket:P('M12 2.200c2.600 2.200 3.900 5.100 3.900 8.300V16H8.100v-5.500c0-3.200 1.300-6.100 3.900-8.300z')+P('M8.100 11.300l-2.900 3.200V18l2.900-2M15.900 11.300l2.900 3.200V18l-2.900-2')+C(12,9,1.6)+P('M9.900 18.400v1.900M12 18.400v3.400M14.100 18.400v1.900',1),
 globe:C(12,12,9)+P('M12 3c-2.700 2.500-4 5.500-4 9s1.300 6.500 4 9c2.700-2.500 4-5.500 4-9s-1.300-6.500-4-9zM3 12h18')+P('M5.800 15.500C7.500 8.900 13.600 6 18.300 8.700',1),
 satellite:P('M12 8.500l3.500 3.500-3.500 3.500L8.500 12z')+P('M2 9.700h5v4.600H2zM17 9.700h5v4.600h-5zM7 12h1.500M15.500 12H17M4.500 9.700v4.600M19.500 9.700v4.600')+P('M9.800 18.300a3.200 3.200 0 0 0 4.400 0M8 20.600a5.800 5.800 0 0 0 8 0',1),
 code:P('M8 6.800L2.800 12 8 17.200M16 6.800l5.200 5.200-5.200 5.200')+P('M13.600 4.800l-3.200 14.400',1),
 brick:P('M12 6.800l8.500 4.300v5.300L12 20.700l-8.500-4.300v-5.300z')+P('M3.500 11.100l8.500 4.300 8.500-4.300M12 15.400v5.300')+E(12,8.500)+E(8.200,10.400)+E(15.800,10.400)+E(12,12.400),
 camera:P('M3 8h4.300l1.600-2.700h6.200L16.700 8H21v11H3z')+C(12,13.200,3.900)+C(12,13.200,1.4,1),
 paper:P('M21.300 3L2.700 11l6.700 2.900 3.100 6.900z')+P('M21.300 3L9.400 13.900',1),
 resume:P('M5.800 2.800h8.400l4 4v14.400H5.800z')+P('M14.200 2.800v4h4')+P('M9 11.800h6.200M9 15.300h6.200',1),
 legacy:P('M3.600 12a8.500 8.500 0 1 0 2.700-6.200L3.600 8.300M3.600 3.700v4.600h4.600')+P('M12.100 7.600V12l3 2',1)};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const solid='<svg viewBox="0 0 24 24" fill="#E6E8EB" aria-hidden="true"><path d="M12 1.600c1.100 0 1.800 1.500 1.800 3.400v4.300l7.700 4.600v2.300l-7.700-2.400v4l2.400 1.900v1.700L12 20.200l-4.200 1.200v-1.700l2.400-1.900v-4l-7.700 2.400v-2.300l7.700-4.600V5c0-1.900.700-3.400 1.800-3.400z"/></svg>';
$('loves').innerHTML=[['plane','Aviation'],['satellite','Space'],['code','Web Dev'],['brick','LEGO'],['camera','Photography']].map(([i,n],k)=>`<li style="--n:${k}">${ic(i)}${n}</li>`).join('');

/* ── Route headings ───────────────────────────────────────────── */
function route(h){let i=0;const t=h.dataset.t;h.setAttribute('aria-label',t);
  h.innerHTML=`<span class="t" aria-hidden="true">${t.split(' ').map(w=>`<span class="w">${[...w].map(c=>`<i style="--i:${i++}">${c}</i>`).join('')}</span>`).join('')}</span><span class="leg" aria-hidden="true"><b class="d"></b><b class="l"></b><b class="p">${solid}</b><b class="d e"></b></span>`}
all('.route').forEach(route);
$('name').innerHTML=['Hey',"I'm Jaghan"].map((l,r)=>`<span aria-hidden="true">${[...l].map((c,i)=>`<i style="--i:${i+r*4}">${c}</i>`).join('')}</span>`).join('');

/* ── Globe: real coastlines, real routes from the flight log ──── */
const A={MAA:[80.17,12.99],FRA:[8.57,50.03],DEL:[77.1,28.57],AUH:[54.65,24.43],DXB:[55.36,25.25],BKK:[100.75,13.69],DMK:[100.61,13.91],KBV:[98.99,8.1],KUL:[101.71,2.75],PEN:[100.28,5.3],LGK:[99.73,6.33],NUE:[11.08,49.5],ZAD:[15.35,44.11],BLR:[77.71,13.2],BOM:[72.87,19.09],HYD:[78.43,17.24],COK:[76.39,10.15],TRV:[76.92,8.48],CNN:[75.55,11.92],IXL:[77.55,34.14],IXB:[88.33,26.68]};
// all 24 routes from the 54 logged flights
const LEGS='DEL-FRA MAA-DEL MAA-BKK DMK-KBV AUH-MAA FRA-AUH NUE-ZAD MAA-KUL KUL-PEN LGK-PEN KUL-LGK COK-MAA MAA-TRV CNN-MAA MAA-FRA BOM-MAA BLR-BOM BOM-HYD HYD-MAA DXB-MAA BLR-MAA DEL-IXL BLR-IXB DEL-HYD'.split(' ').map(l=>l.split('-'));
const grat=d3.geoGraticule().step([15,15])(),fit=c=>{const d=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);return[x,w,h]};
function globe(x,cx,cy,R,rot,{leg=0,alt=.1,lw=2,plane=20,faint=1,T=0}={}){
  const pj=d3.geoOrthographic().scale(R).translate([cx,cy]).rotate(rot).clipAngle(90).precision(.6),g=d3.geoPath(pj,x),mid=[-rot[0],-rot[1]];
  x.beginPath();x.arc(cx,cy,R,0,7);x.fillStyle='#0F1E2B';x.fill();
  x.save();x.clip();
  x.beginPath();g(grat);x.strokeStyle='#38BDF81F';x.lineWidth=1;x.stroke();
  x.beginPath();g(LAND);x.fillStyle='#3A5064';x.fill();x.restore();
  x.beginPath();x.arc(cx,cy,R,0,7);x.strokeStyle='#38BDF899';x.lineWidth=1.5;x.stroke();
  const raw=d3.geoOrthographic().scale(R).translate([cx,cy]).rotate(rot),arc=(a,b,h,n,to=1)=>{const f=d3.geoInterpolate(A[a],A[b]),r=[];for(let i=0;i<=n;i++){const t=i/n*to,p=f(t),q=raw(p),k=1+h*Math.sin(Math.PI*t);const vis=d3.geoDistance(p,mid)<Math.PI/2+.12;r.push([cx+(q[0]-cx)*k,cy+(q[1]-cy)*k,vis])}return r};
  const line=r=>{x.beginPath();let on=0;for(const[a,b,v]of r){if(!v){on=0;continue}on?x.lineTo(a,b):x.moveTo(a,b);on=1}x.stroke()};
  x.globalAlpha=faint;x.strokeStyle='#38BDF8';x.lineWidth=lw*.6;for(const[a,b]of LEGS)line(arc(a,b,alt*.35,24));
  x.fillStyle='#E6E8EB';for(const k in A)if(d3.geoDistance(A[k],mid)<1.56){const q=raw(A[k]);x.beginPath();x.arc(q[0],q[1],lw*.95,0,7);x.fill()}
  if(T)LEGS.forEach(([a,b],i)=>{if(i%2)return;const f=(T/5200+i*.37)%1,p=d3.geoInterpolate(A[a],A[b])(i%2?1-f:f);if(d3.geoDistance(p,mid)<1.6){const q=raw(p),k=1+alt*.35*Math.sin(Math.PI*f);x.beginPath();x.arc(cx+(q[0]-cx)*k,cy+(q[1]-cy)*k,lw*1.5,0,7);x.fillStyle='#fff';x.fill()}});
  x.globalAlpha=1;
  if(leg>0){const r=arc('MAA','FRA',alt,70,leg);x.strokeStyle='#F97316';x.lineWidth=lw*1.3;x.lineCap='round';line(r);
    const[e,f]=[r.at(-1),r.at(-3)||r[0]];if(leg>.03){x.save();x.translate(e[0],e[1]);x.rotate(Math.atan2(e[1]-f[1],e[0]-f[0])+Math.PI/2);const s=plane/24;x.scale(s,s);x.translate(-12,-11);x.fillStyle='#fff';x.strokeStyle='#0B0D10';x.lineWidth=1.6;x.stroke(PL);x.fill(PL);x.restore()}}
}
const PLD='M12 1.600c1.100 0 1.800 1.500 1.800 3.400v4.300l7.700 4.600v2.300l-7.700-2.400v4l2.400 1.900v1.700L12 20.200l-4.200 1.200v-1.700l2.400-1.900v-4l-7.700 2.400v-2.300l7.700-4.600V5c0-1.900.700-3.400 1.800-3.400z',PL=new Path2D('M12 1.600c1.100 0 1.800 1.500 1.800 3.400v4.300l7.700 4.600v2.300l-7.700-2.400v4l2.400 1.900v1.700L12 20.200l-4.200 1.200v-1.700l2.400-1.900v-4l-7.700 2.400v-2.300l7.700-4.600V5c0-1.900.700-3.400 1.800-3.400z');
const ST=Array.from({length:130},(_,i)=>{const f=n=>{const v=Math.sin(i*n+2.3)*43758.5453;return v-Math.floor(v)};return[f(12.99),f(78.23),.4+f(3.7)*1.2,f(9.1)*6]});

let small=false,W=0,H=0,still=false,view='home',t0=0,px=0,py=0,mx=0,my=0;
/* Sky: three depths drifting, twinkling, a satellite, and a shooting star every few seconds */
function sky(T,cv=$('stars'),sc=1){const[x,w,h]=fit(cv),y0=still?0:page.scrollTop*sc;x.fillStyle='#E6E8EB';
  for(const[a,b,r,p]of ST){const X=((a*w-T*.0042*r*(still?0:1)-px*r*9)%w+w)%w,Y=((b*h-y0*.07*r+T*.0008*r*(still?0:1))%h+h)%h;x.globalAlpha=(.22+.6*(.5+.5*Math.sin(T/(520+p*160)+p*9))**2)*(gateTab?1:seg(T,0,900));x.beginPath();x.arc(X,Y,r,0,7);x.fill()}
  if(still)return x.globalAlpha=1;
  const c=T%6400,n=Math.floor(T/6400),R=k=>{const v=Math.sin((n+1)*k)*43758.5;return v-Math.floor(v)};
  if(c>2200&&c<3100){const v=(c-2200)/900,sx=w*(.15+R(3.1)*.6)+v*w*.26,sy=h*(.05+R(7.7)*.3)+v*h*.17,l=w*.09*Math.sin(Math.PI*v),g=x.createLinearGradient(sx,sy,sx-l,sy-l*.42);g.addColorStop(0,'#fff');g.addColorStop(1,'#ffffff00');x.globalAlpha=1;x.strokeStyle=g;x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(sx,sy);x.lineTo(sx-l,sy-l*.42);x.stroke()}
  const s=(T%23000)/23000;x.globalAlpha=.5+.5*Math.sin(T/160);x.fillStyle='#7DD3FC';x.beginPath();x.arc(w*(1.05-s*1.1),h*(.12+s*.2),1.7,0,7);x.fill();x.globalAlpha=1}
function hero(ms){
  const sc=still?0:clamp(page.scrollTop/H),T=still?9e5:ms;
  sky(gateTab?performance.now():T);if(page.scrollTop>H*1.02)return;
  if(hold)return;let x,w=W,h=H;
  const rise=1-out(seg(T,0,1500)),R=small?Math.min(w*.95,h*.62):Math.max(w*.5,h*.8),cx=small?w*(still?.42:.5):w*.55,top=h*(small?.665:.6),cy=top+R+rise*h*.35-sc*h*.16;
  [x]=fit($('earth'));
  // phones: open over Chennai, then turn with the plane until Europe is in the middle
  const tour=small&&!still,fly=still?1:io(tour?seg(T,1300,4700):seg(T,1000,3600)),sway=still?0:Math.sin(T/9000)*(tour?2:3)*(tour?seg(T,4700,8000):1);
  const off=Math.asin(clamp(1-.3*(h-top)/R))*180/Math.PI;$('cue').style.opacity=tour?seg(fly,.92,1):1;
  const rot=tour?[-(80.2+(13-80.2)*fly)+sway-sc*16,off-13-37*fly-sc*24]:[-(small?46:51)+sway-sc*16,(small?22:27)-sc*24];
  globe(x,cx,cy,R,rot,{leg:fly,alt:small?.13:.11,lw:small?1.7:2.2,plane:small?24:34,faint:seg(T,600,1500),T:still?0:T});
  if(tour){const pj=d3.geoOrthographic().scale(R).translate([cx,cy]).rotate(rot);x.font='700 17px "Space Grotesk",sans-serif';x.textAlign='center';x.lineJoin='round';
    for(const[n,p,o]of[['Chennai',A.MAA,seg(T,700,1100)*(1-seg(fly,.12,.4))],['Frankfurt',A.FRA,seg(fly,.93,1)*(1-seg(sc,.1,.35))]])if(o>0){const q=pj(p);x.globalAlpha=o;x.strokeStyle='#0B0D10';x.lineWidth=5;x.strokeText(n,q[0],q[1]+32);x.fillStyle='#fff';x.fillText(n,q[0],q[1]+32)}x.globalAlpha=1}
  // the avatar comes up behind the horizon
  const me=$('me'),ratio=me.naturalWidth/(me.naturalHeight||1),ax=small?w*.78:w*.77,dx=ax-cx,hy=cy-Math.sqrt(Math.max(0,R*R-dx*dx)),nm=$('name'),tg=$('tag'),hy0=top+R-Math.sqrt(Math.max(0,R*R-dx*dx)),room=small?(hy0-nm.offsetTop-nm.offsetHeight-12)/.83:(hy0-86)/.83,side=2*(ax-(small?tg.offsetLeft+tg.offsetWidth:Math.min(w*.62,nm.offsetLeft+nm.firstChild.nextSibling.lastChild.offsetLeft+nm.firstChild.nextSibling.lastChild.offsetWidth))-10)/ratio,mh=Math.max(120,Math.min(small?h*.5:h*.72,room,side)),mw=mh*ratio,up=1-out(seg(T,450,1650));
  px+=(mx-px)*.06;py+=(my-py)*.06;
  me.style.width=mw+'px';me.style.transform=`translate(${(ax-mw/2+px*7).toFixed(1)}px,${(hy-mh*.83+up*mh+py*4+sc*h*.05).toFixed(1)}px) rotate(${(px*.7).toFixed(2)}deg)`;
}
/* Two paths */
let spin=0,orb=0,hovL=0,hovR=0;
const SK=['Angular','TypeScript','Java','Spring Boot','Node.js','SQL'];
function paths(dt){
  const[b1,b2]=$('paths').children;hovL+=((b1.matches(':hover,:focus-visible')?1:0)-hovL)*.08;hovR+=((b2.matches(':hover,:focus-visible')?1:0)-hovR)*.08;
  if(!still){orb+=dt*(.00022+.0005*hovL);spin+=dt*(.004+.012*hovR)}
  let[x,w,h]=fit($('orbit'));const cx=w*.5,cy=h*(small?.33:.38),S=Math.min(w*.5-62,h*.5,215),K=small?.62:.52,core=small?.8:1;
  const it=SK.map((n,i)=>{const a=orb+i*Math.PI/3+.3;return{n,x:cx+Math.cos(a)*S,y:cy+Math.sin(a)*S*K,z:Math.sin(a)}});
  const node=o=>{x.globalAlpha=.6+.4*(o.z+1)/2;x.fillStyle='#38BDF8';x.beginPath();x.arc(o.x,o.y,4.5+o.z*1.3,0,7);x.fill();x.fillStyle='#E6E8EB';x.font=`500 ${14+o.z*1.5}px Inter,sans-serif`;x.textAlign='center';x.fillText(o.n,o.x,o.y+24);x.globalAlpha=1};
  x.strokeStyle='#2F3947';x.lineWidth=1.5;for(const r of[1,.6]){x.beginPath();x.ellipse(cx,cy,S*r,S*r*K,0,0,7);x.stroke()}
  it.filter(o=>o.z<0).forEach(node);
  x.save();x.translate(cx,cy);x.fillStyle='#12151B';x.beginPath();x.arc(0,0,38*core,0,7);x.fill();x.scale(3*core,3*core);x.translate(-12,-12);x.lineWidth=1.5;x.lineCap=x.lineJoin='round';x.strokeStyle='#E6E8EB';x.stroke(new Path2D('M8 6.800L2.800 12 8 17.200M16 6.800l5.200 5.200-5.200 5.200'));x.strokeStyle='#F97316';x.stroke(new Path2D('M13.600 4.800l-3.200 14.400'));x.restore();
  it.filter(o=>o.z>=0).forEach(node);
  [x,w,h]=fit($('mini'));const R=Math.min(w*.4,h*(small?.29:.36));globe(x,w*.5,h*(small?.34:.4),R,[-60-(still?0:Math.sin(spin/60)*38),-20],{leg:1,alt:.16,lw:1.6,plane:20,T:still?0:performance.now()});
}
/* ── Sound: made in code, always on, starting at the visitor's first tap or key ───── */
const FX=(()=>{let c,out,nz,bn,want=false;const last={};
  const make=()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;c=new AC();out=c.createGain();out.gain.value=.42;out.connect(c.destination);nz=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=nz.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;bn=c.createBuffer(1,c.sampleRate*3,c.sampleRate);const b=bn.getChannelData(0);let v=0;for(let i=0;i<b.length;i++){v=(v+.02*(Math.random()*2-1))/1.02;b[i]=v*3.5}};
  const env=(g,t,pts)=>{g.gain.setValueAtTime(.0001,t);for(const[a,v]of pts)g.gain.exponentialRampToValueAtTime(Math.max(v,.0001),t+a)};
  const tone=(f,t,d,v,type='sine',f2)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);env(g,t,[[.006,v],[d,.0001]]);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.05)};
  const air=(t,d,v,fs,q=1,pan)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=nz;s.loop=true;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(fs[0],t);fs.slice(1).forEach((x,i)=>f.frequency.exponentialRampToValueAtTime(x,t+d*(i+1)/(fs.length-1)));env(g,t,[[d*.3,v],[d,.0001]]);s.connect(f);f.connect(g);let e=g;if(pan&&c.createStereoPanner){e=c.createStereoPanner();e.pan.setValueAtTime(pan[0],t);e.pan.linearRampToValueAtTime(pan[1],t+d);g.connect(e)}e.connect(out);s.start(t,Math.random());s.stop(t+d+.05)};
  const S={
    flip:t=>{air(t,.022,.2,[2200+Math.random()*700,1300],2);tone(180+Math.random()*30,t,.025,.05,'triangle')},      // departures board
    tap:(t,i=0)=>tone([523,587,659,784,880][i%5],t,.1,.07,'sine'),                                               // skills, filters
    fold:(t,n=1)=>{for(let i=0;i<7;i++)air(t+i*.024+Math.random()*.012,.05,.42-.03*i,[1700+n*450+Math.random()*1500,900],1.6);air(t+.17,.07,.5,[3200,1300],2)}, // paper
    whoosh:t=>{air(t,1.9,.62,[260,1500,520,1900,300],.9,[-.7,1]);air(t+.1,1.7,.2,[1500,4200,1800],1.4,[-.7,1])},      // paper plane
    shade:t=>{tone(120,t,.1,.2,'sine',70);air(t,.1,.09,[600,260],.8)},                                                // window shade
    // on board: the two-note cabin chime over a few seconds of air and engine
    welcome:t=>{const bell=(f,a)=>{for(const[m,v]of[[1,.17],[2,.018]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(v,a+.03);g.gain.setTargetAtTime(0,a+.05,.42/m);o.connect(g);g.connect(out);o.start(a);o.stop(a+2.4)}};bell(587.3,t+.3);bell(466.2,t+.95);
      for(const p of[-.8,.8]){const s=c.createBufferSource(),f=c.createBiquadFilter(),h=c.createBiquadFilter(),g=c.createGain();s.buffer=bn;s.loop=true;f.type='lowpass';f.frequency.value=520;h.type='highpass';h.frequency.value=90;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.055,t+.9);g.gain.setValueAtTime(.055,t+1.5);g.gain.linearRampToValueAtTime(0,t+2.95);let e=g;if(c.createStereoPanner){e=c.createStereoPanner();e.pan.value=p;g.connect(e)}s.connect(f);f.connect(h);h.connect(g);e.connect(out);s.start(t,1.2+p);s.stop(t+3)}},
    sent:t=>{[523,659,784,1047].forEach((f,i)=>tone(f,t+i*.085,.55,.13,'triangle'))}};
  const go=(n,gap,a)=>{if(still||!c||c.state!=='running'||document.hidden)return;const m=performance.now();if(m-(last[n]||0)<gap)return;last[n]=m;S[n](c.currentTime+.005,a)};
  // Browsers keep a page silent until the visitor taps, clicks or presses a key. If the welcome is still due then, it plays.
  const hello=()=>{if(want&&!hold&&view==='home'&&!busy&&page.scrollTop<H*.6){want=false;go('welcome',0)}else if(view!=='home')want=false};
  const EV=['pointerdown','pointerup','click','keydown'],wake=()=>{if(!c)make();if(!c)return;c.resume().then(()=>{if(c.state!=='running')return;EV.forEach(e=>removeEventListener(e,wake));setTimeout(hello,60)}).catch(()=>{})};
  EV.forEach(e=>addEventListener(e,wake,{signal}));
  return{welcome:()=>{want=true;if(!c)make();if(c&&c.state==='running')hello()},flip:()=>go('flip',38),tap:i=>go('tap',70,i),fold:n=>go('fold',120,n),whoosh:()=>go('whoosh',500),shade:()=>go('shade',150),sent:()=>go('sent',500),close:()=>{if(c)c.close()}}})();

/* ── Lines that redraw themselves: 8 strokes, any shape to any shape ── */
const N=84,NS='http://www.w3.org/2000/svg';
const sample=d=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);const L=p.getTotalLength(),o=[];for(let i=0;i<N;i++){const q=p.getPointAtLength(L*i/(N-1));o.push([q.x,q.y])}return o};
const circ=(x,y,r,k=1)=>`M${x-r} ${y}A${r} ${r*k} 0 1 1 ${x+r} ${y}A${r} ${r*k} 0 1 1 ${x-r} ${y}`;
const zig=(a,b)=>{let s='M30 '+a;for(let i=1;i<=12;i++)s+=`L${30+i*500/12} ${i%2?b:a}`;return s};
const SH={
 ui:['M74 50H486a14 14 0 0 1 14 14V416a14 14 0 0 1-14 14H74a14 14 0 0 1-14-14V64a14 14 0 0 1 14-14','M60 96H500','M172 96V430','M198 122H474V240H198Z','M198 266H326V404H198Z','M346 266H474V404H346Z','M84 126H148V156H84Z','M214 216L262 178L300 196L352 150L400 172L458 138'],
 way:['M40 262H132V424H40Z','M204 150H296V312H204Z','M368 262H460V424H368Z',circ(486,96,36),'M318 40H418V96H372L352 120V96H318Z','M58 300H114','M226 206L276 230L226 254Z','M86 262C86 96 170 60 250 150C330 240 300 474 414 424C500 380 520 250 492 140'],
 out:['M30 326L132 196L180 250L272 112L378 262L424 210L530 326','M230 175L250 194L272 176L292 196L318 177',circ(446,92,34),'M30 350H530','M30 446H530',zig(350,446),zig(446,350),'M34 206C70 90 190 30 330 54'],
 plane:['M280 40c20 0 34 30 34 68v92l164 98v46l-164-50v88l50 40v34l-84-26-84 26v-34l50-40v-88L82 344v-46l164-98v-92c0-38 14-68 34-68z','M266 104H294','M280 214V290','M60 120h84a16 16 0 0 0-6-30 30 30 0 0 0-56-4 20 20 0 0 0-22 34','M420 150h84a16 16 0 0 0-6-30 30 30 0 0 0-56-4 20 20 0 0 0-22 34','M196 470V500','M364 470V500','M30 440C150 340 420 350 530 200'],
 cam:['M66 140H164L196 84H364L396 140H494V410H66Z',circ(280,268,104),circ(280,268,78),circ(280,268,26),'M96 172H148','M416 172H464V200H416Z','M96 112H140V140H96Z',circ(280,268,50)],
 brick:['M280 130L510 246V356L280 470L50 356V246Z','M50 246L280 360L510 246','M280 360V470',circ(280,190,44,.52),circ(168,246,44,.52),circ(392,246,44,.52),circ(280,302,44,.52),'M236 190V160A44 23 0 0 1 324 160V190']};
for(const k in SH)SH[k]=SH[k].map(sample);
SH.mess=Array.from({length:8},(_,s)=>Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2,q=s*1.7;return[280+170*Math.sin(a*2+q)+70*Math.sin(a*5+q*2.1),240+140*Math.cos(a*3+q*1.3)+56*Math.sin(a*4+q)]}));
function mesh(svg){svg.innerHTML=Array.from({length:8},(_,i)=>`<path ${i===7?'class="or"':''}/>`).join('')+'<g opacity="0"><path d="'+PLD+'" style="fill:#fff;stroke:#0B0D10;stroke-width:1.4"/></g>';const el=all('path',svg).slice(0,8),pl=svg.lastElementChild;
  return(a,b,v,time,wob,plane=0)=>{let P;el.forEach((e,s)=>{const k=io(clamp(v*1.5-s*.07)),noise=(1-k)*(a==='mess'?1:0)*wob+Math.sin(Math.PI*k)*14;P=SH[a][s].map((p,i)=>{const q=SH[b][s][i],w=noise?[Math.sin(time/900+i*.16+s*2)*noise,Math.cos(time/1100+i*.13+s)*noise]:[0,0];return[p[0]+(q[0]-p[0])*k+w[0],p[1]+(q[1]-p[1])*k+w[1]]});e.setAttribute('d','M'+P.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L'))});
    const e=P[N-1],f=P[N-4];pl.setAttribute('opacity',plane);if(plane)pl.setAttribute('transform',`translate(${e[0].toFixed(1)} ${e[1].toFixed(1)}) rotate(${(Math.atan2(e[1]-f[1],e[0]-f[0])*180/Math.PI+90).toFixed(1)}) scale(2) translate(-12 -11)`)}}
const drawStory=mesh($('mesh')),drawHuman=mesh($('hmesh'));
all('#says span').forEach(e=>e.innerHTML=e.textContent.split(' ').map(w=>`<b>${w}</b>`).join(' '));
const says=all('#says p').map(p=>({p,w:all('b',p)})),rel=e=>e.getBoundingClientRect().top;
function story(T){const e=$('story'),y=rel(e);if(y>H||y<-e.offsetHeight)return;const p=clamp(-y/(e.offsetHeight-H)),pre=clamp(1-y/H);
  if(p<.38)drawStory('mess','ui',seg(p,.03,.2),T,still?0:16);else if(p<.69)drawStory('ui','way',seg(p,.38,.5),T,0,seg(p,.47,.52));else drawStory('way','out',seg(p,.69,.82),T,0,1);
  const win=[[-.2,-.1,.35,.39],[.39,.44,.66,.7],[.7,.75,2,3]],rd=[[0,.24],[.42,.58],[.73,.9]];
  says.forEach(({p:q,w},i)=>{const o=Math.min(seg(p,win[i][0],win[i][1]),1-seg(p,win[i][2],win[i][3]));q.style.opacity=o*(i?1:seg(pre,.3,.8));const n=seg(p,...rd[i])*(w.length+3);w.forEach((b,j)=>b.style.setProperty('--o',clamp(n-j+.0,.22).toFixed(2)))})}
const HS=['plane','cam','brick'];
function human(ms){ms=Math.max(0,ms);if(page.scrollTop<H*1.3){const n=still?0:Math.floor(ms/3600),f=still?1:(ms%3600)/3600,a=n?HS[(n-1)%3]:'mess';drawHuman(a,HS[n%3],still?1:seg(f,0,.45),ms,12)}}

/* ── My Work ──────────────────────────────────────────────────── */
const row=([d,t,o,p,city,sub])=>`<li data-city="${city}"><time>${d}</time><h3>${t}</h3><p>${sub?sub+'<br>':''}<b>${o}</b><br>${p}</p></li>`,rail='<li class="rail" aria-hidden="true">'+solid+'</li>';
$('exp').innerHTML=rail+[['06/2026 – Present','Werkstudent, Full Stack Development','UMYNO Solutions','Frankfurt, Germany','Frankfurt'],['04/2025 – 07/2026','Public Relations and Web Development','TU Darmstadt Space Technology e.V.','Darmstadt, Germany','Darmstadt'],['05/2022 – 08/2024','Associate Engineer, Full Stack Developer','Virtusa Consulting Services Pvt Ltd','Chennai, India','Chennai'],['01/2022 – 04/2022','Intern, Full Stack Developer','Virtusa Consulting Services Pvt Ltd','Chennai, India','Chennai']].map(row).join('');
$('edu').innerHTML=rail+[['10/2024 – Present','Master of Science (M.Sc.)','Technische Universität Darmstadt','Darmstadt, Germany','Darmstadt','Information and Communication Engineering'],['08/2018 – 04/2022','Bachelor of Engineering (B.E.)','Anna University','Chennai, India','Chennai','Electronics and Communication Engineering']].map(row).join('');
const CITY={Frankfurt:[8.68,50.11],Darmstadt:[8.65,49.87],Chennai:[80.27,13.08]},JOBS=all('.jobs').map(j=>({j,rail:j.querySelector('.rail'),li:all('li:not(.rail)',j),p:0}));
let cam=[30,30],zoom=1,city='Frankfurt',from='Frankfurt',landed=true,zt=0;
function career(ms){
  for(const o of JOBS){const y=rel(o.j),h=o.j.offsetHeight,want=still?1:seg(H*(small?.74:.58),y,y+h);o.p+=(want-o.p)*(still?1:.14);o.rail.style.setProperty('--p',o.p.toFixed(4));o.li.forEach(l=>{const on=l.offsetTop<=o.p*h+6&&o.p>.004;l.classList.toggle('lit',on);if(on&&!still)o.last=l.dataset.city});if(o.p<=.004)o.last=0}
  const c=JOBS[1].last||JOBS[0].last||'Frankfurt';if(c!==city){from=city;city=c;zt=ms}
  if(rel($('career'))+$('career').offsetHeight<0)return;
  const tg=CITY[city],fr=CITY[from],far=Math.hypot(tg[0]-cam[0],tg[1]-cam[1]);cam[0]+=(tg[0]-cam[0])*(still?1:.045);cam[1]+=(tg[1]-cam[1])*(still?1:.045);const wz=1+(small?1.1:1.5)*(1-seg(far,1,34));zoom+=(wz-zoom)*(still?1:.05);
  const[x,w,h]=fit($('where')),B0=small?w*.62:Math.min(w,h)*.42,R=B0*zoom,cx=w*.5,cy=small?h*.6:h*.5,rot=[-cam[0],-cam[1]],rg=Math.min(w,h)*.46;
  x.save();if(!small){x.beginPath();x.arc(cx,cy,rg,0,7);x.clip()}globe(x,cx,cy,R,rot,{leg:0,alt:.12,lw:2,T:still?0:ms});
  const pj=d3.geoOrthographic().scale(R).translate([cx,cy]).rotate(rot),q=pj(tg),go=still?1:io(seg(ms-zt,0,1500)),pu=still?.5:(ms%1800)/1800;
  if(from!==city){const f=d3.geoInterpolate(fr,tg),P=[];for(let i=0;i<=40;i++){const t=i/40*go,a=pj(f(t)),k=1+.1*Math.sin(Math.PI*t)*Math.min(1,d3.geoDistance(fr,tg)*2);P.push([cx+(a[0]-cx)*k,cy+(a[1]-cy)*k])}
    x.strokeStyle='#F97316';x.lineWidth=3;x.lineCap='round';x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();
    if(go<1){const e=P[40],g=P[37];x.save();x.translate(e[0],e[1]);x.rotate(Math.atan2(e[1]-g[1],e[0]-g[0])+Math.PI/2);x.scale(1.35,1.35);x.translate(-12,-11);x.fillStyle='#fff';x.strokeStyle='#0B0D10';x.lineWidth=1.6;x.stroke(PL);x.fill(PL);x.restore()}}
  const land=seg(go,.9,1);x.strokeStyle='#F97316';x.lineWidth=2.5;x.globalAlpha=(1-pu)*land;x.beginPath();x.arc(q[0],q[1],8+pu*34,0,7);x.stroke();x.globalAlpha=land;x.fillStyle='#F97316';x.beginPath();x.arc(q[0],q[1],7,0,7);x.fill();x.globalAlpha=1;x.restore();
  if(!small){x.strokeStyle='#2B313B';x.lineWidth=2;x.beginPath();x.arc(cx,cy,rg,0,7);x.stroke()}
  const n=city.slice(0,still?99:Math.max(0,Math.ceil((ms-zt-(from===city?0:1100))/45)));if(n){x.font=`700 ${small?26:30}px "Space Grotesk",sans-serif`;const tw=x.measureText(n).width,ly=cy+(small?30:44);x.fillStyle='#0B0D10';x.fillRect(cx-tw/2-14,ly,tw+28,46);x.fillStyle='#E6E8EB';x.textAlign='center';x.fillText(n,cx,ly+32)}}
/* Skills */
const SK2=[['angular','Angular','Frontend framework',0],['typescript','TypeScript','Type-safe JavaScript',0],['java','Java','Backend development',0],['spring','Spring Boot','Enterprise framework',0],['node','Node.js','Runtime environment',0],['sql','SQL','Database management',0],['figma','Figma','UI/UX design',1],['xd','Adobe XD','Prototyping tool',1],['photoshop','Photoshop','Image editing',1],['illustrator','Illustrator','Vector graphics',1],['premiere','Premiere Pro','Video editing',1],['git','Git','Version control',2],['jira','Jira','Project management',2],['postman','Postman','API testing',2],['matlab','MATLAB','Data analysis',2]];
const PR=[['PlazaPalooza','Led the front-end team for an AI-driven board game, designing a high-performance UI with Angular & TypeScript. Implemented state management, optimized API handling, and applied UX design principles for an engaging experience. Ensured scalability with a modular architecture.',['Angular','TypeScript','RxJS','State Management'],['High-performance UI','Scalable modular architecture','Optimized API handling'],'#12303F'],
 ['Detection of Bone Fracture using Image Processing','Built an AI-powered diagnostic system using MATLAB & machine learning for fracture detection. Achieved 85% accuracy, reducing manual analysis time by 60%, and enhanced computer vision techniques for improved anomaly recognition.',['MATLAB','Machine Learning','Image Processing','Computer Vision'],['85% accuracy','60% time reduction','Enhanced anomaly recognition'],'#0D2436'],
 ['Integrated Soldier Security System','Developed a wearable IoT device for real-time tracking of soldiers\' vitals, location, and field visuals. Implemented live satellite data streaming and a low-latency communication system for mission-critical updates.',['IoT','Real-time Tracking','Satellite Communication','Low-latency Systems'],['Real-time vitals tracking','Live satellite data streaming','Mission-critical communication'],'#1B2620'],
 ['Biometric Attendance using Cloud','Created a cloud-based biometric authentication system with fingerprint & facial recognition for secure workforce management. Built using Raspberry Pi & AWS, ensuring scalability & real-time data security.',['Raspberry Pi','AWS','Biometric Authentication','Cloud Computing'],['Fingerprint & facial recognition','Scalable cloud architecture','Real-time data security'],'#26203A'],
 ['E-Kart','Developed an Angular-based e-commerce platform with secure transactions and an intuitive user experience, featuring a responsive UI, AuthGuard enforcement for robust security, and integrated seller management tools using Angular, TypeScript, Node.js, and SQL.',['Angular','TypeScript','Node.js','SQL','AuthGuard'],['Secure transactions','Responsive UI','Integrated seller management'],'#3A2418']];
/* Skills: three constellations and a camera. Scrolling flies between them, then pulls back to show all 15. */
const POS=[[-.96,-.05],[-.5,-.8],[-.08,.26],[.24,.98],[.6,-.55],[.98,.35], [-.94,.6],[-.52,-.6],[0,.25],[.48,-.75],[.94,.45], [-.7,-.55],[.18,-.8],[.72,.2],[-.2,.8]];
const EDGE=[[0,1],[1,2],[2,3],[2,4],[4,5], [6,7],[7,8],[8,9],[9,10], [11,12],[12,13],[13,14],[14,11]],GC=[[0,0],[1.32,.75],[.06,1.5]],GN=['Engineering','Design tools','Other'],HOLD=[.08,.4,.7,.98];
$('nodes').innerHTML=SK2.map(([f,n])=>`<button aria-label="${n}"><span><img src="${BASE+'img/logos/'+f+'.webp'}" alt=""></span><b>${n}</b></button>`).join('');
$('filt').innerHTML=[...GN,'All'].map((n,i)=>`<button aria-pressed="${!i}">${n}</button>`).join('');
const nodes=all('#nodes button'),kin=SK2.map(([,n],i)=>SK2.map(([,m],j)=>j).filter(j=>j!==i&&PR.some(p=>p[2].includes(n)&&p[2].includes(SK2[j][1]))));
let pick=-1,pickT=0,auto=true,autoT=0,grp=0,dc=0,arrive=[0,0,0];
function skill(i,ms=performance.now()){if(i===pick)return;pick=i;pickT=ms;const[,n,d]=SK2[i],u=PR.map((p,k)=>[p,k]).filter(([p])=>p[2].includes(n));nodes.forEach((b,k)=>{b.classList.toggle('cur',k===i);b.classList.toggle('kin',kin[i].includes(k))});$('skline').innerHTML=`<b>${n}</b><span>${d}</span>${u.length?`<span>Used in ${u.map(([p,k])=>`<a href="#" data-p="${k}">${p[0].split(' using')[0]}</a>`).join(' and ')}</span>`:''}`}
nodes.forEach((b,i)=>{b.onpointerenter=b.onfocus=b.onclick=()=>{auto=false;if(i!==pick)FX.tap(i);skill(i)}});
const flyTo=g=>{const e=$('skills');page.scrollTo({top:page.scrollTop+rel(e)+HOLD[g]*(e.offsetHeight-H),behavior:still?'instant':'smooth'})};
all('#filt button').forEach((b,i)=>b.onclick=()=>{FX.tap(i);flyTo(i)});
function dome(ms){const e=$('skills'),y=rel(e);if(y>H||y<-e.offsetHeight)return;
  const p=clamp(-y/(e.offsetHeight-H)),want=io(seg(p,.2,.32))+io(seg(p,.52,.62))+io(seg(p,.82,.94));dc+=(want-dc)*(still?1:.16);
  const g=Math.round(want);if(g!==grp){grp=g;auto=true;autoT=ms;all('#filt button').forEach((b,i)=>b.setAttribute('aria-pressed',i===g))}
  const hd=$('dhead'),top=hd.offsetTop+hd.offsetHeight,bot=$('skline').offsetTop,mid=(top+bot)/2-(small?8:4),gx=small?W*.385:Math.min(W*.335,470),gy=Math.min((bot-top)/2-(small?58:84),230);
  const full=seg(dc,2.05,2.95),K=GC.map(c=>[c[0]*W,c[1]*H,1]),dz=Math.min(dc,2),a=Math.min(1,Math.floor(dz)),k=dz-a,C=K[a].map((v,i)=>v+(K[a+1][i]-v)*k),dip=1-.28*Math.sin(Math.PI*k),Z=C[2]*dip;
  const cell=G=>small?[w*.64,top+(bot-top)*(G+.5)/3+4,w*.27,(bot-top)*.105]:[w/2+(G-1)*Math.min(w*.3,400),mid+18,Math.min(w*.115,150),gy*.62];
  const[x,w,h]=fit($('chart'));x.fillStyle='#E6E8EB';for(const[u,v,q,f]of ST){const X=((u*w-C[0]*.13*q-ms*.003*(still?0:1))%w+w)%w,Y=((v*h-C[1]*.13*q)%h+h)%h;x.globalAlpha=.2+.45*(.5+.5*Math.sin(ms/(600+f*150)+f*9))**2;x.beginPath();x.arc(X,Y,q*.95,0,7);x.fill()}x.globalAlpha=1;
  const at=SK2.map((q,i)=>{const G=q[3],d=1+((i*37)%7-3)*.018,wob=still?0:1,c=cell(G),A=[w/2+((GC[G][0]*W+POS[i][0]*gx+Math.sin(ms/1700+i*2)*6*wob)-C[0])*Z*d,mid+((GC[G][1]*H+POS[i][1]*gy+Math.cos(ms/1500+i*1.7)*6*wob)-C[1])*Z*d],B=[c[0]+POS[i][0]*c[2]+Math.sin(ms/1700+i*2)*2*wob,c[1]+POS[i][1]*c[3]+Math.cos(ms/1500+i*1.7)*2*wob];return[A[0]+(B[0]-A[0])*full,A[1]+(B[1]-A[1])*full]});
  const vis=Y=>seg(Y,top-34,top+(small?6:14));
  const near=[0,1,2].map(G=>still?1:seg(1-Math.abs(dc-G),.55,1)),seen=y<H*.35;arrive=arrive.map((v,G)=>seen&&(near[G]>.2||full>.2)?Math.min(1,v+.022):v);if(still)arrive=[1,1,1];
  EDGE.forEach(([i,j],n)=>{const G=SK2[i][3],first=G===0?0:G===1?5:9,cnt=[5,4,4][G],t=clamp(arrive[G]*(cnt+.6)-(n-first));if(!t)return;x.strokeStyle='#38BDF8';x.globalAlpha=.55*Math.min(vis(at[i][1]),vis(at[j][1]));x.lineWidth=1.6;x.beginPath();x.moveTo(...at[i]);x.lineTo(at[i][0]+(at[j][0]-at[i][0])*t,at[i][1]+(at[j][1]-at[i][1])*t);x.stroke()});
  if(pick>=0&&kin[pick].length){const t=still?1:out(seg(ms-pickT,0,600));x.strokeStyle='#F97316';x.globalAlpha=.95;x.lineWidth=2.4;x.setLineDash([2,8]);x.lineCap='round';x.lineDashOffset=still?0:-ms/40;for(const j of kin[pick]){const[A1,B1]=[at[pick],at[j]],mx=(A1[0]+B1[0])/2+(B1[1]-A1[1])*.16,my=(A1[1]+B1[1])/2-(B1[0]-A1[0])*.16;x.beginPath();for(let i=0;i<=24;i++){const v=i/24*t,z=1-v;x.lineTo(z*z*A1[0]+2*z*v*mx+v*v*B1[0],z*z*A1[1]+2*z*v*my+v*v*B1[1])}x.stroke()}x.setLineDash([])}
  x.globalAlpha=full;x.fillStyle='#9AA0AA';x.textAlign='center';x.font=`500 ${small?15:19}px "Space Grotesk",sans-serif`;if(full){if(small)x.textAlign='left';GN.forEach((n,G)=>{const c=cell(G);small?x.fillText(n,22,c[1]+5):x.fillText(n,c[0],c[1]-c[3]-56)})}x.globalAlpha=1;
  const sz=(small?1:Math.min(1.05,Z+.02))*(1-full*(small?.4:.38));nodes.forEach((b,i)=>{const G=SK2[i][3],first=[0,6,11][G],pop=still?1:out(clamp(arrive[G]*3.2-(i-first)*.3)),X=at[i][0],Y=at[i][1],off=X<-90||X>w+90||Y<-90||Y>h+90;b.style.transform=`translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) scale(${(sz*pop).toFixed(3)})`;const o=vis(Y);b.style.opacity=o;b.style.visibility=off||pop<.02||o<.05?'hidden':'visible';b.lastChild.style.opacity=1-full});
  if(auto&&!still&&seen&&ms-autoT>1250){autoT=ms;const[f,n]=grp<3?[[0,6,11][grp],[6,5,4][grp]]:[0,15];skill(pick<f||pick>=f+n?f:f+(pick-f+1)%n,ms)}else if(still&&pick<0)skill(0)}
$('skline').onclick=e=>{const p=e.target.dataset.p;if(p!==undefined){e.preventDefault();const c=[...$('stack').children];let y=0;for(let i=0;i<+p;i++)y+=c[i].offsetHeight+parseFloat(getComputedStyle(c[i]).marginBottom);page.scrollTo({top:page.scrollTop+rel($('stack'))+y-(small?70:84),behavior:still?'instant':'smooth'})}};
/* Projects */
$('stack').innerHTML=PR.map(([n,d,t,a,c],i)=>`<article class="proj" style="--n:${i};--c:${c}"><div class="art"><svg viewBox="0 0 480 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg></div><div class="tx"><h3>${n}</h3><p>${d}</p><p class="tags">${t.join(' · ')}</p><button class="btn" aria-expanded="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>View details</span></button><div class="more"><ul>${a.map(x=>`<li><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M4 12.500l5.500 5.500L20 6.500"/></svg>${x}</li>`).join('')}</ul></div></div></article>`).join('');
all('.proj .btn').forEach(b=>b.onclick=()=>{const o=b.nextElementSibling.classList.toggle('open');FX.fold(1);b.setAttribute('aria-expanded',o);b.lastElementChild.textContent=o?'Hide details':'View details'});
const ART=[
 svg=>{const X=(i,j)=>240+(i-j)*37,Y=(i,j)=>96+(i+j)*21,q=[];for(let i=0;i<6;i++)for(let j=0;j<6;j++){const e=i%5===0||j%5===0;q.push(`<path data-t="${i}-${j}" d="M${X(i,j)} ${Y(i,j)-20}l36 20.500-36 20.500-36-20.500z" fill="${e?'#2F6480':(i+j)%2?'#1A4155':'#1E4A61'}"/>`)}
  const pw=(c,d)=>`<g><ellipse rx="15" ry="8" fill="#0008"/><g><path d="M-13-3C-13 4 13 4 13-3L7-26H-7z" fill="${c}"/><circle cy="-33" r="11" fill="${d}"/></g></g>`;
  svg.innerHTML='<path d="M240 305l222-126v14L240 320 18 193v-14z" fill="#0B1F2A"/>'+q.join('')+pw('#EA580C','#FB8A3C')+pw('#0EA5E9','#7DD3FC');
  const ring=[];for(let k=0;k<5;k++)ring.push([k,0]);for(let k=0;k<5;k++)ring.push([5,k]);for(let k=5;k>0;k--)ring.push([k,5]);for(let k=5;k>0;k--)ring.push([0,k]);const[a,b]=all('g[]'.replace('[]',''),svg).filter(g=>g.parentNode===svg);let was;
  return T=>{[[a,0],[b,10]].forEach(([g,o])=>{const s=T/620+o,n=Math.floor(s),v=io(clamp((s-n)*1.45)),[p,r]=[ring[n%20],ring[(n+1)%20]],i=p[0]+(r[0]-p[0])*v,j=p[1]+(r[1]-p[1])*v;g.setAttribute('transform',`translate(${X(i,j)} ${Y(i,j)})`);g.lastElementChild.setAttribute('transform',`translate(0 ${-Math.sin(Math.PI*v)*34})`);if(!o){const t=svg.querySelector(`[data-t="${p}"]`.replace(',','-'));if(t!==was){was&&was.setAttribute('fill','#2F6480');t.setAttribute('fill','#F97316');was=t}}})}},
 svg=>{svg.innerHTML=`<defs><clipPath id="sc"><rect id="scr" width="480" height="0"/></clipPath></defs><g stroke="#38BDF81c">${[1,2,3,4,5,6,7].map(k=>`<path d="M${k*60} 0V400M0 ${k*50}H480"/>`).join('')}</g><g transform="rotate(24 240 200)" fill="#5E7F96"><path id="bn" d="M206 60C178 30 214 4 240 30C266 4 302 30 274 60C262 90 262 120 262 200S262 310 274 340C302 370 266 396 240 370C214 396 178 370 206 340C218 310 218 280 218 200S218 90 206 60Z"/><path d="M232 78V322" stroke="#7C9DB3" stroke-width="7" stroke-linecap="round"/></g><g clip-path="url(#sc)"><path d="M206 190l16 13 8-16 15 22 11-14 22 19" fill="none" stroke="#0D2436" stroke-width="7" stroke-linejoin="round"/><path d="M206 190l16 13 8-16 15 22 11-14 22 19" fill="none" stroke="#F97316" stroke-width="3.500" stroke-linejoin="round"/></g><g id="bx" fill="none" stroke="#F97316" stroke-width="3"><path d="M172 170V148H194M290 148H312V170M312 236V258H290M194 258H172V236"/></g><path id="sl" d="M0 0H480" stroke="#7DD3FC" stroke-width="3"/>`;const g=i=>svg.querySelector('#'+i);
  return T=>{const v=(T%5200)/5200,y=seg(v,0,.55)*430-10;g('sl').setAttribute('transform',`translate(0 ${y})`);g('scr').setAttribute('height',Math.max(0,y));const b=seg(v,.36,.46)*(1-seg(v,.94,1));g('bx').setAttribute('opacity',b);g('bx').setAttribute('transform',`translate(242 203) scale(${1.5-.5*out(seg(v,.36,.5))}) translate(-242 -203)`)}},
 svg=>{svg.innerHTML=`<g id="rs" fill="none" stroke="#F97316" stroke-width="2.500"><circle/><circle/><circle/></g><g transform="translate(330 40) scale(3.600)" fill="none" stroke="#E6E8EB" stroke-width=".85" stroke-linejoin="round"><path d="M12 8.500l3.500 3.500-3.500 3.500L8.500 12zM2 9.700h5v4.600H2zM17 9.700h5v4.600h-5zM7 12h1.500M15.500 12H17"/></g><path id="lk" d="M212 196L354 104" stroke="#38BDF8" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/><path d="M112 178h112l10-60H102zM112 322h112l10 60H102z" fill="#2E4238"/><rect x="78" y="164" width="180" height="172" rx="34" fill="#0B0D10" stroke="#4A6356" stroke-width="7"/><path id="ec" fill="none" stroke="#6EE7A8" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle id="ht" r="6" fill="#fff"/>`;const c=all('circle',svg.querySelector('#rs')),e=svg.querySelector('#ec'),h=svg.querySelector('#ht'),l=svg.querySelector('#lk'),f=u=>{u=((u%1)+1)%1;return u<.4||u>.68?0:u<.46?-9*Math.sin((u-.4)/.06*Math.PI):u<.5?0:u<.54?-48*(u-.5)/.04:u<.6?-48+72*(u-.54)/.06:24-24*(u-.6)/.08};
  return T=>{c.forEach((k,i)=>{const v=(T/2600+i/3)%1;k.setAttribute('cx',168);k.setAttribute('cy',250);k.setAttribute('r',108+v*190);k.setAttribute('opacity',(1-v)*.75)});let d='';const w=T%2600/2600;for(let i=0;i<=70;i++){const x=i/70;if(x>w)break;d+=`${d?'L':'M'}${(98+x*140).toFixed(1)} ${(252+f(x*2)).toFixed(1)}`}e.setAttribute('d',d||'M98 252');h.setAttribute('cx',98+w*140);h.setAttribute('cy',252+f(w*2));l.setAttribute('stroke-dashoffset',-T/28)}},
 svg=>{const A2=[18,38,58,78,98,118],p=A2.map((r,i)=>`M${240-r} ${206+r*.9+i*5}V200A${r} ${r*1.05} 0 0 1 ${240+r} 200V${188+r*.7+i*7}`).join('');svg.innerHTML=`<defs><clipPath id="fc"><rect id="fr" width="480" height="0"/></clipPath></defs><g fill="none" stroke-width="9" stroke-linecap="round"><path d="${p}" stroke="#4B4170"/><path d="${p}" stroke="#A78BFA" clip-path="url(#fc)" id="fp"/></g><g fill="none" stroke="#E6E8EB" stroke-width="4" stroke-linecap="round"><path d="M88 96V56H128M352 56H392V96M392 316V356H352M128 356H88V316"/></g><path id="fl" d="M88 0H392" stroke="#F97316" stroke-width="4"/><g id="ok"><circle cx="240" cy="206" r="58" fill="#F97316"/><path d="M212 207l20 20 37-41" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>`;const g=i=>svg.querySelector('#'+i);
  return T=>{const v=(T%4600)/4600,y=60+seg(v,0,.5)*292,o=out(seg(v,.54,.64))*(1-seg(v,.94,1));g('fr').setAttribute('height',y);g('fl').setAttribute('transform',`translate(0 ${y})`);g('fl').setAttribute('opacity',1-seg(v,.5,.55));g('ok').setAttribute('opacity',o);g('ok').setAttribute('transform',`translate(240 206) scale(${.5+.5*o}) translate(-240 -206)`)}},
 svg=>{const bx=(c,d,e)=>`<g><path d="M0-26L30-12V20L0 34-30 20V-12z" fill="${c}"/><path d="M0-26L30-12 0 2-30-12z" fill="${d}"/><path d="M0 2L30-12V20L0 34z" fill="${e}"/></g>`;svg.innerHTML=`<g id="its">${bx('#C2571C','#FB8A3C','#94410F')}${bx('#2485B3','#7DD3FC','#1B6A90')}${bx('#CFD5DB','#FFF','#A3ACB5')}</g><g id="ct"><path d="M150 196H372L346 296H172z" fill="#3A2418" fill-opacity=".72"/><g fill="none" stroke="#E6E8EB" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M88 160H136L172 296H346L372 196H146M172 296L160 326H352"/><path d="M206 200L216 292M260 200V292M314 200L304 292M156 244H358" stroke-width="3.500"/></g><circle cx="190" cy="350" r="15" fill="#E6E8EB"/><circle cx="324" cy="350" r="15" fill="#E6E8EB"/></g>`;const I=[...svg.querySelector('#its').children],P2=[[212,250],[264,242],[312,250]];
  return T=>{const v=(T%5400)/5400,go=seg(v,.72,.94);svg.querySelector('#ct').setAttribute('transform',`translate(${go*go*460} 0)`);I.forEach((g,i)=>{const s=seg(v,.06+i*.17,.2+i*.17),y=s<.75?-60+(P2[i][1]+60)*(s/.75)**2:P2[i][1]-Math.sin((s-.75)/.25*Math.PI)*12;g.setAttribute('transform',`translate(${P2[i][0]+go*go*460} ${y})`)})}}
].map((f,i)=>{const v=$('stack').children[i].querySelector('.art svg');return{v,f:f(v)}});
const cards=[...$('stack').children];
function pile(){cards.forEach((c,i)=>{if(small)c.style.setProperty('--top',Math.min(74+i*5,H-c.offsetHeight-12)+'px');const n=cards[i+1];let k=0;if(n&&!still){const a=c.offsetTop,b=n.offsetTop;k=clamp(1-(b-a-20)/(c.offsetHeight*.85))}c.style.transform=k>.002?`scale(${(1-k*.07).toFixed(4)})`:'none';c.style.setProperty('--dim',(k*.6).toFixed(3))})}
function arts(ms){pile();for(const a of ART){const y=rel(a.v);if(y<H&&y>-a.v.clientHeight)a.f(still?2900:ms)}}
/* Languages: the same phrase in all three. Edit or add rows here. */
const SAY=[['Hello','Hallo','வணக்கம்'],['Good morning','Guten Morgen','காலை வணக்கம்'],['How are you?','Wie geht’s?','எப்படி இருக்கீங்க?'],['Have a good flight','Guten Flug','பயணம் இனிதாகட்டும்'],['Thank you','Danke','நன்றி'],['See you soon','Bis bald','மீண்டும் சந்திப்போம்']];
let sayN=0,sayT=0,sayOn=true;
function sayNext(){sayN=(sayN+1)%SAY.length;all('#langs .hi span').forEach((e,i)=>{const set=()=>{e.textContent=SAY[sayN][i]};if(still)return set();
  e.animate([{transform:'none',opacity:1},{transform:'translateY(-70%)',opacity:0}],{duration:120,delay:i*45,easing:'ease-in',fill:'forwards'}).onfinish=a=>{set();a.target.cancel();e.animate([{transform:'translateY(75%)',opacity:0},{transform:'none',opacity:1}],{duration:300,easing:'cubic-bezier(.16,1,.3,1)'})}})}
function talk(ms){const y=rel($('langs'));if(still||!sayOn||y>H*.85||y<-$('langs').offsetHeight){sayT=ms;return}if(ms-sayT>1500){sayT=ms;sayNext()}}
$('say').onclick=()=>{if(still)return sayNext();sayOn=!sayOn;$('say').textContent=sayOn?'Pause':'Play';if(sayOn)sayNext()};

$('langs').innerHTML=[['en','English',5],['de','German',2],['ta','Tamil',6]].map(([l,n,k],i)=>`<div style="--n:${i}"><span class="hi" lang="${l}"><span>${SAY[0][i]}</span></span><h3>${n}, ${['A1','A2','B1','B2','C1','C2'][k-1]}</h3><ol aria-hidden="true">${['A1','A2','B1','B2','C1','C2'].map((c,j)=>`<li class="${j<k?'y':''} ${j===k-1?'top':''}" style="--k:${j}">${c}</li>`).join('')}</ol></div>`).join('');
$('ways').innerHTML=[['paper','jaghan2001@gmail.com','mailto:jaghan2001@gmail.com'],['globe','LinkedIn','https://www.linkedin.com/in/jaghanvishwanathan'],['resume','Download resume','https://jaghan.com/assets/jaghanvishwanathana.pdf']].map(([i,n,h])=>`<a class="ln" href="${h}" target="_blank" rel="noopener">${ic(i)}${n}</a>`).join('');
$('send').insertAdjacentHTML('beforeend',ic('paper'));$('old').innerHTML=ic('legacy')+'<a href="/legacy/index.html" target="_blank" rel="noopener">Legacy website: visit my previous portfolio design</a>';
/* The sheet: four facets, four stages. Each finished field folds it one step further. */
const FOLD=[ // left half, right half, left flap, right flap
 [[[110,120],[200,30],[200,310],[110,310]],[[290,120],[200,30],[200,310],[290,310]],[[110,120],[200,30],[110,30]],[[290,120],[200,30],[290,30]]],
 [[[110,120],[200,30],[200,310],[110,310]],[[290,120],[200,30],[200,310],[290,310]],[[110,120],[200,30],[196,120]],[[290,120],[200,30],[204,120]]],
 [[[146,186],[200,30],[200,310],[132,310]],[[254,186],[200,30],[200,310],[268,310]],[[146,186],[200,30],[197,262]],[[254,186],[200,30],[203,262]]],
 [[[52,160],[356,34],[168,206],[110,184]],[[222,304],[356,34],[186,214],[204,260]],[[168,206],[356,34],[174,268]],[[186,214],[356,34],[174,268]]]];
const flds=['c-name','c-email','c-msg'].map($),okF=[v=>v.trim().length>1,v=>/^\S+@\S+\.\S+$/.test(v.trim()),v=>v.trim().length>1];
let fold=0,flight=null,drop=0;
$('paper').innerHTML=['#F2F5F8','#DDE4EA','#C2CDD7','#B2BFCB'].map(c=>`<polygon fill="${c}" stroke="#8796A5" stroke-width="1.200" stroke-linejoin="round"/>`).join('')+'<g id="ink"><text x="200" y="158"></text><text x="200" y="158"></text><path d="M126 200h148M126 222h148M126 244h148M126 266h96" pathLength="1" fill="none" stroke="#5B6B7C" stroke-width="3" stroke-dasharray="1"/></g>';
const fac=all('polygon',$('paper'));
let was='';function label(v){if(v===was)return;was=v;const[a,b]=$('ink').children,w=v.split(/\s+/);let best=[v,''],m=v.length;for(let i=1;i<w.length;i++){const p=[w.slice(0,i).join(' '),w.slice(i).join(' ')],l=Math.max(p[0].length,p[1].length);if(l<m){m=l;best=p}}
  a.textContent=best[0];b.textContent=best[1];a.style.fontSize=b.style.fontSize='23px';const L=Math.max(a.getComputedTextLength(),b.getComputedTextLength(),1),z=Math.min(23,23*150/L);a.style.fontSize=b.style.fontSize=z+'px';a.setAttribute('y',best[1]?162-z*.55:160);b.setAttribute('y',162+z*.55)}
let folded=0;
function paper(ms){const d=$('desk'),y=rel(d);if(y>H&&!flight||rel($('contact'))+$('contact').offsetHeight<0)return;if(!still)sky(ms,$('cstars'),0);
  const n=flight?3:okF.reduce((a,f,i)=>a+(f(flds[i].value)?1:0),0);if(n!==folded){if(n>folded||n<folded&&!flight&&drop>-50)FX.fold(n);folded=n}fold+=(n-fold)*(still?1:.085);if(Math.abs(n-fold)<.002)fold=n;
  const a=Math.min(2,Math.floor(fold)),k=io(fold-a);fac.forEach((p,i)=>p.setAttribute('points',FOLD[a][i].map((v,j)=>{const q=FOLD[a+1][i][j];return(v[0]+(q[0]-v[0])*k).toFixed(1)+','+(v[1]+(q[1]-v[1])*k).toFixed(1)}).join(' ')));
  $('ink').setAttribute('opacity',clamp(1.7-fold));label(flds[0].value.trim());$('ink').lastChild.setAttribute('stroke-dashoffset',1-clamp(flds[2].value.length/70));
  const w=still?0:1,g=$('paper');drop+=(0-drop)*.07;
  if(!flight){g.setAttribute('transform',`translate(0 ${(Math.sin(ms/900)*7*w+drop).toFixed(2)}) rotate(${(Math.sin(ms/1300)*2.4*w-6*(1-seg(fold,2,3))).toFixed(2)} 200 170)`);g.setAttribute('opacity',1);return}
  const f=flight,t=(ms-f.t0)/2700;if(t>=1){flight=null;f.done();return}const v=t<.12?-.02*Math.sin(t/.12*Math.PI):io(seg(t,.12,1)),L=f.len,p=f.path.getPointAtLength(Math.max(0,v)*L),p2=f.path.getPointAtLength(Math.min(L,Math.max(0,v)*L+3)),an=v<=0?-23:Math.atan2(p2.y-p.y,p2.x-p.x)*180/Math.PI,sc=f.s*(1-.45*v);
  f.pl.setAttribute('transform',`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(an+23).toFixed(1)}) scale(${sc.toFixed(3)}) translate(-205 -170)`);f.mask.setAttribute('stroke-dashoffset',1-Math.max(0,v));f.line.setAttribute('opacity',1-seg(t,.86,1))}
function launch(done){FX.whoosh();const c=$('contact').getBoundingClientRect(),z=c.width/$('contact').offsetWidth,d=$('desk').getBoundingClientRect(),W2=$('contact').offsetWidth,x=(d.left-c.left+d.width/2)/z,y=(d.top-c.top+d.height/2)/z,s0=Math.min(d.width/z/400,d.height/z/340),r=small?64:110,X=Math.min(W2*.62,x+(small?70:330));
  const D=`M${x} ${y}C${x+r} ${y-r*.5} ${X-r*.3} ${y+r*1.1} ${X+r*.3} ${y+r*.2}C${X+r*1.3} ${y-r*1.2} ${X-r*.9} ${y-r*1.7} ${X-r*.5} ${y-r*.3}C${X-r*.1} ${y+r*.9} ${W2*.86} ${y+r*.2} ${W2+160} ${y-r*(small?2.6:3.2)}`,T=$('trail');
  T.innerHTML=`<defs><mask id="tm" maskUnits="userSpaceOnUse" x="-200" y="-400" width="${W2+600}" height="${$('contact').offsetHeight+800}"><path d="${D}" pathLength="1" fill="none" stroke="#fff" stroke-width="14" stroke-dasharray="1" stroke-dashoffset="1"/></mask></defs><path d="${D}" mask="url(#tm)" fill="none" stroke="#F97316" stroke-width="3" stroke-dasharray="3 12" stroke-linecap="round"/>`+`<g>${$('paper').innerHTML.replace(/<g id="ink".*$/s,'')}</g>`;
  $('paper').setAttribute('opacity',0);const path=T.children[1];flight={t0:performance.now(),path,len:path.getTotalLength(),line:path,mask:T.querySelector('mask path'),pl:T.lastElementChild,s:s0,done:()=>{T.innerHTML='';fold=folded=0;FX.sent();drop=-420;done()}}}
flds.forEach(f=>f.addEventListener('input',()=>{if(!flight)$('msg').textContent=''}));
$('mail').onsubmit=e=>{e.preventDefault();if(flight)return;const m=$('msg'),bad=okF.findIndex((f,i)=>!f(flds[i].value));if(bad>=0){m.textContent=bad===1&&flds[1].value.trim()?'That email address looks incomplete.':'Please fill in every field.';flds[bad].focus();return}
  const b=$('send').firstChild,idle=t=>{m.textContent=t;b.textContent='Send message';$('send').disabled=false};let note='Message sent.';const done=()=>idle(note);
  m.textContent='';document.activeElement.blur();b.textContent='On its way…';$('send').disabled=true;
  // onSend does the real sending. The plane only leaves once it has worked.
  Promise.resolve().then(()=>{if(!onSend)throw 0;return onSend({name:flds[0].value.trim(),email:flds[1].value.trim(),message:flds[2].value.trim()})}).then(t=>{if(dead)return;if(typeof t==='string')note=t;if(still){$('mail').reset();return done()}
    const go=()=>{if(dead)return;if(fold<2.97)return requestAnimationFrame(go);launch(done);$('mail').reset()};go()},()=>idle('That didn’t go through. Please try again, or use the email address on this page.'))};

/* Ending */
const DEST=[['MY WORK','Experience, skills, projects',1],['ROCKETREALM','Aviation photography',2],['SAY HELLO','Email, LinkedIn or a message',3]],scs=all('.sc');
{let s='';const f=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v)};for(let r=0;r<17;r++){let x=40+f(r)*26;const y=150+r*r*.62+r*5,h=2+r*.18;while(x<262){const w=6+f(x*r+1)*30;s+=`<rect class="${f(x+r)>.8?'twk':''}" x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(1)}" rx="1.500" fill="${['#FFD79A','#FFD79A','#7DD3FC','#F97316','#E6E8EB'][Math.floor(f(x*3+r)*5)]}"/>`;x+=w+7+f(x)*20}}$('city').insertAdjacentHTML('beforeend',s)}
$('board').innerHTML=DEST.map(([n,d])=>`<button aria-label="${n.toLowerCase()}: ${d}"><span class="cells" aria-hidden="true">${[...n.padEnd(11)].map(c=>`<i data-c="${c}">${c}</i>`).join('')}</span><small>${d}</small><svg class="ic go" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button>`).join('');
const rows=all('#board button'),GL='ABCDEFGHIKLMNOPRSTUVWY';let cur=0,swap=0;
function flip(row,delay=0){if(still)return;all('i',row).forEach((c,i)=>{clearInterval(c._t);const end=performance.now()+delay+160+i*55;c._t=setInterval(()=>{const n=performance.now();if(n>=end){c.textContent=c.dataset.c;c.classList.remove('f');clearInterval(c._t)}else if(n>end-420-i*8){c.textContent=GL[Math.random()*GL.length|0];if(c.dataset.c!==' ')FX.flip();c.classList.add('f')}else{c.textContent=' '}},45)})}
function scene(n){if(n===cur)return;cur=n;const sh=$('shade');clearTimeout(swap);const set=()=>scs.forEach((s,i)=>s.classList.toggle('on',i===n));if(still)return set();sh.classList.add('down');FX.shade();swap=setTimeout(()=>{set();sh.classList.remove('down')},360)}
rows.forEach((b,i)=>{const pick=()=>{if(cur!==DEST[i][2]){scene(DEST[i][2]);flip(b)}rows.forEach(r=>r.classList.toggle('cur',r===b))};b.onpointerenter=pick;b.onfocus=pick;b.onclick=()=>{pick();setTimeout(()=>i===1?window.open('https://rocketrealm.jaghan.com','_blank','noopener'):go('work',i===2?'contact':''),still?0:620)}});

/* ── Running it ───────────────────────────────────────────────── */
const seen=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('in')}),{rootMargin:'0px 0px -14% 0px'});
function start(){all('.see,#name,#tag').forEach(e=>{seen.unobserve(e);e.classList.remove('in')});page.scrollTop=0;t0=performance.now();void root.offsetWidth;
  if(still)all('.see,#name,#tag').forEach(e=>e.classList.add('in'));else{all('#v-'+view+' .see').forEach(e=>seen.observe(e));requestAnimationFrame(()=>{if(hold)return;$('name').classList.add('in');$('tag').classList.add('in')})}
  if(gateTab)gateOpen();else{hold=false;lock(false);$('gate').className=''}
  $('nav').classList.remove('open');$('burger').setAttribute('aria-expanded',false);JOBS.forEach(o=>{o.p=0;o.last=0});arrive=[0,0,0];dc=0;auto=true;cam=[30,30];zoom=1;city=from='Frankfurt';zt=performance.now();
  cur=0;scs.forEach((s,i)=>s.classList.toggle('on',!i));$('shade').classList.remove('down');rows.forEach((r,i)=>{r.classList.remove('cur');})}
const to=(e,pad=0)=>{page.scrollTo({top:page.scrollTop+rel(e)-pad,behavior:still?'instant':'smooth'})};
/* Boarding: a window with its shade down. One tap lifts it, unlocks sound and flies through the glass to the landing page. */
let gateTab=true,hold=false,gz=[0,0,1],gT=0,gS=0,gF=1;
/* The void: stars streaming slowly outwards, and a few long wires adrift at different depths, fading off into the dark.
   On the tap the wires settle into a tunnel of even rings, and the tunnel rushes past as you fly through. */
const gr=(i,k)=>{const v=Math.sin((i+1)*k)*43758.5453;return v-Math.floor(v)},DUST=Array.from({length:420},(_,i)=>[gr(i,12.99)*Math.PI*2,.1+gr(i,78.23)*.95,gr(i,3.71)]);
const STR=[ // angle, distance from the middle, depth (0 far, 1 near), where it loops, loop size
 [.22,-.40,.95,.24,.085],[2.95,-.38,.72,.30,.10],[1.05,.33,.6,.34,.06],[-.32,.40,.85,.74,.07],[.12,.27,.42,.30,.05],[2.05,.30,.38,.66,.055],[-1.0,-.34,.3,.36,.045],[2.5,-.27,.2,.42,.04],[.62,-.22,.14,.68,.035]];
function gateWires(ms){const[cx,cy,k]=gz,M=168,tm=still?0:ms/1000,Q=Math.hypot(W,H),u=hold||still?0:clamp((ms-gT)/900),[c]=fit($('gc')),zz=gS&&!hold?1+(gF-1)*io(clamp((ms-gS)/1250)):1,hx=150*k,hy=220*k;
  c.save();c.translate(cx,cy);c.scale(zz,zz);c.translate(-cx,-cy);c.lineCap='round';c.lineJoin='round';
  c.save();const out2=new Path2D();out2.rect(-2e4,-2e4,4e4,4e4);out2.roundRect(cx-hx,cy-hy,2*hx,2*hy,138*k);c.clip(out2,'evenodd');
  const rush=u*u*.5;c.strokeStyle='#E6E8EB';
  for(const[a,d,z0]of DUST){const z=1-((z0+tm*.022+rush)%1),R=d*Q*.2/(z+.08),x=cx+Math.cos(a)*R-px*14/(z+.25),y=cy+Math.sin(a)*R-py*10/(z+.25);if(x<-20||y<-20||x>W+20||y>H+20)continue;const f=Math.min(1,(1-z)*3.2)*(.34+.66*(1-z)),l=1+u*26*(1-z);c.globalAlpha=f;c.lineWidth=(.9+1.9*(1-z)**2)/Math.sqrt(zz);c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l*.6+.1,y+Math.sin(a)*l*.6);c.stroke()}
  c.lineCap='butt';
  const ring=(n,a)=>{const g=1.13*1.235**n,X=Math.cos(a),Y=Math.sin(a);return[cx+hx*g*Math.sign(X)*Math.abs(X)**.72,cy+hy*g*Math.sign(Y)*Math.abs(Y)**.72]};
  const strand=(pt,n,v,w0,al,col,run)=>{const P=[];for(let i=0;i<=M;i++){const t=i/M,p=pt(t),a=t*Math.PI*2-Math.PI/2+n*.0,q=ring(n,a);P.push([p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v,p[2]+(1-p[2])*v,p[3]+(1-p[3])*v])}
    c.strokeStyle=col;const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];for(let i=1;i<M;i+=3){c.beginPath();let m=mid(P[i-1],P[i]);c.moveTo(m[0],m[1]);for(let j=i;j<Math.min(M,i+3);j++){m=mid(P[j],P[j+1]);c.quadraticCurveTo(P[j][0],P[j][1],m[0],m[1])}if(i+3>=M)c.lineTo(P[M][0],P[M][1]);const e=P[Math.min(M,i+1)],lit=run==null?0:Math.exp(-((((i/M-run+2.5)%1.5-1)/.035)**2))+.55*Math.exp(-((((i/M-run+2.5+.62)%1.5-1)/.03)**2));c.globalAlpha=Math.min(1,al*e[3]+lit*.75*Math.min(1,e[3]*1.6)*(1-v));c.lineWidth=w0*e[2]*(1+lit*.55*(1-v));if(e[3]>.02)c.stroke()}
    if(v>.5){c.globalAlpha=al*(v-.5)*2;c.lineWidth=w0;c.beginPath();const m=mid(P[0],P[1]);c.moveTo(P[M][0],P[M][1]);c.lineTo(m[0],m[1]);c.stroke()}};
  STR.forEach(([a0,off,d,u0,rl],s)=>{const sg=s%2?-1:1,dir=s%3===1?-1:1,go=tm*(.035+.075*d)*dir,ul=(([0.76,0.66,1.48,0.38,1.09,0.59,0.05,0.13,0.12][s]+go+.25)%1.5+1.5)%1.5-.25,a=a0+Math.sin(tm*.13+s)*.1,L=Q*(.72+.75*d),ca=Math.cos(a),sa=Math.sin(a),o=off+Math.sin(tm*.21+s*2)*.045,rr=rl*Q*(1+.2*Math.sin(tm*.4+s)),par=6+26*d,v=io(clamp(u*1.3-(1-d)*.22));
    strand(t=>{const f=clamp((t-ul)/.34+.5),ph=2*Math.PI*f*f*(3-2*f),al=(t-.5)*L+rr*Math.sin(ph),pe=sg*rr*(1-Math.cos(ph))+Math.sin(t*4.2+s*1.7-dir*tm*(.35+.5*d))*Q*.05*(.4+d),tw=Math.sin(t*5.5+s*2.3-dir*tm*.6);
      return[cx-sa*o*W+al*ca-pe*sa-px*par,cy+ca*o*H+al*sa+pe*ca-py*par,1+.45*tw,Math.sin(Math.PI*t)**(1.3-.8*d)*(.78+.22*tw)]},1+(s*5)%9,v,.8+2*d,.3+.52*d,'#E6E8EB',dir>0?(tm*(.1+.16*d)+s*.37)%1.5:1.5-(tm*(.1+.16*d)+s*.37)%1.5)});
  c.restore();
  // the orange one makes a single slow loop around the window
  const wob=q=>Math.sin(tm*.9+q)*9,bz=(a,b,e,f,t)=>{const n=1-t;return n*n*n*a+3*n*n*t*b+3*n*t*t*e+t*t*t*f},ox=hx*(small?1.27:1.36),oy=hy*1.17,tp=cy-oy;
  const oj=t=>{if(t<.3){const q=t/.3;return[bz(-W*.12,W*.12,cx-ox*1.5,cx,q)-px*10,bz(H*.86+wob(0)*3,H*.34+wob(1)*2,tp,tp,q)-py*8,1,1]}if(t>.7){const q=(t-.7)/.3;return[bz(cx,cx+ox*1.5,W*.86,W*1.12,q)-px*10,bz(tp,tp,H*.62+wob(2)*3,H*.2+wob(3)*3,q)-py*8,1,1]}
    const a=(t-.3)/.4*Math.PI*2-Math.PI/2,X=Math.cos(a),Y=Math.sin(a),b=Math.sin((t-.3)/.4*Math.PI);return[cx+(ox+wob(a)*b)*Math.sign(X)*Math.abs(X)**.92-px*10+Math.sin(a*2)*hx*.05*b,cy+(oy+wob(a+2)*b*.6)*Math.sign(Y)*Math.abs(Y)**.92-py*8,1,1]};strand(oj,0,io(clamp(u*1.25)),3,1,'#F97316');
  if(!still&&u<.3){const f=((tm*.125+.12)%1.12)-.06;if(f>0&&f<1){const p=oj(f),q=oj(Math.min(1,f+.006)),z=small?1.25:1.6;c.save();c.globalAlpha=1-u/.3;c.translate(p[0],p[1]);c.rotate(Math.atan2(q[1]-p[1],q[0]-p[0])+Math.PI/2);c.scale(z,z);c.translate(-12,-11);c.fillStyle='#fff';c.strokeStyle='#0B0D10';c.lineWidth=2.4;c.stroke(PL);c.fill(PL);c.restore()}}
  c.restore()}
function gateDraw(){const g=$('gate').firstChild,k=Math.min(H*.54/440,W*.6/300,1.35),cx=W/2,cy=H*.45,X=W*2,q='x="34" y="34" width="232" height="372" rx="108"';gz=[cx,cy,k];
  $('gate').lastChild.style.top=cy+220*k*1.17+(small?10:14)+'px';
  g.innerHTML=`<defs><clipPath id="gp"><rect ${q}/></clipPath></defs><g id="gzoom"><path fill="#0B0D10" fill-rule="evenodd" d="M${-X} ${-X}H${W+X}V${H+X}H${-X}Z M${cx-116*k} ${cy-78*k}V${cy+78*k}A${108*k} ${108*k} 0 0 0 ${cx-8*k} ${cy+186*k}H${cx+8*k}A${108*k} ${108*k} 0 0 0 ${cx+116*k} ${cy+78*k}V${cy-78*k}A${108*k} ${108*k} 0 0 0 ${cx+8*k} ${cy-186*k}H${cx-8*k}A${108*k} ${108*k} 0 0 0 ${cx-116*k} ${cy-78*k}Z"/><g transform="translate(${cx-150*k} ${cy-220*k}) scale(${k})"><g clip-path="url(#gp)"><g id="gshade"><rect x="34" y="34" width="232" height="372" fill="#D5DAE0"/><path d="M34 130H266M34 226H266M34 322H266" stroke="#C6CCD4" stroke-width="2"/><path d="M34 392H266" stroke="#AEB6C0" stroke-width="3"/><rect x="118" y="372" width="64" height="9" rx="4.500" fill="#9AA4B0"/></g></g><g fill="none"><rect x="7" y="7" width="286" height="426" rx="131" stroke="#20252E" stroke-width="14"/><rect x="20" y="20" width="260" height="400" rx="120" stroke="#343B47" stroke-width="13"/><rect x="30" y="30" width="240" height="380" rx="112" stroke="#171B22" stroke-width="9"/></g></g></g>`;gateWires(performance.now())}
const lock=v=>{document.documentElement.style.overflow=v?'hidden':'';root.classList.toggle('boarding',v)};
function gateOpen(){hold=true;lock(true);gS=0;fit($('earth'));$('me').style.transform='translate(-9999px,0)';gateDraw();const g=$('gate');g.getAnimations({subtree:true}).forEach(a=>a.id==='board'&&a.cancel());g.className='on';$('name').classList.remove('in');$('tag').classList.remove('in')}
$('gate').onclick=()=>{const g=$('gate');if(!hold)return;hold=false;lock(false);g.classList.add('go');const land=()=>{$('name').classList.add('in');$('tag').classList.add('in')};
  if(still){g.className='';t0=performance.now();return land()}
  t0=performance.now()+420;gT=performance.now();FX.shade();FX.welcome();setTimeout(land,1350);
  const sh=$('gshade');sh.style.animation='none';sh.animate([{transform:'none'},{transform:'translateY(-392px)'}],{duration:760,delay:260,easing:'cubic-bezier(.6,0,.2,1)',fill:'forwards'});
  gS=performance.now()+860;const z=$('gzoom'),far=Math.max(W/(2*96*gz[2]),H/(2*150*gz[2]))*1.5;gF=far;z.style.transformOrigin=`${gz[0]}px ${gz[1]}px`;
  z.animate([{transform:'scale(1)'},{transform:`scale(${far})`}],{duration:1250,delay:860,easing:'cubic-bezier(.65,0,.25,1)',fill:'forwards'}).onfinish=()=>{g.className=''}};
let busy=false;function go(v,at){const land=()=>{if(at)requestAnimationFrame(()=>{page.scrollTop+=rel($(at))})};if(v===view){$('nav').classList.remove('open');return at?to($(at)):to($('v-'+v))}if(still){show(v);return land()}if(busy)return;busy=true;const d=$('wipe').firstElementChild,o={duration:430,fill:'forwards',easing:'cubic-bezier(.6,0,.3,1)'};
  d.animate([{transform:'translateX(-115%)'},{transform:'none'}],o).onfinish=()=>{show(v);land();d.animate([{transform:'none'},{transform:'translateX(115%)'}],{...o,duration:480,delay:60}).onfinish=()=>{busy=false}}}
root.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(a){e.preventDefault();go(a.dataset.go,a.dataset.at)}});
$('wipe').firstElementChild.insertAdjacentHTML('beforeend',solid);
$('burger').onclick=()=>$('burger').setAttribute('aria-expanded',$('nav').classList.toggle('open'));all('#nav a').forEach((a,i)=>a.style.setProperty('--i',i));
const boardIn=new IntersectionObserver(e=>{if(e[0].isIntersecting&&view==='human')rows.forEach((r,i)=>flip(r,250+i*260))},{threshold:.3});boardIn.observe($('board'));
let first=true,lego=null;
const boarded=()=>{try{const b=sessionStorage.getItem('jg-boarded');sessionStorage.setItem('jg-boarded','1');return!!b}catch{return false}};
function show(v){gateTab=first&&v==='home'&&!still&&boarding!=='never'&&(boarding==='always'||!boarded());first=false;view=v; // boarding shows once per visit, and only when the visit starts on Home
  all('#nav a').forEach((a,i)=>a.classList.toggle('cur',i>0&&a.dataset.go===v&&!a.dataset.at));all('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));start();if(onNavigate)onNavigate(v);
  if(v==='human'&&!lego&&typeof initLego==='function')lego=initLego(root.querySelector('.lego'),{photos:BASE+'img/lego/',header:68})}
function layout(){const nw=root.clientWidth,nh=$('probe').offsetHeight;if(!nw||!nh||nw===W&&nh===H)return;W=nw;H=nh;small=matchMedia('(max-width:820px)').matches;if(gateTab&&hold)queueMicrotask(gateDraw)}
function setStill(v){still=v;if(v)gateTab=false;root.classList.toggle('still',v);$('say').textContent=v?'Next phrase':sayOn?'Pause':'Play';start()}
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!still){mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}},{signal});
let last=0;function loop(n){if(dead)return;const dt=Math.min(60,n-last);last=n;$('nav').classList.toggle('solid',page.scrollTop>40);if(view==='home'){if(hold)t0=n;if(gateTab&&$('gate').className&&!still)gateWires(n);hero(n-t0);story(n);if(rel($('paths'))<H)paths(dt)}else if(view==='work'){career(n);arts(n);talk(n);dome(n);paper(n)}else if(view==='human')human(n-t0);requestAnimationFrame(loop)}
$('me').src=BASE+'img/avatar.webp';
const ro=new ResizeObserver(layout);ro.observe(root);ro.observe($('probe'));layout();
const rm=matchMedia('(prefers-reduced-motion: reduce)');rm.addEventListener('change',()=>setStill(rm.matches),{signal});still=rm.matches;root.classList.toggle('still',still);if(still)$('say').textContent='Next phrase';
document.fonts.ready.then(()=>{if(dead)return;show(['home','work','human'].includes(first_)?first_:'home');FX.welcome();requestAnimationFrame(loop)});
return{
  go, // go('home' | 'work' | 'human', optional element id to scroll to, e.g. 'contact')
  get view(){return view},
  replay(){gateTab=view==='home'&&!still;start()}, // plays the boarding again, from Home
  destroy(){dead=true;ac.abort();for(const o of[ro,seen,boardIn])o.disconnect();clearTimeout(swap);all('#board i').forEach(c=>clearInterval(c._t));lego&&lego.destroy();FX.close();lock(false)}
};
}
