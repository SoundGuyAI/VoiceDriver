import {test} from 'node:test';
import assert from 'node:assert/strict';
import {episode,initialState,nextState,resultFor,recordedScenes,outsideAudioPath,openingLimitMessage} from '../outside-line.js';
const run=(...commands)=>commands.reduce(nextState,initialState);
const heard=['yes','continue'];
test('both door choices reach one ballot and remember different consequences',()=>{
 for(const answer of ['yes','no']){
  const state=run(...heard,'no','yes',answer,'continue');
  assert.equal(state.scene,'ballot');
  assert.equal(state.outcome,answer==='yes'?'open':'closed');
 }
 assert.notEqual(resultFor('open'),resultFor('closed'));
});
test('distinct hearing retries never replay startup and every yes joins one weak connection',()=>{
 const progression=['hear','retry-setting','retry-mic','retry-one'];
 let state=initialState;
 for(const scene of progression){
  assert.equal(state.scene,scene);
  const connected=nextState(state,'yes');assert.equal(connected.scene,'connected');
  assert.equal(episode[connected.scene].question,undefined);
  assert.equal(nextState(connected,'continue').scene,'name');
  assert.equal(nextState(connected,'no'),connected);
  for(const silence of [undefined,'','timeout'])assert.equal(nextState(state,silence),state);
  state=nextState(state,'no');
 }
 assert.equal(new Set(progression.map(id=>episode[id].question)).size,progression.length);
 assert.equal(new Set(progression.map(outsideAudioPath)).size,progression.length);
 assert.equal(state.scene,'opening-limit');assert.equal(state.notice,openingLimitMessage);
 assert.equal(state.outcome,null);assert.equal(outsideAudioPath(state.scene),null);
 for(const word of ['yes','no','continue'])assert.equal(nextState(state,word),state);
});
test('the existing word check retries once and refusal still ends without a vote',()=>{
 assert.equal(run(...heard,'yes').scene,'name');assert.equal(run(...heard,'yes','yes').scene,'paused');
 assert.equal(run(...heard,'no','no').scene,'leave');assert.equal(run(...heard,'no','no').outcome,null);
});
test('unsupported input and silence never advance a scene',()=>{
 const state=run(...heard,'no','yes');
 for(const input of [undefined,'','left','yes no','continue','one'])assert.equal(nextState(state,input),state);
 assert.deepEqual(recordedScenes,Object.keys(episode).filter(id=>!['paused','opening-limit'].includes(id)));
});
