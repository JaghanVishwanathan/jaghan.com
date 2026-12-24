/* One audio engine for the whole site; site.js and the LEGO section both play through it.
   JG_AUDIO.play(fn, late=0)  runs fn(context) now if sound is on. If sound is still starting, fn waits up to `late`
                              seconds, then is dropped, so nothing plays long after its moment.
   Browsers allow no sound until the visitor taps, clicks or presses a key (a swipe does not count). Phones also stop
   it on a call, a locked screen or an app switch, so every later tap checks that it is still running. */
window.JG_AUDIO=(()=>{
  let c=null,unlocked=false,queue=[];
  const now=()=>performance.now(),on=()=>!!c&&c.state==='running'&&!document.hidden;
  const flush=()=>{if(!on())return;unlocked=true;const q=queue;queue=[];for(const w of q)if(now()<=w.until)w.fn(c)};
  const resume=()=>{const p=c.resume();if(p)p.then(flush).catch(()=>{})};
  const wake=()=>{
    if(!c){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      // Play even when an iPhone is on silent. Older versions lack this and stay muted.
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
      c=new AC();c.addEventListener('statechange',flush)}
    if(c.state!=='running')return resume();
    // iPhones can report sound as running while its clock stands still; restarting it helps
    const t=c.currentTime;setTimeout(()=>{if(on()&&c.currentTime===t)c.suspend().then(resume).catch(()=>{})},300)};
  for(const e of['pointerdown','pointerup','touchend','click','keydown'])addEventListener(e,wake,{capture:true,passive:true});
  const away=()=>{if(!c||!unlocked)return;if(document.hidden)c.suspend().catch(()=>{});else resume()};
  document.addEventListener('visibilitychange',away);addEventListener('pageshow',away);
  return{play(fn,late=0){if(on())return fn(c);if(document.hidden||!late)return;queue=queue.filter(w=>w.until>=now());queue.push({fn,until:now()+late*1000})}}
})();
