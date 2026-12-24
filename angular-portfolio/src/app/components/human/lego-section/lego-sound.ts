// @ts-nocheck
// The launch sound, from the approved design, which is plain JavaScript. Used by lego-scene.ts.
// The worker gets roar as an expression, not by name, because the production build renames functions.

/* A launch heard from a distance: deep rumble, a torn-air body, soft crackle in the peaks, an echo off the ground. */
function roar(sr){const n=Math.floor(sr*6),out=[new Float32Array(n),new Float32Array(n)],P=2*Math.PI/sr,mix=(t,K)=>{let i=1;while(i<K.length-1&&t>K[i][0])i++;const[a,x]=K[i-1],[b,y]=K[i],k=Math.min(1,Math.max(0,(t-a)/(b-a)));return x+(y-x)*k*k*(3-2*k)};
  const ENV=[[0,0],[.4,.2],[1.15,1],[1.75,.95],[2.8,.45],[4.2,.12],[6,0]],LOW=[[0,45],[1.1,120],[2,130],[6,45]],BODY=[[0,260],[1.2,1500],[1.8,1650],[3.2,620],[6,200]],CR=[[0,0],[.5,.1],[1.1,1],[1.8,.9],[2.8,.15],[3.5,0],[6,0]];
  const pops=new Float32Array(n);let e=0,d=0,q=0; // crackle: short, dull tears rather than clicks
  for(let i=0;i<n;i++){const c=mix(i/sr,CR);if(Math.random()<75*c/sr){e=.25+.75*Math.random()**3;d=Math.exp(-1/(sr*(.004+Math.random()*.012)))}e*=d;q+=(e*(Math.random()*2-1)-q)*.17;pops[i]=q}
  out.forEach((o,ch)=>{let b=0,l1=0,l2=0,p0=0,p1=0,p2=0,m1=0,m2=0,m3=0,w=0,tw=0,g=0,tg=0;const dl=new Float32Array(Math.floor(sr*.6));
    for(let i=0;i<n;i++){const t=i/sr,x=Math.random()*2-1;
      if(i%Math.floor(sr/9)===0){tw=Math.random();tg=Math.random()}w+=(tw-w)*7/sr*3;g+=(tg-g)*3/sr*3;              // slow unevenness, as the wind carries it
      b=(b+.02*x)/1.0025;let a=P*mix(t,LOW);l1+=(b-l1)*a;l2+=(l1-l2)*a;
      p0=.99765*p0+x*.099046;p1=.963*p1+x*.2965164;p2=.57*p2+x*1.0526913;const pink=(p0+p1+p2+x*.1848)*.16;
      a=Math.min(.9,P*mix(t,BODY));m1+=(pink-m1)*a;m2+=(m1-m2)*a;m3+=(m2-m3)*Math.min(.9,a*1.7);
      let v=(l2*.62*(.65+.6*w)+m3*3.6*(.6+.7*g)+pops[Math.max(0,i-ch*19)]*1.7*(.7+.5*w))*mix(t,ENV);
      const k=i%dl.length,ec=dl[(i+dl.length-Math.floor(sr*(.19+ch*.043)))%dl.length]*.27+dl[(i+1)%dl.length]*.2;dl[k]=v*.8+ec*.75;v+=ec*.7;o[i]=Math.tanh(v*1.25)}});
  for(const at of[1.08,1.13])for(let i=0;i<sr*.35;i++){const t=i/sr,v=Math.sin(2*Math.PI*(48*t+22*(1-Math.exp(-t*18))/18))*Math.exp(-t*13)*Math.min(1,t*300)*.32,j=Math.floor(at*sr)+i;out[0][j]+=v;out[1][j]+=v}
  let pk=0;for(const o of out)for(const v of o)pk=Math.max(pk,Math.abs(v));for(const o of out)for(let i=0;i<n;i++)o[i]*=.34/pk*Math.min(1,(n-i)/(sr*.5));return out}
/* Beats match L in lego-scene.ts (boosters let go at 1.08 s). Browsers stay silent until the visitor has tapped, clicked or pressed a key. */
export const ROAR: { go(): void; stop(): void } =(()=>{let c,buf,bus;const make=()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;c=new AC();const SR=22050,use=d=>{buf=c.createBuffer(2,d[0].length,SR);d.forEach((x,i)=>buf.getChannelData(i).set(x))};try{const w=new Worker(URL.createObjectURL(new Blob(['postMessage(('+roar+')('+SR+'))'])));w.onmessage=m=>{use(m.data);w.terminate()};w.onerror=()=>use(roar(SR))}catch{use(roar(SR))}}; // built off the main thread, so nothing stutters
  const EV=['pointerdown','pointerup','click','keydown'],wake=()=>{if(!c)make();if(c)c.resume().then(()=>{if(c.state==='running')EV.forEach(e=>removeEventListener(e,wake))}).catch(()=>{})};EV.forEach(e=>addEventListener(e,wake));
  const stop=()=>{if(!bus)return;const b=bus;bus=null;b.gain.cancelScheduledValues(c.currentTime);b.gain.setValueAtTime(b.gain.value,c.currentTime);b.gain.linearRampToValueAtTime(0,c.currentTime+.5)};
  return{stop,go(){if(!c||!buf||c.state!=='running'||document.hidden)return;stop();const s=c.createBufferSource();bus=c.createGain();s.buffer=buf;s.connect(bus);bus.connect(c.destination);s.start()}}})();
