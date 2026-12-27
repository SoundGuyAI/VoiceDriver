import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lineConnections,outsideConnectCue} from '../outside-connect.js';
import {grantCodeRead} from '../outside-beat-one.js';
import {episode,initialState,startOutside,nextState,resultFor,recordedScenes,outsideBeat,outsideCheckpoint,readOutsideCheckpoint,outsideSaveKey} from '../outside-line.js';
const run=(...commands)=>commands.reduce(nextState,initialState);
const heard=['yes','continue'];
const old=()=>({scene:'name',nameChecks:0,outcome:null});
const runOld=(...commands)=>commands.reduce(nextState,old());
test('both door choices reach one ballot and remember different consequences',()=>{
 for(const answer of ['yes','no']){
  const state=runOld('no','yes',answer,'continue');
  assert.equal(state.scene,'ballot');
  assert.equal(state.outcome,answer==='yes'?'open':'closed');
 }
 assert.notEqual(resultFor('open'),resultFor('closed'));
});
test('No never exits the hearing loop, and any explicit Yes takes the same path',()=>{
 const openings=['hear','retry-setting','retry-mic','retry-one'];
 const unique=new Set();let state=initialState;let recoveryCount=0;let previousClip;
 for(let step=0;step<120;step++){
  assert.equal(state.scene,openings[step]??'retry-loop');
  const beat=outsideBeat(state);
  assert.ok(beat.clip);assert.ok(beat.question);assert.notEqual(beat.clip,previousClip);
  if(step<4)assert.equal(beat.lines.at(-1)[1].includes('Yes or no.'),step===3);
  if(step>=1&&step<=10)unique.add(beat.clip);
  if(beat.clip.endsWith('/retry-keep-trying.mp3')){assert.equal(step,10);recoveryCount++;}
  previousClip=beat.clip;
  const connected=nextState(state,'yes');assert.deepEqual(connected,{...initialState,scene:'connected'});
  assert.equal(outsideBeat(connected).question,undefined);
  assert.equal(nextState(connected,'continue').scene,'microwave');
  assert.equal(nextState(connected,'no'),connected);
  for(const silence of [undefined,'','timeout'])assert.equal(nextState(state,silence),state);
  assert.equal(state.outcome,null);
  state=nextState(state,'no');
 }
 assert.equal(unique.size,10);assert.equal(recoveryCount,1);
});
test('the existing word check retries once and refusal still ends without a vote',()=>{
 assert.equal(runOld('yes').scene,'name');assert.equal(runOld('yes','yes').scene,'paused');
 assert.equal(runOld('no','no').scene,'leave');assert.equal(runOld('no','no').outcome,null);
});
test('unsupported input and silence never advance a scene',()=>{
 const state=runOld('no','yes');
 for(const input of [undefined,'','left','yes no','continue','one'])assert.equal(nextState(state,input),state);
 assert.equal(recordedScenes.length,60);assert.equal(new Set(recordedScenes).size,recordedScenes.length);
});

test('all three microwave numbers play the same conversation and end at their own payoff',()=>{
 for(const [word,result] of [['one','microwave-cold'],['two','microwave-right'],['three','microwave-hot']]){
  const prompt=run(...heard);assert.equal(prompt.scene,'microwave');
  for(const reject of ['yes','no','zero',undefined,'continue'])assert.equal(nextState(prompt,reject),prompt);
  const wait=nextState(prompt,word);assert.equal(wait.minutes,word);assert.equal(wait.scene,'microwave-wait');
  assert.equal(nextState(wait,word),wait);
  const done=nextState(wait,'continue');assert.equal(done.scene,result);assert.ok(outsideBeat(done).action);
  for(const input of ['yes','no','one','two','three'])assert.equal(nextState(done,input),done);
  assert.equal(nextState(done,'continue').scene,'control-arrive');
 }
});

test('control room code originates in the run, cleaner digits come only from the player',()=>{
 const start=startOutside('2704'); const steps=['no','yes','continue','one','continue','continue','continue'];
 let state=steps.reduce(nextState,start);assert.equal(state.scene,'control-code');
 assert.equal(state.code,'2704');assert.deepEqual(outsideBeat(state).extraClips.map(s=>s.split('/').at(-1)),['control-digit-2-v02.mp3','control-digit-7-v08.mp3','control-digit-0-v07.mp3','control-digit-4-v04.mp3']);
 state=['continue','continue'].reduce(nextState,state);assert.equal(state.scene,'control-lottery');
 for(const invalid of [undefined,'yes','continue','123','left'])assert.equal(nextState(state,invalid),state);
 const words=['zero','zero','two','two','nine','four','zero'];
 for(let i=0;i<words.length;i++){assert.equal(outsideBeat(state).question,`Digit ${i+1} of 7.`);state=nextState(state,words[i]);assert.equal(outsideBeat(state).leadIn?.clip, `./audio/outside-line/sam-digit-${[0,0,2,2,9,4,0][i]}.mp3`);}
 assert.equal(state.scene,'control-done');assert.match(outsideBeat(state).lines[0][1],/seven numbers. Thank you/);assert.deepEqual(state.lotteryDigits,[0,0,2,2,9,4,0]);assert.equal(state.code,'2704');
 const other=startOutside('1092');assert.deepEqual(other.lotteryDigits,[]);assert.notEqual(other.code,state.code);
});
test('dorm gives three first-beat turns before the line returns to the kitchen',()=>{
 for(const word of ['yes','no']){
  let state={...startOutside('9000'),scene:'dorm-start'};
  for(const question of ['dorm-start','dorm-pizza','dorm-laundry']){
   assert.equal(state.scene,question);assert.equal(nextState(state,'one'),state);
   state=nextState(state,word);
   assert.ok(state.scene.endsWith(word));
   if(question!=='dorm-laundry')state=nextState(state,'continue');
  }
  assert.equal(outsideBeat(state).playtestEnd,undefined);assert.equal(nextState(state,'continue').scene,'kitchen-letters');
 }
});

test('all 64 second-beat answer combinations rejoin without guessing an admission or changing the ticket',()=>{
 const prompts=['kitchen-letters','kitchen-guess','control-simple','control-sentience','dorm-socks','dorm-crush'];
 const answers=['kitchen-open','kitchen-guess','control-biology','control-sentience','dorm-socks','dorm-crush'];
 const ticket=[2,4,4,8,0,7,2];
 for(let pattern=0;pattern<64;pattern++){
  let state={...startOutside('4418'),scene:'kitchen-letters',lotteryDigits:ticket};
  for(const [i,id] of prompts.entries()){
   assert.equal(state.scene,id);assert.ok(outsideBeat(state).question);
   assert.deepEqual(outsideCheckpoint(state).lotteryDigits,ticket);
   for(const invalid of ['continue','one','yes no',undefined,''])assert.equal(nextState(state,invalid),state);
   const word=pattern&(1<<i)?'yes':'no';
   state=nextState(state,word);assert.equal(state.scene,`${answers[i]}-${word}`);
   if(id==='dorm-crush')assert.match(outsideBeat(state).lines[0][1],/But, yeah/);
   state=nextState(state,'continue');
   if(i===1||i===3){assert.ok(outsideBeat(state).lines[0]);state=nextState(state,'continue');}
  }
  assert.equal(state.scene,'dorm-wrap');assert.equal(outsideBeat(state).playtestEnd,true);
  assert.equal(nextState(state,'yes'),state);assert.deepEqual(state.lotteryDigits,ticket);assert.equal(state.code,'4418');
 }
});
test('numbers above three retry the kitchen question without selecting a duration',()=>{
 const prompt=run(...heard);
 const tried=nextState(nextState(prompt,'four'),'long-number');
 assert.equal(tried.scene,'microwave-too-long');assert.equal(tried.minutes,undefined);
 assert.match(outsideBeat(tried).lines[0][1],/too long/);
 assert.equal(nextState(tried,'two').minutes,'two');
});

test('the opening has its own start chime and only setting changes have the disconnect/connect cue',()=>{
 const initial=startOutside('1234');
 assert.match(outsideBeat(initial).leadIn.clip,/line-hold-01\.mp3$/);
 let state=initial;const transitions=[];
 for(const word of ['no','yes','continue','one','continue','continue','continue','continue','continue',...Array(7).fill('zero'),'continue','yes','continue','no','continue','yes','continue','yes','continue','no','continue','continue','no','continue','yes','continue','continue']){
  state=nextState(state,word);
  if(/line-hold-0[2-6]\.mp3$/.test(outsideBeat(state).leadIn?.clip??''))transitions.push(state.scene);
 }
 assert.deepEqual(transitions,['control-arrive','dorm-start','kitchen-letters','control-simple','dorm-socks']);
});

test('every connection gets its own hold cue, and no retry or Sam echo gets one',()=>{
 const keys=lineConnections.map(({id})=>outsideConnectCue(id)?.clip);
 assert.equal(keys.length,6);assert.equal(new Set(keys).size,6);
 assert.deepEqual(lineConnections.map(({room,firstBar})=>[room,firstBar]),[
  ['kitchen',0],['control',0],['dorm',0],['kitchen',2],['control',2],['dorm',2],
 ]);
 for(const [i,key] of keys.entries())assert.ok(key.endsWith(`line-hold-0${i+1}.mp3`));
 for(const scene of ['retry-setting','retry-loop','connected','control-lottery','dorm-crush'])assert.equal(outsideConnectCue(scene),undefined);
});
test('Outside Line checkpoints preserve story choices but reject invalid or unrelated stored state',()=>{
 const {code,scene}=startOutside('8751');
 const valid={scene:'control-lottery',code,lotteryDigits:[0,2,2],echoDigit:2,leadInPlayed:true};
 const saved=outsideCheckpoint(valid);assert.deepEqual(saved.lotteryDigits,[0,2,2]);assert.equal(saved.echoDigit,2);assert.equal(saved.leadInPlayed,true);
 assert.deepEqual(readOutsideCheckpoint({getItem:key=>key===outsideSaveKey?JSON.stringify(valid):null}),saved);
 for(const bad of [{...valid,code:'oops'},{...valid,scene:'help'},{...valid,lotteryDigits:[10]},{...valid,lotteryDigits:Array(7).fill(0)},{...valid,scene:'control-done'},{...valid,scene:'retry-loop',retryStep:99}])assert.equal(outsideCheckpoint(bad),null);
 assert.equal(readOutsideCheckpoint({getItem(){throw Error('denied');}}),null);
});


test('Grant opens and closes the code naturally, varying the middle even for repeated digits',()=>{
 const exposures=new Map();
 for(let n=1000;n<10000;n++){
  const code=String(n);const choices=grantCodeRead(code);
  assert.deepEqual(grantCodeRead(code),choices);assert.equal(choices.length,4);
  const parts=choices.map(x=>x.match(/control-digit-(\d)-v(\d{2})\.mp3$/).slice(1));
  assert.equal(parts.map(([d])=>d).join(''),code);assert.equal(parts[0][1],'02');assert.equal(parts[3][1],'04');
  assert.equal(new Set(parts.map(([,v])=>v)).size,4);
  for(const [d,v] of parts.slice(1,3)){if(!exposures.has(d))exposures.set(d,new Set());exposures.get(d).add(v);}
 }
 assert.equal(exposures.size,10);for(const variants of exposures.values())assert.equal(variants.size,8);
 assert.deepEqual(grantCodeRead('1111').map(s=>s.match(/v(\d{2})/)[1]),['02','09','05','04']);
 for(const bad of [null,'','0001','55555','abcd'])assert.deepEqual(grantCodeRead(bad),[]);
});
