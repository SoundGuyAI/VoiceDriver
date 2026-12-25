import {test} from 'node:test';
import assert from 'node:assert/strict';
import { outsideRows,dungeonRows,collectDungeonMap,validateTree } from '../story-tree-data.js';
test('outside connected tree represents the retry loop and three microwave payoffs',()=>{
  const t=validateTree(outsideRows);assert.equal(t.size,48);
  for(const [from,to] of [['hear','retry-setting'],['retry-setting','retry-mic'],['retry-mic','retry-one'],['retry-one','retry-loop']]){
   assert.deepEqual(t.get(from).node.edges.map(e=>e.to),['connected',to]);
  }
  assert.deepEqual(t.get('connected').node.edges.map(e=>e.to),['microwave']);
  assert.deepEqual(t.get('retry-loop').node.edges.map(e=>e.to),['connected']);
  assert.match(t.get('retry-loop').node.note,/No stays on this card/);
  assert.deepEqual(t.get('microwave').node.edges.map(e=>e.to),['wait-one','wait-two','wait-three']);
  for(const [word,result] of [['one','cold'],['two','right'],['three','hot']]){
   assert.deepEqual(t.get(`wait-${word}`).node.edges.map(e=>e.to),[`microwave-${result}`]);
   assert.deepEqual(t.get(`microwave-${result}`).node.edges.map(e=>e.to),['control-arrive']);
  }
});
test('beat two returns to all three settings; opposite answers rejoin their shared scene',()=>{
 const tree=validateTree(outsideRows);const out=id=>tree.get(id).node.edges.map(x=>x.to);
 for(const word of ['yes','no'])assert.deepEqual(out(`dorm-laundry-${word}`),['kitchen-letters']);
 for(const [question,stem,after] of [
  ['kitchen-letters','kitchen-open','kitchen-guess'],['kitchen-guess','kitchen-guess','kitchen-wrap'],
  ['control-simple','control-biology','control-sentience'],['control-sentience','control-sentience','control-wrap'],
  ['dorm-socks','dorm-socks','dorm-crush'],['dorm-crush','dorm-crush','dorm-wrap'],
 ]){
  assert.deepEqual(out(question),[`${stem}-yes`,`${stem}-no`]);
  for(const word of ['yes','no'])assert.deepEqual(out(`${stem}-${word}`),[after]);
 }
 assert.deepEqual(out('kitchen-wrap'),['control-simple']);assert.deepEqual(out('control-wrap'),['dorm-socks']);
 assert.deepEqual(out('dorm-wrap'),[]);assert.ok(Math.max(...outsideRows.map(row=>row.length))<=3);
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
