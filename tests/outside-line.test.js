import {test} from 'node:test';
import assert from 'node:assert/strict';
import {episode,initialState,nextState,resultFor,recordedScenes,outsideBeat} from '../outside-line.js';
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
  if(step<4)unique.add(beat.clip);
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
 assert.equal(unique.size,4);assert.equal(recoveryCount,1);
});
test('the existing word check retries once and refusal still ends without a vote',()=>{
 assert.equal(runOld('yes').scene,'name');assert.equal(runOld('yes','yes').scene,'paused');
 assert.equal(runOld('no','no').scene,'leave');assert.equal(runOld('no','no').outcome,null);
});
test('unsupported input and silence never advance a scene',()=>{
 const state=runOld('no','yes');
 for(const input of [undefined,'','left','yes no','continue','one'])assert.equal(nextState(state,input),state);
 assert.equal(recordedScenes.length,20);assert.equal(new Set(recordedScenes).size,recordedScenes.length);
});

test('all three microwave numbers play the same conversation and end at their own payoff',()=>{
 for(const [word,result] of [['one','microwave-cold'],['two','microwave-right'],['three','microwave-hot']]){
  const prompt=run(...heard);assert.equal(prompt.scene,'microwave');
  for(const reject of ['yes','no','four',undefined,'continue'])assert.equal(nextState(prompt,reject),prompt);
  const wait=nextState(prompt,word);assert.equal(wait.minutes,word);assert.equal(wait.scene,'microwave-wait');
  assert.equal(nextState(wait,word),wait);
  const done=nextState(wait,'continue');assert.equal(done.scene,result);assert.ok(outsideBeat(done).playtestEnd);
  for(const input of ['continue','yes','no','one','two','three'])assert.equal(nextState(done,input),done);
 }
});
