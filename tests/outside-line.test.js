import {test} from 'node:test';
import assert from 'node:assert/strict';
import {episode,initialState,nextState,resultFor,recordedScenes} from '../outside-line.js';
const run=(...commands)=>commands.reduce(nextState,initialState);
test('both door choices reach one ballot and remember different consequences',()=>{
 for(const answer of ['yes','no']){
  const state=run('yes','no','yes',answer,'continue');
  assert.equal(state.scene,'ballot');
  assert.equal(state.outcome,answer==='yes'?'open':'closed');
 }
 assert.notEqual(resultFor('open'),resultFor('closed'));
});
test('hearing and word checks retry once and then pause; refusal ends without a vote',()=>{
 assert.equal(run('no').scene,'hear');assert.equal(run('no','no').scene,'paused');
 assert.equal(run('yes','yes').scene,'name');assert.equal(run('yes','yes','yes').scene,'paused');
 assert.equal(run('yes','no','no').scene,'leave');assert.equal(run('yes','no','no').outcome,null);
});
test('unsupported input and silence never advance a scene',()=>{
 const state=run('yes','no','yes');
 for(const input of [undefined,'','left','yes no','continue','one'])assert.equal(nextState(state,input),state);
 assert.deepEqual(recordedScenes,Object.keys(episode).filter(id=>id!=='paused'));
});
