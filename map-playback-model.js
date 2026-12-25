import {digitLabel} from './outside-beat-one.js';
import {episode,startOutside,nextState,outsideBeat,outsideChoices,outsideVoiceChoices,outsidePlaytestEnd} from './outside-line.js';
import {dungeonAnswer,dungeonAudioPath,dungeonClip,dungeonView,startDungeon} from './dungeon.js';
export const startMap=(kind,code)=>kind==='dungeon'?{id:'ancestry',story:startDungeon()}:{id:'hear',story:startOutside(code)};
export function mapOptions(kind,{id,story}){
 if(kind==='outside'){
  const scene=outsideBeat(story), choices=scene.question?outsideChoices(story):scene.action?['continue']:[];
  return choices.map(word=>{
  const next=nextState(story,word);return {word,label:{continue:'Continue',yes:'Yes',no:'No',}[word]??digitLabel(word),next:{id:next.scene==='paused'?`pause-${story.scene}`:next.scene==='microwave-too-long'?'microwave':next.scene==='microwave-wait'?`wait-${next.minutes}`:next.scene,story:next}};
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
  const s=outsideBeat(story);return {title:story.scene==='retry-loop'?episode[story.scene].title:s.title,leadIn:s.leadIn,caption:[s.cue,...s.lines.map(([who,line])=>`${who}: ${line}`)].filter(Boolean).join('\n'),question:s.question,notice:story.notice,clip:s.clip,lineStarts:s.lineStarts,extraClips:s.extraClips,autoContinue:Boolean(s.action),endStatus:s.playtestEnd?outsidePlaytestEnd:undefined};
 }
 const markers={'skip-inspect':['Keep moving','Continue without an object or clue.'],'sluice-cleared':['Sluice drains','The water runs out.'],'dry-steps':['Dry steps','Take the dry way down.'],'door-opened':['Door opens','The chain falls slack.']};
 if(markers[id]){const [title,caption]=markers[id];return {title,caption,clip:null};}
 const v=dungeonView(story),clip=dungeonClip(story);return {title:v.title,caption:v.line,clip:dungeonAudioPath(clip)};
}
// Reuse a previous visit, or find a valid route starting with the current choices.
export function jumpMap(kind,id,current,visited=[]){
 if(id===current.id)return current;
 const previous=visited.findLast(s=>s.id===id);
 const withDigits=found=>{
  if(kind!=='outside'||!found)return found;
  const digits=current.story.lotteryDigits??[];
  const {echoDigit,...story}=found.story;
  return {...found,story:{...story,lotteryDigits:id==='control-lottery'&&digits.length===7?[]:[...digits]}};
 };
 if(previous)return withDigits(previous);
 const search=start=>{const queue=[start],seen=new Set();for(const state of queue){
  const {lotteryDigits,...stable}=state.story;
  const key=JSON.stringify(kind==='outside'?{id:state.id,...stable,lotteryLength:lotteryDigits?.length}:state);if(seen.has(key))continue;seen.add(key);
  if(state.id===id)return state;for(const {next} of mapOptions(kind,state))queue.push(next);
 }};
 return withDigits(search(current)||search(startMap(kind,current.story.code)));
}

export function mapVoiceChoice(kind,state,word){
 if(kind==='outside'&&state.id==='microwave'&&outsideVoiceChoices(state.story).includes(word)&&!outsideChoices(state.story).includes(word)){
  return {word,next:{id:state.id,story:nextState(state.story,word)}};
 }
 return mapOptions(kind,state).find(c=>c.word===word);
}
export const mapVoiceWords=(kind,state)=>kind==='outside'?outsideVoiceChoices(state.story):mapOptions(kind,state).map(c=>c.word).filter(word=>word!=='continue');
