import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dungeonRows,outsideRows} from '../story-tree-data.js';
import {jumpMap,mapOptions,mapScene,startMap} from '../map-playback-model.js';
for(const [kind,rows] of [['outside',outsideRows],['dungeon',dungeonRows]])test(`all ${kind} nodes are valid jump targets; every decision matches the displayed tree`,()=>{
 const items=new Map(rows.flat().map(n=>[n.id,n]));
 const initial=startMap(kind);
 for(const [id,node] of items){
  const target=jumpMap(kind,id,initial);assert.ok(target,id);assert.equal(target.id,id);assert.equal(mapScene(kind,target).title,node.title);
  for(const {next} of mapOptions(kind,target))if(next.id!==id)assert.ok(node.edges.some(e=>e.to===next.id),`${id} -> ${next.id}`);
 }
 assert.equal(jumpMap(kind,'bogus',initial),undefined);
});
test('outside map keeps retrying and shares one weak connection without choosing for the player',()=>{
 const initial=startMap('outside'), next=(s,w)=>mapOptions('outside',s).find(c=>c.word===w).next;
 let at=initial;
 for(const id of ['hear','retry-setting','retry-mic','retry-one']){
  assert.equal(at.id,id);const connected=next(at,'yes');assert.equal(connected.id,'connected');
  assert.equal(mapScene('outside',connected).autoContinue,true);
  assert.equal(next(connected,'continue').id,'microwave');at=next(at,'no');
 }
 let nearGiveUp=0;
 for(let i=4;i<=20;i++){
  assert.equal(at.id,'retry-loop');assert.equal(next(at,'yes').id,'connected');
  if(mapScene('outside',at).clip.endsWith('/retry-keep-trying.mp3')){assert.equal(i,10);nearGiveUp++;}
  at=next(at,'no');
 }
 assert.equal(nearGiveUp,1);
 assert.equal(mapOptions('outside',at).length,2);
 for(const [word,result] of [['one','cold'],['two','right'],['three','hot']]){
  const wait=next(next(next(at,'yes'),'continue'),word);assert.equal(wait.id,`wait-${word}`);
  const payoff=next(wait,'continue');assert.equal(payoff.id,`microwave-${result}`);
  assert.equal(next(payoff,'continue').id,'control-arrive');
  assert.deepEqual(jumpMap('outside',payoff.id,initial),payoff);
 }
});
test('dungeon jumps can preserve clues, and placeholder cards continue to real matching narration',()=>{
 const initial=startMap('dungeon'),next=(s,w)=>mapOptions('dungeon',s).find(c=>c.word===w).next;
 const inspect=jumpMap('dungeon','inspect',initial),known=next(inspect,'one');
 const approach=jumpMap('dungeon','sluice-cleared',known);
 assert.equal(approach.story.inspected,'dial');assert.equal(mapScene('dungeon',approach).clip,null);
 assert.match(mapScene('dungeon',next(approach,'continue')).clip,/lantern-sluice-cleared.mp3$/);
 assert.equal(jumpMap('dungeon','inspect',approach,[inspect]),inspect);
});

test('Outside map does not fabricate ticket digits when jumping to a later scene',()=>{
 const initial=startMap('outside','6028');
 const prompt=jumpMap('outside','control-lottery',initial);
 const first=mapOptions('outside',prompt).find(c=>c.word==='zero').next;
 const last=jumpMap('outside','dorm-laundry-no',first);
 assert.equal(last.story.code,'6028');assert.deepEqual(last.story.lotteryDigits,[0]);
 const returned=jumpMap('outside','control-lottery',last,[prompt]);
 assert.deepEqual(returned.story.lotteryDigits,[0]);
 assert.equal(mapScene('outside',returned).question,'Digit 2 of 7.');
});
