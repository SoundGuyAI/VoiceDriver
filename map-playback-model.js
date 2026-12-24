import {episode,initialState,nextState,outsideBeat,outsideChoices,outsidePlaytestEnd} from './outside-line.js';
import {dungeonAnswer,dungeonAudioPath,dungeonClip,dungeonView,startDungeon} from './dungeon.js';
export const startMap=kind=>kind==='dungeon'?{id:'ancestry',story:startDungeon()}:{id:'hear',story:{...initialState}};
export function mapOptions(kind,{id,story}){
 if(kind==='outside'){
  const scene=outsideBeat(story), choices=scene.question?outsideChoices(story):scene.action?['continue']:[];
  return choices.map(word=>{
  const next=nextState(story,word);return {word,label:{continue:'Continue',yes:'Yes',no:'No',one:'1',two:'2',three:'3'}[word],next:{id:next.scene==='paused'?`pause-${story.scene}`:next.scene==='microwave-wait'?`wait-${next.minutes}`:next.scene,story:next}};
  });
 }
 if(id==='skip-inspect'||id===story.path&&story.scene==='lantern')return [{word:'continue',label:'Continue',next:{id:story.scene,story}}];
 return dungeonView(story).choices.map(({word,label})=>{
  const next=dungeonAnswer(story,word);
  return {word,label,next:{id:next.scene==='ending'?`ending-${next.ending}`:id==='foyer'&&word==='no'?'skip-inspect':next.scene==='lantern'?next.path:next.scene,story:next}};
 });
}
export function mapScene(kind,{id,story}){
 if(kind==='outside'){
  const s=outsideBeat(story);return {title:story.scene==='retry-loop'?episode[story.scene].title:s.title,caption:[s.cue,...s.lines.map(([who,line])=>`${who}: ${line}`)].filter(Boolean).join('\n'),question:s.question,notice:story.notice,clip:s.clip,autoContinue:story.scene==='connected'||story.scene==='microwave-wait',endStatus:s.playtestEnd?outsidePlaytestEnd:undefined};
 }
 const markers={'skip-inspect':['Keep moving','Continue without an object or clue.'],'sluice-cleared':['Sluice drains','The water runs out.'],'dry-steps':['Dry steps','Take the dry way down.'],'door-opened':['Door opens','The chain falls slack.']};
 if(markers[id]){const [title,caption]=markers[id];return {title,caption,clip:null};}
 const v=dungeonView(story),clip=dungeonClip(story);return {title:v.title,caption:v.line,clip:dungeonAudioPath(clip)};
}
// Reuse a previous visit, or find a valid route starting with the current choices.
export function jumpMap(kind,id,current,visited=[]){
 if(id===current.id)return current;
 const previous=visited.findLast(s=>s.id===id);if(previous)return previous;
 const search=start=>{const queue=[start],seen=new Set();for(const state of queue){
  const key=JSON.stringify(state);if(seen.has(key))continue;seen.add(key);
  if(state.id===id)return state;for(const {next} of mapOptions(kind,state))queue.push(next);
 }};
 return search(current)||search(startMap(kind));
}
