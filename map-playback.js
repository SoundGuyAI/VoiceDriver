import {Receiver} from './receiver.js';
import {speechFeedback} from './playback-feedback.js';
import {jumpMap,mapOptions,mapScene,mapVoiceChoice,mapVoiceWords,startMap} from './map-playback-model.js';
export function mountMapPlayback(kind, host, display, cards, wires){
 host.innerHTML=`<div class="map-controls-setup"><h2>Play this tree</h2><p>Set up or tap when safely stopped, or let a passenger handle the controls. Tree runs start fresh and do not change your story save.</p>
 <div class="map-setup-row"><label>Voice receiver<select id="map-engine"><option value="local">Local word model</option><option value="browser">Browser speech service</option><option value="device">Browser on-device (experimental)</option></select></label><button id="map-prepare" type="button">Prepare receiver</button></div>
 <p>The local model needs an initial download. Browser speech may send audio to your browser vendor.</p><p id="map-receiver-state" role="status"></p>
 <div class="map-actions"><button id="map-start-hybrid" type="button" class="primary">Play with voice + taps</button><button id="map-start-taps" type="button">Play with taps only</button></div></div>`;
 display.innerHTML=`<section class="map-now" aria-label="Tree playback" hidden><div class="map-now-top"><div><p class="eyebrow">TREE PLAYBACK</p><h2 id="map-playing-title">Ready</h2></div><span class="heard-badge" id="map-heard" role="status" hidden></span></div>
 <p id="map-playing-status" role="status"></p><p id="map-caption" hidden></p>
 <div class="map-actions"><button id="map-skip" type="button" disabled>Skip Line</button><button id="map-current" type="button">Find scene in tree</button><button id="map-find-choices" type="button" hidden>Find choices</button><button id="map-stop" type="button">Stop</button></div>
 <label class="check map-jump"><input id="map-jump" type="checkbox"> Tap any node to jump</label></section>`;
 const $=id=>document.getElementById(id),panel=display.firstElementChild;
 let active=false,preparing=false,voiceReady=false,receiverStopping=false,session=0,turn=0,state=startMap(kind),visited=[],phase='',gate=0,finishAudio,skipLine,timer,player,voiceStarting;
 new ResizeObserver(()=>display.parentElement.style.setProperty('--map-playing-height',`${Math.ceil(display.getBoundingClientRect().height)+12}px`)).observe(display);
 const feedback=speechFeedback(panel,$('map-heard'));
 const status=text=>{$('map-playing-status').textContent=text;};
 const setupStatus=text=>{$('map-receiver-state').textContent=text;};
 const receiver=new Receiver(word=>{if(word&&voiceReady&&performance.now()>=gate)choose(word,'voice');},text=>{
  if(active&&phase==='choice')status(`${text} Tap a highlighted branch.`);else if(!active)setupStatus(text);
 },text=>{if(!active)return;voiceReady=false;receiver.closeWindow();clearTimeout(timer);status(`${text} Tap a highlighted branch.`);},()=>.8);
 const options=()=>mapOptions(kind,state);
 const jumpEnabled=()=>active&&$('map-jump').checked;
 const find=()=>{const card=cards.get(state.id);if(card){card.scrollIntoView({block:'nearest'});card.focus({preventScroll:true});}};
 function render(){
  for(const id of ['map-engine','map-prepare','map-start-hybrid','map-start-taps'])$(id).disabled=active||preparing||receiverStopping;
  $('map-jump').disabled=!active;$('map-stop').disabled=!active;$('map-skip').disabled=!finishAudio;$('map-current').disabled=panel.hidden;
  const choices=active&&phase==='choice'?options():[];const currentScene=active||phase==='end';$('map-find-choices').hidden=!choices.length;
  for(const [id,card] of cards){
   const here=currentScene&&state.id===id;
   if(here)card.setAttribute('aria-current','step');else card.removeAttribute('aria-current');
   card.dataset.jump=jumpEnabled()?'true':'false';card.dataset.choices=choices.some(c=>c.next.id===id)?'true':'false';
   const actions=card.querySelector('.map-card-actions');actions.replaceChildren();
   for(const c of choices.filter(c=>c.next.id===id)){
    const b=document.createElement('button');b.type='button';b.textContent=c.label;b.dataset.word=c.word;b.className='map-choice';
    b.onclick=foregroundAction(()=>choose(c.word,'tap'));actions.append(b);
   }
  }
  for(const wire of wires){const usable=wire.from===state.id&&choices.some(c=>c.next.id===wire.to);wire.path.classList.toggle('wire-available',usable);wire.label?.classList.toggle('edge-available',usable);}
 }
 function cancelAudio(release=false){const cancel=finishAudio;finishAudio=undefined;skipLine=undefined;cancel?.(false);if(player){player.pause();if(release){player.removeAttribute('src');player.load();player=null;}}}
 function stop(text='Stopped. Start a new tree run when parked.',ended=false){
  active=false;++session;++turn;phase=ended?'end':'';clearTimeout(timer);receiver.closeWindow();cancelAudio(true);if(!ended)feedback.clear();
  const needsStop=receiver.active;receiverStopping=needsStop;$('map-jump').checked=false;status(text);render();
  if(needsStop)void receiver.stop().catch(()=>{}).finally(()=>{receiverStopping=false;render();});
 }
 const foregroundAction=action=>event=>{if(event.isTrusted&&!document.hidden)void action();};
 $('map-prepare').onclick=foregroundAction(async()=>{
  if(active||preparing)return;
  preparing=true;render();try{await receiver.prepare($('map-engine').value);}catch(error){setupStatus(error.message);}finally{preparing=false;render();}
 });
 $('map-engine').onchange=()=>{receiver.invalidate();setupStatus('Prepare the selected receiver.');};
 function playClip(src,lineStarts=[]){
  const a=player ||= new Audio();a.src=src;a.preload='auto';
  return new Promise((resolve,reject)=>{
   let seekTarget=0;
   const done=(ok,error)=>{a.onended=null;a.onerror=null;if(finishAudio===done){finishAudio=undefined;skipLine=undefined;}if(error)reject(error);else resolve(ok);};
   skipLine=()=>{
    if(lineStarts.length&&(!Number.isFinite(a.currentTime)||a.readyState<1))return;
    const next=lineStarts.find(n=>n>Math.max(a.currentTime||0,seekTarget)+.015);
    if(next!==undefined){a.currentTime=next;seekTarget=next;return;}
    a.pause();done(true);render();
   };
   finishAudio=done;a.onended=()=>done(true);a.onerror=()=>done(false,Error('Audio could not load. No answer was chosen.'));
   Promise.resolve(a.play()).catch(()=>{if(finishAudio===done)done(false,Error('Audio playback was blocked. Restart while parked.'));});
  });
 }
 async function playback(setupVoice=false){
  const currentSession=session,currentTurn=++turn;clearTimeout(timer);receiver.closeWindow();cancelAudio();phase='playing';
  const scene=mapScene(kind,state);$('map-playing-title').textContent=scene.title;$('map-caption').textContent=[scene.notice,scene.caption].filter(Boolean).join('\n');$('map-caption').hidden=false;
  status((scene.leadIn||scene.clip)?'Playing. Answers open when this line finishes.':scene.notice||'Read this story beat.');
  try{
   const valid=()=>active&&session===currentSession&&currentTurn===turn;
   const playing=(async()=>{
    if(scene.leadIn){
     $('map-caption').textContent=scene.leadIn.caption;
     if(!await playClip(scene.leadIn.clip)||!valid())return false;
     $('map-caption').textContent=[scene.notice,scene.caption].filter(Boolean).join('\n');
    }
    for(const clip of [scene.clip,...(scene.extraClips??[])].filter(Boolean)){
     if(!valid())return false;
     const playback=playClip(clip,clip===scene.clip?scene.lineStarts:[]);render();
     if(!await playback)return false;
    }
    return true;
   })();
   if(setupVoice)voiceStarting=receiver.start($('map-engine').value).catch(()=>{if(active&&session===currentSession){voiceReady=false;setupStatus('Voice did not start. Tap choices are still available.');}});
   render();
   timer=setTimeout(()=>{if(active&&session===currentSession&&currentTurn===turn)stop('Audio or voice setup stalled. No answer was chosen.');},40000);
   const [,played]=await Promise.all([voiceStarting,playing]);
   if(!active||session!==currentSession||currentTurn!==turn||!played)return;
   clearTimeout(timer);const available=options();
   if(!available.length){stop(scene.endStatus||'Reached the end of this route.',true);return;}
   if(scene.autoContinue&&available.length===1&&available[0].word==='continue'){
    state=available[0].next;visited.push(state);void playback();find();return;
   }
   phase='choice';const words=available.map(c=>c.word).filter(word=>word!=='continue');
   status(!words.length?'Tap Continue on the next node.':`${scene.question?scene.question+' ':''}${voiceReady?`Say ${words.length===10?'one digit':words.join(' or ')}, or tap a highlighted branch.`:'Tap a highlighted branch.'}`);render();
   if(voiceReady&&words.length){
    receiver.setAllowed(mapVoiceWords(kind,state));gate=performance.now()+450;receiver.listenWindow();
    timer=setTimeout(()=>{receiver.closeWindow();status('Voice window closed. Tap a highlighted branch to keep playing.');},12000);
   }
  }catch(error){if(active&&session===currentSession&&currentTurn===turn)stop(error.message);}
 }
 function start(withVoice){
  if(active||preparing||receiverStopping)return;
  if(withVoice&&receiver.prepared!==$('map-engine').value){setupStatus('Prepare the selected voice receiver first, or play with taps only.');$('map-prepare').focus();return;}
  setupStatus('');feedback.clear();state=startMap(kind);visited=[state];voiceReady=withVoice;active=true;++session;panel.hidden=false;$('map-jump').checked=false;
  voiceStarting=undefined;void playback(withVoice);find();
 }
 function choose(word,via){
  if(!active||phase!=='choice'||document.hidden)return;
  const selected=via==='voice'?mapVoiceChoice(kind,state,word):options().find(c=>c.word===word);if(!selected)return;
  if(via==='voice')feedback.heard(word);
  state=selected.next;visited.push(state);void playback();find();
 }
 for(const [id,card] of cards){
  card.addEventListener('click',event=>{
   if(!active||!event.isTrusted||document.hidden||event.target.closest('button')||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   if(!jumpEnabled()){
    if(event.target.closest('a')||phase!=='choice')return;
    const available=options().filter(c=>c.next.id===id);if(available.length===1)choose(available[0].word,'tap');return;
   }
   const next=jumpMap(kind,id,state,visited);if(!next)return;
   event.preventDefault();state=next;visited.push(state);feedback.clear();void playback();find();
  });
  card.querySelector('.map-card-actions').addEventListener('click',event=>event.stopPropagation());
 }
 $('map-start-hybrid').onclick=foregroundAction(()=>start(true));$('map-start-taps').onclick=foregroundAction(()=>start(false));
 $('map-current').onclick=find;$('map-find-choices').onclick=()=>{const button=cards.get(options()[0]?.next.id)?.querySelector('.map-choice');if(button){button.closest('article').scrollIntoView({block:'nearest'});button.focus({preventScroll:true});}};$('map-jump').onchange=render;$('map-stop').onclick=()=>stop();
 $('map-skip').onclick=foregroundAction(()=>{if(active)skipLine?.();});
 const interrupt=()=>{if(preparing||receiver.prepared)receiver.invalidate();if(active)stop('Paused. Restart this tree while parked.');};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});window.addEventListener('pagehide',interrupt);
 return {hide(){interrupt();panel.hidden=true;},show(){if(active||phase==='end')panel.hidden=false;}};
}
