import { episode, initialState, nextState, resultFor } from './outside-line.js';
import { dungeonAnswer, dungeonClip, dungeonView, startDungeon } from './dungeon.js';

const edge=(to,label,description)=>({to,label,description});
const node=(id,title,summary,edges=[],options={})=>({id,title,summary,edges,...options});
const episodeLines=id=>{const scene=episode[id];return [...(scene.cue?[`Scene direction: ${scene.cue}`]:[]),...scene.lines.map(([who,line])=>`${who}: ${line}`)];};
const outsideNode=(id,summary,edges,options={})=>node(id,episode[id].title,summary,edges,{lines:[{lines:episodeLines(id)}],...options});
const retry=(state,word,id)=>{
  const once=nextState(state,word);const twice=nextState(once,word);
  if(once.scene!==state.scene||twice.scene!=='paused')throw Error('Outside Line retry branches changed');
  return {note:`${word==='yes'?'Yes':'No'} once: repeat this check. ${once.notice}`,edge:edge(id,`${word==='yes'?'Yes':'No'} twice`,'Repeat this check once; the same answer again pauses the call.')};
};
const connected=nextState(initialState,'yes');const name=nextState(connected,'continue');
const help=nextState(name,'no');const door=nextState(help,'yes');const open=nextState(door,'yes');const closed=nextState(door,'no');
const nameRetry=retry(name,'yes','pause-name');
const go=(state,word,label,description)=>edge(nextState(state,word).scene,label,description);
const retrySetting=nextState(initialState,'no');const retryMic=nextState(retrySetting,'no');const retryOne=nextState(retryMic,'no');
const hearNode=(state,summary,onNo,joinEarly=false)=>outsideNode(state.scene,summary,[
 {...go(state,'yes','Yes','Join the same weak-connection beat.'),joinEarly},go(state,'no','No',onNo),
]);
export const outsideRows=[
 [hearNode(initialState,'Overhear the setup. Can you hear Nico and Mira?', 'Try a different audio setting.',true)],
 [hearNode(retrySetting,'Can you hear them after they change the setting?', 'Check which microphone the app picked.',true)],
 [hearNode(retryMic,'Can you hear them after Nico switches microphones?', 'Let Mira speak alone.',true)],
 [hearNode(retryOne,'Can you hear Mira on her own?', 'Stop at the playtest checkpoint without choosing a story outcome.')],
 [outsideNode('connected','Every yes comes here. The call works, but only one word gets through at a time.',[go(connected,'continue',null,'Continue to the existing word check.')],{kind:'join'}),outsideNode('opening-limit','This playtest stops here. The story outcome remains open.',[],{kind:'end'})],
 [outsideNode('name','Did they say your name?',[go(name,'no','No','Continue to the invitation.'),nameRetry.edge],{note:nameRetry.note})],
 [outsideNode('help','Will you help with their decision?',[go(help,'yes','Yes','Hear the decision at the door.'),go(help,'no','No','End the call without a vote.')]),node('pause-name','The call paused','The word check did not pass.',[],{kind:'end',lines:[{lines:episodeLines('paused')}]})],
 [outsideNode('door','Do you open the kitchen door?',[go(door,'yes','Yes','Open the door and give the neighbor a vote.'),go(door,'no','No','Hear the neighbor without giving them a vote.')]),outsideNode('leave','The call ends without a vote or penalty.',[],{kind:'end'})],
 [outsideNode('open',resultFor('open'),[go(open,'continue',null,'Both branches rejoin at the ballot.')]),outsideNode('closed',resultFor('closed'),[go(closed,'continue',null,'Both branches rejoin at the ballot.')])],
 [outsideNode('ballot','Both paths share the ballot. Your choice still changes who had a vote and what the building logged.',[],{kind:'join-end'})],
];

export function collectDungeonMap(){
  const states=new Set(), clips=new Map(), routes=new Map(), arrivals=new Map(),queue=[startDungeon()];
  while(queue.length){
    const s=queue.shift();const key=JSON.stringify(s);if(states.has(key))continue;states.add(key);
    const id=s.scene==='ending'?`ending-${s.ending}`:s.scene;
    const view=dungeonView(s);const clip=dungeonClip(s);
    if(!clips.has(id))clips.set(id,new Map());clips.get(id).set(clip,{title:view.title,line:view.line});
    if(!routes.has(id))routes.set(id,new Map());
    for(const {word} of view.choices){
      const next=dungeonAnswer(s,word);const to=next.scene==='ending'?`ending-${next.ending}`:next.scene;
      const transitions=routes.get(id);transitions.set(`${word}:${to}`,{word,to});queue.push(next);
      if(to==='lantern'){
        const k=`${id}:${word}`;if(!arrivals.has(k))arrivals.set(k,new Set());arrivals.get(k).add(next.path);
      }
    }
  }
  return {states:states.size,clips,routes,arrivals};
}
const dungeon=collectDungeonMap();
const variant={
 'sluice-unmarked':'Without the dial mark','sluice-dial':'After examining the dial',
 'stair-staff':'Warrior’s staff','stair-wand':'Wizard’s wand','stair-token':'With the wax token',
 'lantern-dry-steps':'Via the dry steps','lantern-door-opened':'Through the keeper’s door','lantern-sluice-cleared':'After draining the sluice',
};
const dNode=(id,summary,edges,options={})=>{
  const clips=[...dungeon.clips.get(id)];
  return node(id,clips[0][1].title,summary,edges,{lines:clips.map(([clip,{line}])=>({label:variant[clip],lines:[line]})),...options});
};
const d=(from,word,label,description)=>{
  const to=[...dungeon.routes.get(from).values()].find(x=>x.word===word)?.to;
  if(!to)throw Error(`Dungeon route missing: ${from}/${word}`);
  return edge(to,label,description);
};
const merge=(from,a,b,label,description)=>{
  const first=d(from,a,label,description),second=d(from,b,label,description);
  if(first.to!==second.to)throw Error(`Expected ${from} answers to share a destination`);
  return first;
};
const arrival=(from,word,path,label,description)=>{
  if(!dungeon.arrivals.get(`${from}:${word}`)?.has(path))throw Error(`Dungeon arrival missing: ${from}/${word}/${path}`);
  return edge(path,label,description);
};
export const dungeonRows=[
 [dNode('ancestry','Elves choose the leaf on the left. Dwarves choose the hammer on the right.',[merge('ancestry','left','right','Left / right','Indicate your ancestry. Both choices go to the class slabs.')])],
 [dNode('role','Warriors choose the upper staff. Wizards choose the lower wand.',[merge('role','up','down','Up / down','Indicate your role. Your tool changes what you can use at the keeper’s door.')])],
 [dNode('foyer','Do you stop to inspect the dial and niche?',[d('foyer','yes','Yes','Inspect the landing.'),edge('skip-inspect','No','Continue without an object or clue.')])],
 [dNode('inspect','One: read the dial. Five: find the wax token.',[merge('inspect','one','five','One / five','The dial gives a clue at the wheel. The token helps at the keeper’s door.')]),node('skip-inspect','Keep moving','No clue or token. This skips the inspection.',[d('foyer','no',null,'Continue to the split stair.')],{kind:'pass'})],
 [dNode('junction','Choose the flooded sluice or the keeper’s stair.',[d('junction','left','Left','Go to the flooded sluice.'),d('junction','right','Right','Go to the keeper’s stair.')],{kind:'join'})],
 [dNode('sluice','Will you turn the wheel? The dial mark shows which way.',[arrival('sluice','yes','sluice-cleared','Yes + clue','Turn the wheel with the dial clue to drain the sluice.'),arrival('sluice','no','dry-steps','Else','Leave the wheel or turn it without the dial clue; the dry steps still lead down.')]),dNode('stair','Will you try the locked door with the token, staff or wand?',[arrival('stair','no','dry-steps','No','Skip the door and take the dry steps.'),arrival('stair','yes','door-opened','Yes','Use the wax token, staff, or wand to open the door.')])],
 [node('sluice-cleared','Sluice drains','The water runs out.',[edge('lantern',null,'Continue to the lantern room.')],{kind:'approach'}),node('dry-steps','Dry steps','Take the dry way down.',[edge('lantern',null,'Continue to the lantern room.')],{kind:'approach'}),node('door-opened','Door opens','The chain falls slack.',[edge('lantern',null,'Continue to the lantern room.')],{kind:'approach'})],
 [dNode('lantern','The sluice, door and dry steps all lead here. Do you take the lantern?',[d('lantern','yes','Yes','Take the lantern.'),d('lantern','no','No','Leave it burning.')],{kind:'join'})],
 [dNode('ending-carry','You take the light. Water begins to gather on the road.',[],{kind:'end'}),dNode('ending-leave','You mark the way back. The road stays dry.',[],{kind:'end'})],
];

export function validateTree(rows){
  const nodes=new Map(),incoming=new Map();
  if(rows[0]?.length!==1)throw Error('Expected one root scene');
  rows.forEach((row,i)=>{
    if(row.length<1||row.length>3)throw Error('Expected one to three nodes per row');
    for(const n of row){
      if(!/^[a-z][a-z0-9-]*$/.test(n.id)||nodes.has(n.id)||!n.title||!n.summary)throw Error('Invalid story node');
      nodes.set(n.id,{row:i,node:n});
    }
  });
  for(const [id,{row,node}] of nodes)for(const e of node.edges){
    const target=nodes.get(e.to);
    const forward=target?.row===row+1||(e.joinEarly===true&&target?.node.kind==='join'&&target.row>row+1);
    if(!forward||!e.description)throw Error(`Invalid edge from ${id}`);
    incoming.set(e.to,1+(incoming.get(e.to)||0));
  }
  for(const [id,{row}] of nodes)if(row&&!incoming.has(id))throw Error(`Unreachable node ${id}`);
  return nodes;
}
