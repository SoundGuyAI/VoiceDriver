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
test('outside preserves retries, distinct pauses, and the chosen ballot outcome',()=>{
 const initial=startMap('outside');const no=s=>mapOptions('outside',s).find(c=>c.word==='no').next;
 assert.equal(no(initial).id,'hear');assert.equal(no(no(initial)).id,'pause-hear');
 const open=jumpMap('outside','open',initial);const closed=jumpMap('outside','closed',initial);
 assert.equal(jumpMap('outside','ballot',closed).story.outcome,'closed');
 assert.equal(jumpMap('outside','ballot',open).story.outcome,'open');
});
test('dungeon jumps can preserve clues, and placeholder cards continue to real matching narration',()=>{
 const initial=startMap('dungeon'),next=(s,w)=>mapOptions('dungeon',s).find(c=>c.word===w).next;
 const inspect=jumpMap('dungeon','inspect',initial),known=next(inspect,'one');
 const approach=jumpMap('dungeon','sluice-cleared',known);
 assert.equal(approach.story.inspected,'dial');assert.equal(mapScene('dungeon',approach).clip,null);
 assert.match(mapScene('dungeon',next(approach,'continue')).clip,/lantern-sluice-cleared.mp3$/);
 assert.equal(jumpMap('dungeon','inspect',approach,[inspect]),inspect);
});
