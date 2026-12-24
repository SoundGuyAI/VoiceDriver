import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseCommand,classify} from '../logic.js';
import {startDungeon,dungeonClip,dungeonView,dungeonAnswer,readDungeon,saveDungeon,resetDungeon} from '../dungeon.js';
const run=(...words)=>words.reduce(dungeonAnswer,startDungeon());
test('directional character creation and contextual inspection feed one bounded dungeon route',()=>{
 const d=run('right','down','yes','one','left','yes','no');
 assert.deepEqual([d.scene,d.ancestry,d.role,d.inspected,d.path,d.ending],['ending','dwarf','wizard','dial','sluice-cleared','leave']);
 const x=run('left','up','yes','five','right','yes','yes');
 assert.deepEqual([x.ancestry,x.role,x.inspected,x.path,x.ending],['elf','warrior','niche','door-opened','carry']);
 assert.notEqual(dungeonView(d).line,dungeonView(x).line);
});
test('only visible commands advance and silence never saves a branch',()=>{
 const s=run('right','up','yes');for(const word of ['yes','no','left','right','two','go left',undefined])assert.equal(dungeonAnswer(s,word),s);
 const j=run('right','up','no');assert.equal(dungeonAnswer(j,'one'),j);assert.equal(dungeonAnswer(j,'left').scene,'sluice');
});
test('one local versioned save resumes exact state, reset preserves other games, storage failure is explicit',()=>{
 const m=new Map([['other-story','safe']]); const disk={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const state=run('left','up','yes','five');assert.equal(saveDungeon(disk,state),true);assert.deepEqual(readDungeon(disk).state,state);
 assert.equal(resetDungeon(disk).available,true);assert.deepEqual(readDungeon(disk).state,startDungeon());assert.equal(m.get('other-story'),'safe');
 assert.equal(saveDungeon({},state),false);assert.equal(readDungeon({}).available,false);
});

test('numeric words and exact forms are available only in the dungeon inspection window',()=>{
 const labels=['yes','one','five','_unknown_'];
 assert.equal(parseCommand('1'),null);assert.equal(parseCommand('five'),null);
 assert.equal(parseCommand('1.',['one','five']),'one');assert.equal(parseCommand('five',['yes','no']),null);assert.equal(parseCommand('go right',['left','right']),null);
 assert.equal(classify(labels,[.01,.92,.06,.01],.8).word,null);assert.equal(classify(labels,[.01,.92,.06,.01],.8,['one','five']).word,'one');
 assert.equal(classify(labels,[.9,.02,.07,.01],.8,['one','five']).word,null);
});
test('every reachable state has a fixed, deterministic narration key',()=>{
 const visit=new Map(),clips=new Map(),queue=[startDungeon()];
 while(queue.length){const s=queue.shift(),key=JSON.stringify(s);if(visit.has(key))continue;visit.set(key,true);const scene=dungeonView(s),asset=dungeonClip(s);if(clips.has(asset))assert.equal(scene.line,clips.get(asset));clips.set(asset,scene.line);for(const c of scene.choices)queue.push(dungeonAnswer(s,c.word));}
 assert.equal(clips.size,15);assert.ok(visit.size>100);
});

test('slabs choose the character with scene-scoped directions without changing existing saves',()=>{
 const a=startDungeon();for(const word of ['yes','no','up','down'])assert.equal(dungeonAnswer(a,word),a);
 const r=dungeonAnswer(a,'left');assert.equal(r.ancestry,'elf');assert.equal(dungeonAnswer(a,'right').ancestry,'dwarf');
 for(const word of ['yes','no','left','right'])assert.equal(dungeonAnswer(r,word),r);
 assert.equal(dungeonAnswer(r,'up').role,'warrior');assert.equal(dungeonAnswer(r,'down').role,'wizard');
 const labels=['up','down','left','right'];assert.equal(parseCommand('up'),null);assert.equal(classify(labels,[.94,.01,.02,.03]).word,null);
 assert.equal(parseCommand('up',['up','down']),'up');assert.equal(classify(labels,[.94,.01,.02,.03],.8,['up','down']).word,'up');
 const saved={version:1,scene:'role',ancestry:'dwarf',role:null,inspected:null,path:null,ending:null};
 assert.deepEqual(readDungeon({getItem:()=>JSON.stringify(saved)}).state,saved);
 assert.equal(dungeonAnswer(saved,'down').ancestry,'dwarf');
});
