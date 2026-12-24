import {test} from 'node:test';
import assert from 'node:assert/strict';
import { outsideRows,dungeonRows,collectDungeonMap,validateTree } from '../story-tree-data.js';
test('outside connected tree represents both retries, the refusal, and the shared ballot',()=>{
  const t=validateTree(outsideRows);assert.equal(t.size,14);
  for(const [from,to] of [['hear','retry-setting'],['retry-setting','retry-mic'],['retry-mic','retry-one'],['retry-one','opening-limit']]){
   assert.deepEqual(t.get(from).node.edges.map(e=>e.to),['connected',to]);
  }
  assert.deepEqual(t.get('connected').node.edges.map(e=>e.to),['name']);
  assert.equal(t.get('opening-limit').node.edges.length,0);
  assert.deepEqual(t.get('name').node.edges.map(e=>e.to),['help','pause-name']);assert.match(t.get('name').node.note,/Yes once/);
  assert.deepEqual(t.get('help').node.edges.map(e=>e.to),['door','leave']);
  assert.deepEqual(t.get('door').node.edges.map(e=>e.to),['open','closed']);
  for(const id of ['open','closed'])assert.equal(t.get(id).node.edges.at(0).to,'ballot');
});
test('dungeon connected tree covers all live state variants, commanded forks and endings',()=>{
 const tree=validateTree(dungeonRows);const engine=collectDungeonMap();assert.equal(engine.states,131);
 const actual=[...engine.clips.values()].flatMap(m=>[...m.values()].map(x=>x.line)).sort();
 const shown=[...tree.values()].flatMap(({node})=>(node.lines||[]).flatMap(x=>x.lines)).sort();assert.deepEqual(shown,actual);assert.equal(shown.length,15);
 const route=id=>tree.get(id).node.edges.map(e=>[e.label,e.to]);assert.deepEqual(route('ancestry'),[['Left / right','role']]);assert.deepEqual(route('role'),[['Up / down','foyer']]);
 assert.deepEqual(route('foyer'),[['Yes','inspect'],['No','skip-inspect']]);assert.deepEqual(route('skip-inspect'),[[null,'junction']]);
 assert.deepEqual(route('junction'),[['Left','sluice'],['Right','stair']]);assert.deepEqual(route('lantern'),[['Yes','ending-carry'],['No','ending-leave']]);
 assert.deepEqual(route('sluice'),[['Yes + clue','sluice-cleared'],['Else','dry-steps']]);
 assert.deepEqual(route('stair'),[['No','dry-steps'],['Yes','door-opened']]);
 for(const id of ['sluice-cleared','dry-steps','door-opened'])assert.deepEqual(route(id),[[null,'lantern']]);
 assert.deepEqual([...engine.arrivals.get('sluice:yes')].sort(),['dry-steps','sluice-cleared']);
 assert.equal(tree.get('lantern').node.lines.length,3);assert.equal(tree.get('stair').node.lines.length,3);
});

test('graph rejects four parallel nodes, detached nodes, backward links, skipped rows, and unknown edges',()=>{
 const open={id:'start',title:'Start',summary:'Opening',edges:[{to:'a',label:'Answer',description:'Follow the route.'}]};
 const leaf=id=>({id,title:id,summary:'Destination',edges:[]});
 const m=()=>[[structuredClone(open)],[leaf('a')]];
 const four=m();four[1].push(...['b','c','d'].map(leaf));assert.throws(()=>validateTree(four),/three nodes/);
 const falseJoin=m();falseJoin[0][0].edges[0]={to:'later',label:'Yes',description:'Bad jump.',joinEarly:true};falseJoin.push([leaf('later')]);assert.throws(()=>validateTree(falseJoin),/Invalid edge/);
 const orphan=m();orphan[1].push(leaf('b'));assert.throws(()=>validateTree(orphan),/Unreachable/);
 for(const route of ['start','missing','later']){const wrong=m();wrong.push([leaf('later')]);wrong[0][0].edges[0].to=route;assert.throws(()=>validateTree(wrong),/Invalid edge/);}
});
