import {digitWords} from './outside-beat-one.js';
import story from './story.json';
import fullStory from './cypher-full.json';
import { initialState, startOutside, nextState, outsideBeat, outsideChoices, outsideVoiceChoices, outsidePlaytestEnd, resultFor, outsideSaveKey, outsideCheckpoint, readOutsideCheckpoint } from './outside-line.js';
import {hearingScenes} from './outside-opening.js';
import { transition } from './logic.js';
import { dungeonAudioPath } from './dungeon.js';
import { mountDungeon } from './dungeon-ui.js';
import { Receiver } from './receiver.js';
import {speechFeedback} from './playback-feedback.js';
import './style.css';
const $=id=>document.getElementById(id);
let active=false, listening=false, lab=false, node='intro', token=0, timer=null, audio=null, wake=null, gate=0;
let hybrid=false,skipPlayback=null,speechAgain=null,recovery=null,recovering=false;
const feedback=speechFeedback(document.querySelector('.player'),$('voice-detected'));
let cancelPlayback=null, cancelGap=null, preparing=false, preparationToken=0;
let outsideState=initialState, outsideSession=false, dungeonSession=false,dungeonMic=false;
let savedOutside=null,outsideSaveStored=true;
try{savedOutside=readOutsideCheckpoint(localStorage);}catch{outsideSaveStored=false;}
function saveOutside(state){
 savedOutside=outsideCheckpoint(state);
 try{
  if(savedOutside)localStorage.setItem(outsideSaveKey,JSON.stringify(savedOutside));else localStorage.removeItem(outsideSaveKey);
  outsideSaveStored=true;
 }catch{outsideSaveStored=false;}
}
function takeOutsideState(state){outsideState=state;saveOutside(state);}
function resetOutside(){
 if(active||preparing||!isOutside()||!savedOutside)return;
 if(!confirm('Reset Outside Line? This clears your saved scene, code, and digits.'))return;
 saveOutside(null);outsideState=initialState;status('Outside Line reset');
 $('caption').textContent='A voice in the kitchen';$('hint').textContent='Start while parked. Your first answer checks the connection.';controls();
}

const isDungeon=()=>$('storyChoice').value==='dungeon';
const isOutside=()=>$('storyChoice').value==='outside';
const isFull=()=>$('storyChoice').value==='full';
const prepareLabel='Prepare receiver';
const skipLine=$('skip-line');
const playbackTools=skipLine.parentElement;
function syncSkipLine(){
 skipLine.hidden=!active||(outsideSession?!skipPlayback:!(hybrid||(dungeonSession&&!dungeonMic)));
 skipLine.disabled=!skipPlayback;
}
// Do not start setup or playback from an automatic click or a hidden page.
const foregroundAction=action=>event=>{if(event.isTrusted&&!document.hidden)void action();};
const selectedReceiver=()=>$('engine').value;
const micReady=()=>selectedReceiver()!=='manual'&&receiver.prepared===selectedReceiver();
function launchError(message=''){$('launcher-error').textContent=message;$('launcher-error').hidden=!message;}
const status=text=>{$('state').textContent=text;$('workbenchState').textContent=text;};
const receiver=new Receiver(onWord,receiverStatus,receiverError,()=>Number($('threshold').value));
const privacy={local:'Local inference on this device. Initial model download needs internet. No audio upload by this app.',browser:'Browser speech may send audio to its vendor for processing. This app does not store audio or send it to our servers.',device:'Experimental browser on-device speech. Requires an already-installed English pack. Never silently falls back to a server.',manual:'Button-driven Lab only. No microphone. Not hands-free.'};
function log(text){const li=document.createElement('li');li.textContent=`${new Date().toLocaleTimeString()} · ${text}`;$('log').prepend(li);while($('log').children.length>30)$('log').lastChild.remove();}
function controls(){
 for(const id of ['dungeon-voice','dungeon-hybrid','dungeon-play','dungeon-reset','engine','voice','prepare','test','start','hybrid','lab','storyChoice'])$(id).disabled=active||preparing;
 const words=active&&outsideSession?outsideChoices(outsideState):[];
 const numberChoices=words.includes('one');
 $('outside-numbers').hidden=!numberChoices;
 for(const id of ['yes','no'])$(id).hidden=numberChoices;
 for(const word of digitWords){const button=$(`outside-${word}`);button.hidden=!words.includes(word);button.disabled=!listening;}
 const manual=selectedReceiver()==='manual',ready=micReady(),voiceStory=!isFull()&&!manual;
 const startLabel=isFull()?'Play Wall Tones story':isOutside()?(savedOutside?'Resume Outside Line with voice':'Start Outside Line with voice'):'Start hands-free drama';
 const nextStep=ready?null:preparing?'Preparing receiver…':prepareLabel;
 $('start').textContent=voiceStory&&nextStep?nextStep:startLabel;
 $('start').hidden=!isFull()&&manual;
 $('lab').textContent=isOutside()?(savedOutside&&!active?'Resume Outside Line with buttons':'Play Outside Line with buttons'):'Open button Lab';$('lab').hidden=isFull();$('lab').classList.toggle('primary',manual);
 $('hybrid').hidden=!voiceStory||!ready;$('hybrid').textContent=isOutside()&&savedOutside&&!active?'Resume with voice + buttons':'Start with voice + buttons';$('stop').disabled=!active;
 $('outside-save').hidden=!isOutside()||!savedOutside||active;
 $('outside-reset-story').disabled=preparing||active;
 $('outside-save-status').textContent=outsideSaveStored?'Resume returns to your current prompt. Reset clears this run.':'Resume works in this open page only because this browser blocked saving.';
 const dungeonVoice=$('dungeon-voice'),dungeonHybrid=$('dungeon-hybrid'),dungeonButtons=$('dungeon-play');
 const dungeonStarted=$('dungeon-panel').dataset.started==='true';
 dungeonVoice.textContent=nextStep||(dungeonButtons.textContent.startsWith('Resume')?'Resume with voice':'Play with voice');
 dungeonVoice.hidden=dungeonStarted||manual;dungeonHybrid.hidden=dungeonStarted||!ready;
 dungeonButtons.classList.toggle('primary',manual);
 $('launch-setup').hidden=active;
 $('launcher-help').textContent=voiceStory?(ready?'Receiver ready. Start only when safely stopped, or let a passenger handle the controls.':`Set up and tap only when safely stopped, or let a passenger handle the controls. ${privacy[selectedReceiver()]}`):'No receiver or microphone needed. Tap only when safely stopped, or let a passenger handle the controls.';
 $('fallback').hidden=!active||dungeonSession||(!hybrid&&recovery!=='voice'&&(!lab||(outsideSession&&!listening)));
 $('outside-resume').hidden=!active||!recovery;
 $('outside-resume').disabled=recovering;
 $('outside-resume').textContent=recovery==='audio'?'Replay this question':'Resume listening';
 $('fallback-label').textContent=hybrid?'Parked choices': 'Parked fallback only';
 for(const id of ['yes','no'])$(id).disabled=(hybrid&&!listening)||recovering;
 if(isOutside()){if(playbackTools.previousElementSibling!==$('hint'))$('hint').after(playbackTools);}
 else if(playbackTools.nextElementSibling!==$('fallback'))$('fallback').before(playbackTools);
 syncSkipLine();
 document.body.dataset.active=active;document.body.dataset.hybrid=active&&hybrid;document.body.dataset.story=$('storyChoice').value;
 if(outsideSession&&active)$('caption').tabIndex=0;else $('caption').removeAttribute('tabindex');
}
async function stop(message='Stopped. Start again while parked.'){
  const wasDungeon=dungeonSession;dungeonSession=false;dungeonMic=false;
  active=false;listening=false;recovery=null;recovering=false;++token;clearTimeout(timer);clearTimeout(speechAgain);timer=null;receiver.setAllowed();
  cancelPlayback?.();cancelGap?.();hybrid=false;feedback.clear();
  if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}
  if(wasDungeon)dungeon.endVoice(message);
  status(message);$('hint').textContent='No microphone session is active.';controls();
  const previousWake=wake;wake=null; await receiver.stop();if(previousWake)await previousWake.release().catch(()=>{});
}
function fail(message){log(message);void stop(message);}
const inHearingLoop=()=>active&&outsideSession&&hearingScenes.includes(outsideState.scene);
function receiverStatus(message,reason){
 if(reason==='browser-ended'&&inHearingLoop()&&listening&&!recovery){
  const current=token,scene=outsideState;
  clearTimeout(speechAgain);
  speechAgain=setTimeout(()=>{if(current===token&&scene===outsideState&&listening&&!recovery&&!document.hidden)receiver.listenWindow();},300);
  return;
 }
 status(message);
}
function receiverError(message,reason){
 if(inHearingLoop()&&listening){
  if(reason==='no-speech'){receiver.closeWindow();receiverStatus(message,'browser-ended');}
  else pauseHearing(message,'voice');
  return;
 }
 fail(message);
}
function pauseHearing(message,kind){
 if(!inHearingLoop())return fail(message);
 log(message);clearTimeout(timer);clearTimeout(speechAgain);receiver.setAllowed([]);receiver.closeWindow();
 cancelPlayback?.();audio?.pause();listening=kind==='voice';recovery=kind;gate=performance.now();
 if(kind==='voice')void receiver.stop().catch(()=>{});
 status(message);$('hint').textContent=kind==='voice'?'This question is still open. While parked, resume listening or tap Yes or No.':'The call is still on the same retry. Replay it while parked.';controls();
}
async function resumeHearing(){
 if(!inHearingLoop()||!recovery||recovering)return;
 const current=token,kind=recovery;recovering=true;controls();
 try{
  if(kind==='voice'){await receiver.start($('engine').value);if(current===token){recovery=null;arm(current);}}
  else {recovery=null;if(await playOutside(current))await afterOutside(current);}
 }catch(error){if(current===token)pauseHearing(error.message,kind);}
 finally{if(current===token){recovering=false;controls();}}
}

function stayAwake(current){
  if(!navigator.wakeLock)return;
  navigator.wakeLock.request('screen').then(lock=>{if(active&&current===token)wake=lock;else void lock.release().catch(()=>{});}).catch(()=>log('Screen wake lock unavailable. Keep the screen awake manually while parked.'));
}
async function prepare(){
  if(preparing||active)return;
  const current=++preparationToken;launchError();preparing=true;controls();
  try{await receiver.prepare($('engine').value);if(current===preparationToken)$('capability').textContent='Prepared. Start while parked; device reliability still needs testing.';}
  catch(error){if(current===preparationToken){$('capability').textContent=error.message;launchError(error.message);status('Receiver not ready');}}
  finally{if(current===preparationToken){preparing=false;controls();}}
}
function capability(){const API=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;$('privacy').textContent=privacy[$('engine').value];$('capability').textContent=`Secure context: ${isSecureContext?'yes':'no'}. Microphone API: ${navigator.mediaDevices?.getUserMedia?'present':'absent'}. Browser speech: ${API?'present (not a reliability guarantee)':'absent'}.`;}
function recording(path,caption,current,storyLabel='Cypher',lineStarts=[]){
  if(!active||current!==token)return Promise.resolve(false);
  const player=audio ||=new Audio();player.src=path;player.preload='auto';
  $('caption').textContent=caption;
  return new Promise((resolve,reject)=>{
    const finish=(value,error)=>{if(cancelPlayback!==cancel)return;cancelPlayback=null;skipPlayback=null;syncSkipLine();player.onended=null;player.onerror=null;if(error)reject(error);else resolve(value);};
    const cancel=()=>finish(false);cancelPlayback=cancel;
    let seekTarget=0;
    skipPlayback=()=>{
      if(lineStarts.length&&(!Number.isFinite(player.currentTime)||player.readyState<1))return;
      const position=Math.max(player.currentTime||0,seekTarget);
      const next=lineStarts.find(start=>start>position+.015);
      if(next!==undefined){player.currentTime=next;seekTarget=next;return;}
      player.pause();finish(true);
    };
    syncSkipLine();
    player.onended=()=>finish(active&&current===token);
    player.onerror=()=>finish(false,Error(`${storyLabel} audio could not load. No story step was skipped.`));
    Promise.resolve(player.play()).catch(()=>finish(false,Error('Audio playback was blocked. Start again while parked.')));
  });
}
function play(clip,current){
  if(!active||current!==token)return Promise.resolve(false);
  listening=false;receiver.closeWindow();clearTimeout(timer);controls();status('Cypher transmitting');$('hint').textContent='Microphone answers are ignored during the recording.';
  return recording(`./audio/${$('voice').value}/${clip}.mp3`,story[clip],current);
}
function gap(ms){return new Promise(resolve=>{const id=setTimeout(()=>end(true),ms);function end(ok){clearTimeout(id);cancelGap=null;resolve(ok);}cancelGap=()=>end(false);});}
const fxCaption={open:'[Radio opens]',close:'[Radio closes]',squawk:'[Radio squawk]',glitch:'[Diagnostic glitch]',shimmer:'[Light seam closes]'};
async function playFull(current){
  const cypher=$('voice').value,narrator=cypher==='female'?'male':'female';
  status('Cypher story playing');$('hint').textContent='The microphone is off. The story plays in order.';
  for(let i=0;i<fullStory.length;i++){
    for(const line of fullStory[i]){
      const path=line.effect || `${line.speaker}/${line.speaker==='narrator'?narrator:cypher}/${line.id.toLowerCase()}`;
      const caption=line.effect ? fxCaption[line.effect.split('/').at(-1)] : `${line.speaker==='narrator'?'Narrator':'Cypher'}: ${line.text}`;
      timer=setTimeout(()=>{if(current===token)fail('Audio stalled. Start again while parked.');},35000);
      if(!await recording(`./audio/story/${path}.mp3`,caption,current))return;
      clearTimeout(timer);
    }
    if(i<fullStory.length-1 && (!await gap(fullStory[i].some(item=>item.speaker==='background')?650:950)||current!==token))return;
  }
  if(current===token)await stop('Transmission complete');
}
function outsideCaption(beat){
  return [beat.cue, ...beat.lines.map(([speaker,line])=>`${speaker}: ${line}`)].filter(Boolean).join('\n\n');
}
async function playOutside(current,initial=false){
  if(!active||current!==token)return Promise.resolve(false);
  const beat=outsideBeat(outsideState);
  listening=false;receiver.setAllowed([]);receiver.closeWindow();clearTimeout(timer);controls();status(beat.title);
  $('hint').textContent=outsideState.scene==='microwave-wait'?`They set ${outsideState.minutes} ${outsideState.minutes==='one'?'minute':'minutes'}.`:outsideState.notice||'Listen first. The receiver won’t take an answer during dialogue.';
  const caption=outsideCaption(beat);
  const clip=beat.clip;
  $('caption').scrollTop=0;
  if(!initial)timer=setTimeout(()=>{if(current===token)pauseHearing('Outside Line audio stalled.','audio');},35000);
  let played=true;
  if(beat.leadIn&&!outsideState.leadInPlayed){
    played=await recording(beat.leadIn.clip,beat.leadIn.caption,current,'Outside Line');
    if(played&&active&&current===token)takeOutsideState({...outsideState,leadInPlayed:true});
  }
  if(!played||!active||current!==token)return false;
  if(clip)played=await recording(clip,caption,current,'Outside Line',beat.lineStarts);
  else $('caption').textContent=caption;
  for(const part of beat.extraClips??[]){
    if(!played||!active||current!==token)return false;
    played=await recording(part,caption,current,'Outside Line');
  }
  if(!initial&&current===token)clearTimeout(timer);
  return played;
}
async function afterOutside(current){
  if(!active||current!==token)return;
  const beat=outsideBeat(outsideState);
  if(beat.action){
    if(!await gap(550)||!active||current!==token)return;
    takeOutsideState(nextState(outsideState,'continue'));
    if(await playOutside(current))await afterOutside(current);
    return;
  }
  if(beat.question){arm(current);return;}
  if(beat.playtestEnd){saveOutside(null);await stop(outsidePlaytestEnd);return;}
  const result=outsideState.scene==='ballot'?resultFor(outsideState.outcome):null;
  if(result){$('outsideOutcome').textContent=result;$('outsideOutcome').hidden=false;}
  await stop(outsideState.scene==='paused'?'Call paused. No story decision was made.':outsideState.scene==='leave'?'Call ended.':'Outside Line: episode complete');
}
function arm(current){
  if(!active||current!==token)return;
  const words=outsideSession?outsideChoices(outsideState):['yes','no'];
  const spoken=words.length===10?'one digit, zero through nine':words.length===3?`${words[0]}, ${words[1]}, or ${words[2]}`:words.join(' or ');
  if(outsideSession)receiver.setAllowed(outsideVoiceChoices(outsideState));
  gate=performance.now()+(outsideSession&&lab?0:500);listening=true;controls();
  status(outsideSession?(lab?(words.length>=3?'Choose a number':'Choose Yes or No'):`Outside Line: listening for ${spoken}`):(lab?'Lab choice ready':'Listening for yes or no'));
  $('hint').textContent=outsideSession?`${outsideBeat(outsideState).question} ${lab?`Tap ${spoken}. The microphone is off.`:hybrid?`Say or tap ${spoken}. Silence does not choose.`:`Say ${spoken} after the question. Silence does not choose.`}`:(lab?'Use the Lab buttons. The microphone is off.':'Say yes or no after the question. No answer is selected for silence.');
  if(!lab){
   timer=setTimeout(()=>{if(current===token)pauseHearing('No answer received in 12 seconds. Paused without choosing a branch.','voice');},12000);
   if(inHearingLoop()&&selectedReceiver()!=='local'){
    clearTimeout(speechAgain);speechAgain=setTimeout(()=>{if(current===token&&listening&&!recovery)receiver.listenWindow();},500);
   }else receiver.listenWindow();
  }
}
async function prompt(current){if(await play(node,current)){if(node==='end')await stop('Transmission complete');else arm(current);}}
async function answer(word,source='tap'){
  if(!active||!listening||(source==='voice'||!hybrid)&&performance.now()<gate)return;
  const heard=()=>{if(source==='voice'&&hybrid)feedback.heard(word);};
  if(dungeonSession){
    if(!dungeon.view().choices.some(choice=>choice.word===word))return;
    heard();listening=false;dungeon.setChoiceWindow(false);receiver.closeWindow();clearTimeout(timer);
    const current=token;
    try{if(dungeon.choose(word)&&await narrateDungeon(current))await armDungeon(current);}catch(error){if(current===token)fail(error.message);}
    return;
  }
  if(outsideSession){
    if(recovery==='voice'&&source==='tap'){recovery=null;lab=true;hybrid=false;}
    const next=nextState(outsideState,word);if(next===outsideState){log(`Ignored ${word}: not a choice for this scene.`);return;}
    heard();listening=false;receiver.closeWindow();clearTimeout(timer);const current=token;takeOutsideState(next);
    try{if(await playOutside(current))await afterOutside(current);}catch(error){if(current===token)pauseHearing(error.message,'audio');}
    return;
  }
  const next=transition(node,word);if(!next){log(`Ignored ${word}: this story accepts yes/no only.`);return;}
  heard();listening=false;receiver.closeWindow();clearTimeout(timer);const current=token;log(`Story ${node}: ${word}`);
  try{if(next.response&&!await play(next.response,current))return;node=next.next;await prompt(current);}catch(error){if(current===token)fail(error.message);}
}
function onWord(word,data){
  if(!active||!listening||performance.now()<gate)return;
  $('result').textContent=`Top: ${data.top} · score ${Number(data.score).toFixed(2)} · ${word?'accepted '+word:'rejected'}`;
  if(word){if(lab){log(`Workbench: ${word}`);}else void answer(word,'voice');}
}
function narrateDungeon(current,first=false){
  if(!active||current!==token)return Promise.resolve(false);
  receiver.setAllowed([]);receiver.closeWindow();listening=false;
  dungeon.setChoiceWindow(false);dungeon.say('The narrator is speaking. Answers are not open yet.');
  status('Narrator speaking');
  if(!first)timer=setTimeout(()=>{if(current===token)fail('Narration stalled. Your last choice is still saved.');},40000);
  const view=dungeon.view();
  const clip=dungeon.clip();
  return recording(dungeonAudioPath(clip),view.line,current,'Dungeon narration').then(played=>{if(!first&&current===token)clearTimeout(timer);return played;});
}
async function armDungeon(current){
  if(!active||current!==token)return;
  const words=dungeon.view().choices.map(c=>c.word);
  if(!words.length){await stop('Dungeon complete.');return;}
  if(dungeonMic&&(!await gap(350)||!active||current!==token))return;
  receiver.setAllowed(words);gate=performance.now();listening=true;
  dungeon.setChoiceWindow(true);
  if(!dungeonMic){dungeon.say('Tap a choice. The microphone is off.');status('Dungeon choice ready');return;}
  dungeon.say(`Listening. ${hybrid?'Say or tap':'Say'} ${words.join(' or ')}. Silence does not choose.`);status('Dungeon listening');
  receiver.listenWindow();timer=setTimeout(()=>{if(current===token)fail('No answer received. Your last choice is still saved.');},12000);
}
async function beginDungeon(mode){
  const withVoice=mode!=='buttons',withButtons=mode!=='voice';
  const engine=$('engine').value;
  if(preparing||active||!isDungeon())return;
  if(withVoice&&engine==='manual'){dungeon.say('Choose and prepare a voice receiver, or play with buttons.');return;}
  if(withVoice&&receiver.prepared!==engine){dungeon.say('Prepare the selected receiver in parked setup first.');$('prepare').focus();return;}
  active=true;lab=false;hybrid=mode==='hybrid';feedback.clear();outsideSession=false;dungeonSession=true;dungeonMic=withVoice;dungeon.startNarration(withButtons,word=>void answer(word),withVoice);const current=++token;controls();
  try{
    const playing=narrateDungeon(current,true);const starting=withVoice?receiver.start(engine):Promise.resolve();
    timer=setTimeout(()=>{if(current===token)fail('Narration or microphone did not start. Try again while parked.');},40000);
    stayAwake(current);
    const [,played]=await Promise.all([starting,playing]);
    if(!active||current!==token||!played)return;
    clearTimeout(timer);await armDungeon(current);
  }catch(error){if(current===token)fail(error.message);}
}
async function begin(mode){
  if(preparing||active)return;
  if(mode==='story'&&isFull()){active=true;lab=false;++token;const current=token;controls();try{const playing=playFull(current);stayAwake(current);await playing;}catch(error){if(current===token)fail(error.message);}return;}
  if(mode!=='lab' && receiver.prepared!==$('engine').value){status('Prepare the selected receiver in parked setup first.');$('prepare').scrollIntoView({block:'center'});$('prepare').focus();return;}
  lab=mode==='lab'; hybrid=mode==='hybrid';feedback.clear();const workbench=mode==='test';
  outsideSession=!workbench&&isOutside();
 if(outsideSession)takeOutsideState(savedOutside??startOutside());else outsideState=initialState;
 $('outsideOutcome').hidden=true;
  if(!lab&&$('engine').value==='manual'){status('Buttons only is not a hands-free receiver. Choose the Lab.');return;}
  receiver.setAllowed();
  active=true;node='intro';++token;const current=token;controls();status('Starting...');
  try{
    if(workbench){
      if(isDungeon())dungeon.suspend();
      // Microphone-only testing must not wait for audio playback or a wake lock.
      // Browser speech starts in the tap handler, before any asynchronous wait.
      lab=true;listening=true;gate=performance.now();
      status('Requesting microphone for workbench...');
      $('hint').textContent='Allow microphone access if asked. Say yes, no, left or right after listening starts.';
      $('result').textContent='Starting receiver...';
      timer=setTimeout(()=>fail('Microphone did not start within 15 seconds. Check browser permissions, then try Listen again.'),15000);
      const starting=receiver.start($('engine').value);
      if($('engine').value!=='local')receiver.listenWindow();
      await starting;
      if(!active||current!==token)return;
      clearTimeout(timer);status('Workbench listening');
      $('hint').textContent='Say yes, no, left or right.';
      $('result').textContent='Listening. No results yet.';
      timer=setTimeout(()=>void stop('Workbench finished'),12000);
      return;
    }
    // Play the real first question directly from the tap, not a silent unlock clip.
    // Start local microphone setup in parallel; neither depends on a wake-lock promise.
    const firstQuestion=outsideSession?playOutside(current,true):play(node,current);
    const startupLimit=outsideSession?35000:20000;
    timer=setTimeout(()=>fail(outsideSession?'Outside Line audio or microphone stalled. Check permissions and audio output, then start again while parked.':'Audio or microphone did not start within 20 seconds. Check permissions and audio output, then start again while parked.'),startupLimit);
    const starting=lab?Promise.resolve():receiver.start($('engine').value);
    stayAwake(current);
    const [,played]=await Promise.all([starting,firstQuestion]);
    if(!active||current!==token||!played)return;
    clearTimeout(timer);if(outsideSession)await afterOutside(current);else arm(current);
  }catch(error){if(current===token)fail(error.message);}
}
$('start').onclick=foregroundAction(()=>isFull()||micReady()?begin('story'):prepare());$('hybrid').onclick=foregroundAction(()=>begin('hybrid'));$('skip-line').onclick=foregroundAction(()=>{if(active&&!$('skip-line').hidden)skipPlayback?.();});$('lab').onclick=foregroundAction(()=>begin('lab'));$('test').onclick=foregroundAction(()=>begin('test'));$('stop').onclick=()=>void stop(outsideSession&&savedOutside?'Outside Line paused. Resume while parked.':undefined);$('outside-reset-story').onclick=foregroundAction(resetOutside);$('prepare').onclick=foregroundAction(prepare);$('outside-resume').onclick=foregroundAction(resumeHearing);$('yes').onclick=foregroundAction(()=>answer('yes'));$('no').onclick=foregroundAction(()=>answer('no'));for(const word of digitWords)$(`outside-${word}`).onclick=foregroundAction(()=>answer(word));
$('engine').onchange=()=>{receiver.invalidate();launchError();capability();if(!active)status('Parked setup');controls();};
const dungeon=mountDungeon($('dungeon-panel'));
$('dungeon-voice').onclick=foregroundAction(()=>micReady()?beginDungeon('voice'):prepare());$('dungeon-hybrid').onclick=foregroundAction(()=>beginDungeon('hybrid'));$('dungeon-play').onclick=foregroundAction(()=>beginDungeon('buttons'));$('dungeon-stop').onclick=()=>void stop('Narration stopped. Your last choice is still saved.');
$('storyChoice').onchange=()=>{const full=isFull();$('dungeon-panel').hidden=!isDungeon();dungeon.suspend();status('Parked setup');if(isDungeon()){$('introCopy').textContent='An original dungeon story told in second person.';$('storyBadge').textContent='THE LANTERN BELOW';$('state').textContent='Parked playtest';$('outsideOutcome').hidden=true;controls();return;}$('outsideOutcome').hidden=true;if(isOutside()){$('introCopy').textContent='Two friends in a kitchen test a line. You’re on the other end.';$('storyBadge').textContent='OUTSIDE LINE / EPISODE 1';$('caption').textContent='A voice in the kitchen';$('storySummary').textContent='An original story, separate from Cypher. Play with voice, buttons, or both while parked.';$('hint').textContent='Start while parked. Your first answer checks the connection.';controls();return;}$('introCopy').textContent=full?'Follow Cypher from first contact through the Wall Tones story.':'Listen to Cypher. Answer yes or no. Follow the signal.';$('storyBadge').textContent=full?'CYPHER / WALL TONES STORY':'CYPHER / LAB EXCERPT';$('caption').textContent=full?'Cypher: Wall Tones story':'A hidden channel. Two answers.';$('storySummary').textContent=full?'Listen in story order. No microphone or scores. Includes descriptions of violence and grief.':'Answer yes or no to continue the Lab excerpt.';$('hint').textContent=full?'Start while parked.':'Start once while parked. Listening opens automatically after each question.';controls();};
$('threshold').oninput=()=>{$('thresholdValue').value=Number($('threshold').value).toFixed(2);};$('clear').onclick=()=>{$('log').replaceChildren();$('result').textContent='No results yet.';};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||preparing||micReady())){++preparationToken;preparing=false;receiver.invalidate();void stop(outsideSession&&savedOutside?'Outside Line paused when the app left the foreground. Resume while parked.':'Paused: app left the foreground. Restart while parked.');}});window.addEventListener('pagehide',()=>{++preparationToken;preparing=false;receiver.invalidate();void stop();});
window.addEventListener('pageshow',event=>{if(event.persisted){++preparationToken;preparing=false;receiver.invalidate();void stop(outsideSession&&savedOutside?'Outside Line is still paused. Resume with buttons, or prepare the microphone while parked.':'Restored tab. Prepare the microphone again while parked.');capability();}});capability();controls();
