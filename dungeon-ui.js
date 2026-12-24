import {dungeonAnswer, dungeonClip, dungeonView, readDungeon, resetDungeon, saveDungeon} from './dungeon.js';
export function mountDungeon(root){
 const $=id=>root.querySelector(`#${id}`);
 const storage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>window.localStorage.removeItem(key)};
 let {state,available}=readDungeon(storage), started=false, narrating=false, buttons=false, useMic=false, choicesOpen=false, voiceChoice;
 const say=text=>{$('dungeon-status').textContent=text;};
 function draw(){
  const view=dungeonView(state);root.dataset.started=started;
  $('dungeon-state').textContent=started?view.title:'A dungeon told in second person';
  $('dungeon-line').textContent=started?view.line:'Follow a lantern below a flooded hill. Create your character first, then see what the light is keeping dry.';
  $('dungeon-save').textContent=available?'Choices save in this browser only.':'This browser could not save progress. You can still play until you close or reload the page.';
  $('dungeon-choices').replaceChildren();
  if(started&&buttons)for(const {word,label} of view.choices){
   const button=document.createElement('button');button.type='button';button.disabled=!choicesOpen;button.dataset.word=word;button.textContent=label;
   button.onclick=event=>{if(event.isTrusted&&!document.hidden&&choicesOpen)voiceChoice?.(word);};
   $('dungeon-choices').append(button);
  }
  $('dungeon-play').hidden=started;
  $('dungeon-play').textContent=state.scene==='ancestry'?'Play with buttons':'Resume with buttons';
  $('dungeon-reset').hidden=narrating||state.scene==='ancestry';
  $('dungeon-voice').hidden=started;
  $('dungeon-voice').textContent=state.scene==='ancestry'?'Play with voice':'Resume with voice';
  $('dungeon-hybrid').hidden=started;
  $('dungeon-hybrid').textContent=state.scene==='ancestry'?'Play with voice + buttons':'Resume with voice + buttons';
  $('dungeon-stop').hidden=!narrating;
  $('dungeon-stop').textContent=useMic?'Stop voice':'Stop narration';
 }
 function choose(word){const next=dungeonAnswer(state,word);if(next===state)return false;state=next;available=saveDungeon(storage,state);draw();return true;}
 $('dungeon-reset').onclick=()=>{if(!$('dungeon-reset-confirm').open)$('dungeon-reset-confirm').showModal();};
 $('dungeon-reset-cancel').onclick=()=>$('dungeon-reset-confirm').close();
 $('dungeon-reset-apply').onclick=()=>{
  ({state,available}=resetDungeon(storage));started=false;$('dungeon-reset-confirm').close();draw();say(available?'Dungeon progress reset.':'Progress reset for this tab only.');$('dungeon-play').focus();
 };
 draw();
 return {suspend(){started=false;narrating=false;buttons=false;draw();},startNarration(withButtons,answer,mic){started=true;narrating=true;buttons=withButtons;useMic=mic;choicesOpen=false;voiceChoice=answer;draw();},setChoiceWindow(open){choicesOpen=open;for(const button of $('dungeon-choices').children)button.disabled=!open;},endVoice(message){started=state.scene==='ending';narrating=false;buttons=false;draw();say(message);},
  view:()=>dungeonView(state), clip:()=>dungeonClip(state), choose, say};
}
