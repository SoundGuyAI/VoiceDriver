const KEY='voicedriver.lantern-below.save.v1';
export const title='The Lantern Below';
export const startDungeon=()=>({version:1,scene:'ancestry',ancestry:null,role:null,inspected:null,path:null,ending:null});
const two=(yes,no)=>[{word:'yes',label:yes},{word:'no',label:no}];
const ready=(state,patch)=>({...state,...patch});
export function dungeonView(s){
 switch(s.scene){
 case 'ancestry': return {title:'Before the descent',line:'You lay a hand on the stone. An old lantern glows beneath the hill. Two carved slabs stick out of the wall. The leaf on the left is for elves. The hammer on the right is for dwarves. If you’re an elf, choose left. If you’re a dwarf, choose right.',choices:[{word:'left',label:'Press left: Elf'},{word:'right',label:'Press right: Dwarf'}]};
 case 'role': return {title:'What you carry',line:'Beside a rack of tools, there are two more slabs. An iron staff on the upper slab marks the warriors. A reed wand on the lower slab marks the wizards. If you’re a warrior, choose up. If you’re a wizard, choose down.',choices:[{word:'up',label:'Press up: Warrior, take the staff'},{word:'down',label:'Press down: Wizard, take the wand'}]};
 case 'foyer': return {title:'The flooded landing',line:'You step onto the flooded landing. The air tastes of iron. A scratched brass dial hangs beside an empty niche. Will you stop to inspect them before going on?',choices:two('Inspect the dial and niche','Keep moving')};
 case 'inspect': return {title:'Two things in the dark',line:'One mark on the dial still shines. The niche has a dry handprint. Say one to examine the dial, or five to search the niche.',choices:[{word:'one',label:'I examine the brass dial'},{word:'five',label:'I search the dry niche'}]};
 case 'junction': return {title:'The split stair',line:'You hear running water to the left and a chain shifting to the right. Say left for the flooded sluice, or right for the keeper’s stair.',choices:[{word:'left',label:'I take the flooded sluice'},{word:'right',label:'I take the keeper’s stair'}]};
 case 'sluice': return {title:'The wheel',line:`The water reaches your knees. The blue wheel shudders. ${s.inspected==='dial'?'The mark you saw on the brass dial showed you how to turn the wheel: toward the wall.':'You can’t tell which way the wheel will send the water.'} Will you turn it?`,choices:two('Turn the blue wheel','Keep my hands off it')};
 case 'stair': return {title:'The keeper’s door',line:`You reach a door barred with a chain. ${s.inspected==='niche'?'The wax token from the alcove fits an empty seal beside the chain.':s.role==='warrior'?'The staff could lift the catch, but it might break.':'Your reed wand can coax the catch open, but the reed may burn.'} Will you try to open the door?`,choices:two('Try the door','Take the side steps')};
 case 'lantern': return {title:'The lantern room',line:`${s.path==='sluice-cleared'?'The water drains with a long sigh. ':s.path==='door-opened'?'The chain falls slack. ':'You take the dry side steps and reach the lower hall late. '}You find the lantern beside a sealed cistern. It is the only light keeping the road above dry. Will you lift it from its hook?`,choices:two('I take the lantern','I leave it and mark the way')};
 case 'ending': return {title:s.ending==='carry'?'The uphill road':'A mark in the stone',line:s.ending==='carry'?'You carry the lantern onto the road. Its light follows you. Water starts to gather below the first milestone. Now you know why the keeper stayed.':'You leave the lantern burning. You cut a small star above the stair and climb back by touch. The road is dry when you step out.',choices:[]};
 default: throw Error('Unknown dungeon scene');
 }
}
export function dungeonClip(s){
 switch(s.scene){
 case 'sluice':return s.inspected==='dial'?'sluice-dial':'sluice-unmarked';
 case 'stair':return s.inspected==='niche'?'stair-token':s.role==='warrior'?'stair-staff':'stair-wand';
 case 'lantern':return `lantern-${s.path}`;
 case 'ending':return `ending-${s.ending}`;
 default:return s.scene;
 }
}
export function dungeonAudioPath(clip){
 const directory=clip==='inspect'?'dungeon':clip==='ancestry'||clip==='role'?'dungeon/narrator-identity':'dungeon/narrator-v2';
 return `./audio/${directory}/${clip}.mp3`;
}
export function dungeonAnswer(s,word){
 if(!dungeonView(s).choices.some(choice=>choice.word===word))return s;
 switch(s.scene){
 case 'ancestry':return ready(s,{scene:'role',ancestry:word==='right'?'dwarf':'elf'});
 case 'role':return ready(s,{scene:'foyer',role:word==='up'?'warrior':'wizard'});
 case 'foyer':return ready(s,{scene:word==='yes'?'inspect':'junction'});
 case 'inspect':return ready(s,{scene:'junction',inspected:word==='one'?'dial':'niche'});
 case 'junction':return ready(s,{scene:word==='left'?'sluice':'stair'});
 case 'sluice':return ready(s,{scene:'lantern',path:word==='yes'&&s.inspected==='dial'?'sluice-cleared':'dry-steps'});
 case 'stair':return ready(s,{scene:'lantern',path:word==='yes'?'door-opened':'dry-steps'});
 case 'lantern':return ready(s,{scene:'ending',ending:word==='yes'?'carry':'leave'});
 }
 return s;
}
const states=new Set(['ancestry','role','foyer','inspect','junction','sluice','stair','lantern','ending']);
function valid(s){return s&&s.version===1&&states.has(s.scene)&&[null,'dwarf','elf'].includes(s.ancestry)&&[null,'warrior','wizard'].includes(s.role)&&[null,'dial','niche'].includes(s.inspected)&&[null,'sluice-cleared','dry-steps','door-opened'].includes(s.path)&&[null,'carry','leave'].includes(s.ending)&&(s.scene==='ancestry'||s.ancestry)&&(s.scene==='ancestry'||s.scene==='role'||s.role)&&(!['lantern','ending'].includes(s.scene)||s.path)&&(s.scene!=='ending'||s.ending);}
export function readDungeon(storage){try{const s=JSON.parse(storage.getItem(KEY));return {state:valid(s)?s:startDungeon(),available:true};}catch{return {state:startDungeon(),available:false};}}
export function saveDungeon(storage,state){try{if(!valid(state))return false;storage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
export function resetDungeon(storage){try{storage.removeItem(KEY);return {state:startDungeon(),available:true};}catch{return {state:startDungeon(),available:false};}}
