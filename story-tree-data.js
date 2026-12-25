import {beatTwoRoutes} from './outside-beat-two.js';
import { episode, initialState, nextState } from './outside-line.js';
import { hearingRetries } from './outside-opening.js';
import { dungeonAnswer, dungeonClip, dungeonView, startDungeon } from './dungeon.js';

const edge=(to,label,description)=>({to,label,description});
const node=(id,title,summary,edges=[],options={})=>({id,title,summary,edges,...options});
const episodeLines=id=>{const scene=episode[id];return [...(scene.cue?[`Scene direction: ${scene.cue}`]:[]),...scene.lines.map(([who,line])=>`${who}: ${line}`)];};
const outsideNode=(id,summary,edges,options={})=>node(id,episode[id].title,summary,edges,{lines:[{lines:episodeLines(id)}],...options});
const beatTwoNode=(id,summary,kind)=>outsideNode(id,summary,Object.entries(beatTwoRoutes[id]??{}).map(([word,to])=>edge(to,{yes:'Yes',no:'No',continue:null}[word],word==='continue'?'Continue the scene.':episode[to].title)),{kind});
const connected=nextState(initialState,'yes');const microwave=nextState(connected,'continue');
const go=(state,word,label,description)=>edge(nextState(state,word).scene,label,description);
const retrySetting=nextState(initialState,'no');const retryMic=nextState(retrySetting,'no');const retryOne=nextState(retryMic,'no');
const retryLoop=nextState(retryOne,'no');
const hearNode=(state,summary,onNo,joinEarly=false)=>outsideNode(state.scene,summary,[
 {...go(state,'yes','Yes','Join the same weak-connection beat.'),joinEarly},go(state,'no','No',onNo),
]);
export const outsideRows=[
 [hearNode(initialState,'Overhear the setup. Can you hear Nico and Mira?', 'Try a different audio setting.',true)],
 [hearNode(retrySetting,'Can you hear them after they change the setting?', 'Check which microphone the app picked.',true)],
 [hearNode(retryMic,'Can you hear them after Nico switches microphones?', 'Let Mira speak alone.',true)],
 [hearNode(retryOne,'Can you hear Mira on her own?', 'Keep trying different approaches.',true)],
 [outsideNode('retry-loop','Nico and Mira keep changing how they try. Only a Yes moves on.',[go(retryLoop,'yes','Yes','Join the same weak-connection beat.')],{
   note:'No stays on this card and plays another check. On the tenth No, Nico nearly gives up and Mira asks him to keep trying.',
   lines:[...Object.values(hearingRetries),episode['retry-one']].map(beat=>({label:beat.title,lines:beat.lines.map(([who,line])=>`${who}: ${line}`)})),
 })],
 [outsideNode('connected','Every yes comes here. The call works, but only one word gets through at a time.',[go(connected,'continue',null,'Continue to the first question.')],{kind:'join'})],
 [outsideNode('microwave','Nico and Mira give the assistant a small kitchen job: pick a number.',[
   edge('wait-one','1','They set one minute.'),edge('wait-two','2','They set two minutes.'),edge('wait-three','3','They set three minutes.'),
 ],{note:'A spoken number of four or higher plays another question on this card.',lines:[{lines:episodeLines('microwave')},{label:'If the number is too high',lines:episodeLines('microwave-too-long')}]})],
 ['one','two','three'].map(word=>node(`wait-${word}`,episode['microwave-wait'].title,`They set ${word} ${word==='one'?'minute':'minutes'} and talk while they wait.`,[
   go(nextState(microwave,word),'continue',null,'Hear what happens when the microwave beeps.'),
 ],{lines:[{lines:episodeLines('microwave-wait')}]})),
 ['microwave-cold','microwave-right','microwave-hot'].map(id=>outsideNode(id,'The number changes Nico and Mira’s lunch.',[edge('control-arrive',null,'After the line reconnects, the scene moves to the control room.')],{kind:'approach'})),
 [outsideNode('control-arrive','A junior worker and his boss are on shift. The cleaner stops by.',[edge('control-code',null,'A buzzer sounds.')],{kind:'join'})],
 [outsideNode('control-code','The boss reads a fresh four-digit code for this playthrough.',[edge('control-app',null,'Eli shows Grant the assistant.')])],
 [outsideNode('control-app','Sam returns and gets invited to try the app.',[edge('control-lottery',null,'Sam asks the assistant for seven digits.')])],
 [outsideNode('control-lottery','Give one digit at a time. Sam repeats each digit, and the story keeps all seven in order.',[edge('control-done',null,'After the seventh digit.')],{note:'The first six digits stay on this card. Nothing is drawn or announced in this beat.'})],
 [outsideNode('control-done','Sam thanks the assistant for all seven numbers.',[edge('dorm-start',null,'After the line reconnects, the scene moves to the dorm.')])],
 [outsideNode('dorm-start','Dev and Jules make the assistant their magic eight ball.',[edge('dorm-plant-yes','Yes','The plant is mad.'),edge('dorm-plant-no','No','The plant is not mad.')])],
 ['yes','no'].map(word=>outsideNode(`dorm-plant-${word}`,'Dev accepts the verdict.',[edge('dorm-pizza',null,'Jules asks next.')],{kind:'approach'})),
 [outsideNode('dorm-pizza','Should Jules apologize to the pizza place?',[edge('dorm-pizza-yes','Yes','Make an apology.'),edge('dorm-pizza-no','No','Leave it alone.')],{kind:'join'})],
 ['yes','no'].map(word=>outsideNode(`dorm-pizza-${word}`,'Jules reacts to the advice.',[edge('dorm-laundry',null,'Dev has one more question.')],{kind:'approach'})),
 [outsideNode('dorm-laundry','Will Dev’s laundry come back?',[edge('dorm-laundry-yes','Yes','There is still hope.'),edge('dorm-laundry-no','No','It may be gone.')],{kind:'join'})],
 ['yes','no'].map(word=>beatTwoNode(`dorm-laundry-${word}`,'Jules reacts before the line returns to the kitchen.','approach')),
 [beatTwoNode('kitchen-letters','Nico wants Mira to open the letters. Mira is afraid to find out.','join')],
 ['yes','no'].map(word=>beatTwoNode(`kitchen-open-${word}`,'Mira reacts to the advice.','approach')),
 [beatTwoNode('kitchen-guess','Mira asks the assistant to guess whether she got in.','join')],
 ['yes','no'].map(word=>beatTwoNode(`kitchen-guess-${word}`,'The assistant’s answer is only a guess.','approach')),
 [beatTwoNode('kitchen-wrap','Mira wants Nico to stay with her.','join')],
 [beatTwoNode('control-simple','Grant presses Eli on why a simple assistant is better.')],
 ['yes','no'].map(word=>beatTwoNode(`control-biology-${word}`,'Grant reacts to the assistant’s claim.','approach')),
 [beatTwoNode('control-sentience','Grant asks the assistant if it is sentient.','join')],
 ['yes','no'].map(word=>beatTwoNode(`control-sentience-${word}`,'Eli reacts to the answer.','approach')),
 [beatTwoNode('control-wrap','Grant leaves the line open.','join')],
 [beatTwoNode('dorm-socks','Dev asks the assistant about two missing socks.')],
 ['yes','no'].map(word=>beatTwoNode(`dorm-socks-${word}`,'Jules follows the joke.','approach')),
 [beatTwoNode('dorm-crush','Jules asks a personal question.','join')],
 ['yes','no'].map(word=>beatTwoNode(`dorm-crush-${word}`,'Dev answers for himself.','approach')),
 [beatTwoNode('dorm-wrap','Jules would rather hear it without the phone.','join-end')],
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
