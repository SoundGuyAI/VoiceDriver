import {beatTwo,beatTwoRoutes,beatTwoSettings} from './outside-beat-two.js';
import {beatTwoLineStarts} from './outside-beat-two-timing.js';
import {beatOne,beatOneLineStarts,digitWords,freshGameCode,grantCodeRead} from './outside-beat-one.js';
import { microwave, microwaveChoices, microwaveVoiceChoices, microwaveLineStarts, microwaveResult } from './outside-microwave.js';
import { hearingRetries, hearingRetry, hearingScenes, opening, openingRecordings, outsideLineStarts } from './outside-opening.js';

export const initialState = {scene:'hear',nameChecks:0,outcome:null};
let previousGameCode;
function drawGameCode(){
  const code=freshGameCode();
  previousGameCode=code===previousGameCode?String(1000+(Number(code)-999)%9000):code;
  return previousGameCode;
}
export const startOutside=(code=drawGameCode())=>({...initialState,code,lotteryDigits:[]});
export const episode = {
  ...opening,
  ...microwave,
  ...beatOne,
  ...beatTwo,
  'retry-loop':{...hearingRetries['retry-closer'],title:'Keep trying',act:'01 · Hearing retries'},
  name:{title:'The other end',act:'02 · Word check',lines:[['Mira',"Where we live, the same system picks our shifts and who gets a room. The relay won’t let us tell you when or where this is. It barely has enough power to hear two words back. Quick check: did we say your name? Yes or no."]],question:'Did they say your name?'},
  help:{title:'One decision',act:'03 · Consent',lines:[['Nico',"We picked somebody the system doesn’t know. That’s you. We’re trying to make one decision without it tonight. Will you help us? Yes or no."]],question:'Will you help?'},
  door:{title:'Someone at the door',act:'04 · Your choice',cue:'Three knocks on an ordinary kitchen door.',lines:[['Nico',"That’s a neighbor. We promised them a vote. If I let them in now, the building logs that I reopened the room. It’ll know we met. My name, not yours."],['Mira',"Everyone inside agreed to a private meeting. We can hear the neighbor through the door, but they can’t vote from out there. Should we open the door? Yes or no."]],question:'Open the door so the neighbor can vote?'},
  open:{title:'One more chair',act:'05 · You opened the door',cue:'A chair scrapes. Nico reads a notice on his phone.',lines:[['Nico',"Come in. The last chair’s yours. There it is. Exception registered. That one’s on me. And you were right. In the evening, this room closes before your shift ends."]],action:'Continue to the ballot'},
  closed:{title:'Through the door',act:'05 · You kept the room private',lines:[['Mira',"We’ll hear you through the door. Go on. The room closes before your shift ends? Okay. We’ll bring that up. I’m sorry you don’t get a vote tonight."]],action:'Continue to the ballot'},
  ballot:{title:'The biscuit tin',act:'06 · Episode complete',cue:'A tin lid comes off. Slips of paper rustle.',lines:[['Mira',"Either way, we have one free evening and a ballot box that used to hold biscuits. The next decision is what to do with the room. We’ll call when there’s enough charge."]]},
  leave:{title:'The line goes quiet',act:'Call ended',lines:[['Nico',"That’s fair. Thanks for picking up, stranger. We’ll leave you to your evening."]]},
  paused:{title:'The call paused',act:'No answer chosen',lines:[['Mira','The connection is too faint. Let’s try this again later.']]},
};
export function nextState(state, choice) {
  const {echoDigit:previousEcho,leadInPlayed,...base}=state;
  const next = (scene, patch={})=>({...base,notice:undefined,scene,...patch});
  const hearing=hearingScenes.indexOf(state.scene);
  if(hearing!==-1){
    if(choice==='yes'){const {retryStep,notice,...rest}=state;return {...rest,scene:'connected'};}
    if(choice==='no'){
      if(hearing<3)return next(hearingScenes[hearing+1]);
      // Only the first ten misses matter. After that, cycle a bounded set of reads.
      const retryStep=hearing===3?4:state.retryStep===13?11:state.retryStep+1;
      return next('retry-loop',{retryStep});
    }
    return state;
  }
  if(Object.hasOwn(beatTwoRoutes,state.scene)){
    const branches=beatTwoRoutes[state.scene];
    return Object.hasOwn(branches,choice)?next(branches[choice]):state;
  }
  switch(state.scene){
    case 'connected': if(choice==='continue')return next('microwave'); break;
    case 'microwave': case 'microwave-too-long':
      if(microwaveChoices.includes(choice))return next('microwave-wait',{minutes:choice});
      if(microwaveVoiceChoices.includes(choice))return next('microwave-too-long');
      break;
    case 'microwave-wait': if(choice==='continue'&&microwaveResult[state.minutes])return next(microwaveResult[state.minutes]); break;
    case 'microwave-cold': case 'microwave-right': case 'microwave-hot': if(choice==='continue')return next('control-arrive'); break;
    case 'control-arrive': if(choice==='continue')return next('control-code'); break;
    case 'control-code': if(choice==='continue')return next('control-app'); break;
    case 'control-app': if(choice==='continue')return next('control-lottery',{lotteryDigits:[]}); break;
    case 'control-lottery': {
      if(!digitWords.includes(choice))break;
      const echoDigit=digitWords.indexOf(choice);
      const lotteryDigits=[...(state.lotteryDigits??[]),echoDigit];
      return next(lotteryDigits.length===7?'control-done':'control-lottery',{lotteryDigits,echoDigit});
    }
    case 'control-done': if(choice==='continue')return next('dorm-start'); break;
    case 'dorm-start': if(['yes','no'].includes(choice))return next(`dorm-plant-${choice}`); break;
    case 'dorm-plant-yes': case 'dorm-plant-no': if(choice==='continue')return next('dorm-pizza'); break;
    case 'dorm-pizza': if(['yes','no'].includes(choice))return next(`dorm-pizza-${choice}`); break;
    case 'dorm-pizza-yes': case 'dorm-pizza-no': if(choice==='continue')return next('dorm-laundry'); break;
    case 'dorm-laundry': if(['yes','no'].includes(choice))return next(`dorm-laundry-${choice}`); break;
    case 'name':
      if(choice==='no')return next('help');
      if(choice==='yes')return state.nameChecks ? next('paused') : next('name',{nameChecks:1,notice:'Nico and Mira used their own call signs. They haven’t said yours.'}); break;
    case 'help': if(choice==='yes')return next('door'); if(choice==='no')return next('leave'); break;
    case 'door': if(choice==='yes')return next('open',{outcome:'open'}); if(choice==='no')return next('closed',{outcome:'closed'}); break;
    case 'open':case 'closed': if(choice==='continue')return next('ballot'); break;
  }
  return state;
}
export function resultFor(outcome){
  return outcome==='open'?'The neighbor has a seat and a vote. The building recorded Nico reopening the room.':outcome==='closed'?'The room stays off the building log. The neighbor was heard but couldn’t vote.':null;
}

export const recordedScenes = Object.freeze([...openingRecordings,...Object.keys(microwave),...Object.keys(beatOne),...Object.keys(beatTwo),'name','help','door','open','closed','ballot','leave']);
export const outsideAudioPath=scene=>recordedScenes.includes(scene)?`./audio/outside-line/${scene==='hear'?'opening-hear':scene}.mp3`:null;

function recordingKey(state){return state.scene==='retry-loop'?hearingRetry(state.retryStep):state.scene;}
export function outsideBeat(state){
  const id=recordingKey(state);
  const beat=hearingRetries[id]??episode[id];
  const result={...beat,clip:outsideAudioPath(id),lineStarts:outsideLineStarts[id]??microwaveLineStarts[id]??beatOneLineStarts[id]??beatTwoLineStarts[id]};
  if(id==='control-code'&&state.code){
    result.lines=[...beat.lines,['Grant',state.code.split('').join(' ')+'.']];
    result.extraClips=grantCodeRead(state.code);
  }
  if(id==='hear')result.leadIn={clip:'./audio/outside-line/line-start.mp3',caption:'[A startup chime. The line opens.]'};
  if(id==='control-arrive'||id==='dorm-start'||beatTwoSettings.includes(id))result.leadIn={clip:'./audio/outside-line/line-switch.mp3',caption:'[The line cuts with radio static and beeps. A rising chime signals the new connection.]'};
  if(Number.isInteger(state.echoDigit)&&(id==='control-lottery'||id==='control-done')){
    result.leadIn={clip:`./audio/outside-line/sam-digit-${state.echoDigit}.mp3`,caption:`Sam: ${state.echoDigit}.`};
  }
  if(id==='control-lottery'){
    const n=state.lotteryDigits?.length??0;
    result.question=`Digit ${n+1} of 7.`;result.choices=digitWords;
    if(n){result.clip=null;result.lines=[['Sam',`${state.lotteryDigits.at(-1)}.`]];}
  }
  return result;
}

export function outsideChoices(state){
  const beat=outsideBeat(state);
  return beat.choices??(beat.question?['yes','no']:[]);
}
export const outsidePlaytestEnd = 'End of this playtest. Later beats are not included.';

export function outsideVoiceChoices(state){return ['microwave','microwave-too-long'].includes(state.scene)?microwaveVoiceChoices:outsideChoices(state);}

export const outsideSaveKey='voicedriver.outside-line.save.v1';
const liveScenes=new Set([...hearingScenes,'connected',...Object.keys(microwave),...Object.keys(beatOne),...Object.keys(beatTwo)]);
export function outsideCheckpoint(state){
 if(!state||!liveScenes.has(state.scene)||typeof state.code!=='string'||!/^[1-9]\d{3}$/.test(state.code))return null;
 const {scene,code,lotteryDigits,retryStep,minutes,echoDigit,leadInPlayed}=state;
 if(!Array.isArray(lotteryDigits)||lotteryDigits.length>7||lotteryDigits.some(n=>!Number.isInteger(n)||n<0||n>9))return null;
 if(scene==='retry-loop'&&(!Number.isInteger(retryStep)||retryStep<4||retryStep>13))return null;
 if(scene==='microwave-wait'&&!microwaveChoices.includes(minutes))return null;
 if(scene==='control-lottery'&&lotteryDigits.length>=7||scene==='control-done'&&lotteryDigits.length!==7)return null;
 return {...initialState,scene,code,lotteryDigits:[...lotteryDigits],
  ...(scene==='retry-loop'?{retryStep}:{}),...(microwaveChoices.includes(minutes)?{minutes}:{}),
  ...(['control-lottery','control-done'].includes(scene)&&lotteryDigits.length>0&&echoDigit===lotteryDigits.at(-1)?{echoDigit}:{}),
  ...(leadInPlayed===true?{leadInPlayed:true}:{})};
}
export function readOutsideCheckpoint(storage){
 try{return outsideCheckpoint(JSON.parse(storage.getItem(outsideSaveKey)));}catch{return null;}
}
