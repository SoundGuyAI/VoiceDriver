// Fixed per connection, so a saved run keeps the same cue and no two scenes
// use the same excerpt. The player and dialogue map share this sequence.
export const lineConnections=Object.freeze([
  Object.freeze({id:'hear',room:'kitchen',firstBar:0}),
  Object.freeze({id:'control-arrive',room:'control',firstBar:0}),
  Object.freeze({id:'dorm-start',room:'dorm',firstBar:0}),
  Object.freeze({id:'kitchen-letters',room:'kitchen',firstBar:2}),
  Object.freeze({id:'control-simple',room:'control',firstBar:2}),
  Object.freeze({id:'dorm-socks',room:'dorm',firstBar:2}),
]);

export function outsideConnectCue(id){
  const i=lineConnections.findIndex(cue=>cue.id===id);
  if(i<0)return;
  const key=String(i+1).padStart(2,'0');
  return {
    clip:`./audio/outside-line/line-hold-${key}.mp3`,
    caption:i===0?'[Brief phone hold music. A startup chime opens the line.]':'[The line cuts with radio static and beeps. Brief phone hold music, then a rising connect chime.]',
  };
}
