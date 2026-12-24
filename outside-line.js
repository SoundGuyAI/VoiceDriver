export const initialState = {scene:'hear',hearing:0,nameChecks:0,outcome:null};
export const episode = {
  hear:{title:'A voice in the kitchen',act:'01 · Receiver check',cue:'A kettle clicks off. The phone speaker crackles.',lines:[['Nico',"Mira, the phone’s doing something. Hello, stranger. I’m Nico. If you can hear a kettle, that one’s ours."],['Mira',"You unplugged the wrong thing. The kettle’s fine. Hello? I’m Mira. Can you hear us? Yes or no."]],question:'Can you hear us?'},
  name:{title:'The other end',act:'02 · Word check',lines:[['Mira',"Where we live, the same system picks our shifts and who gets a room. The relay won’t let us tell you when or where this is. It barely has enough power to hear two words back. Quick check: did we say your name? Yes or no."]],question:'Did they say your name?'},
  help:{title:'One decision',act:'03 · Consent',lines:[['Nico',"We picked somebody the system doesn’t know. That’s you. We’re trying to make one decision without it tonight. Will you help us? Yes or no."]],question:'Will you help?'},
  door:{title:'Someone at the door',act:'04 · Your choice',cue:'Three knocks on an ordinary kitchen door.',lines:[['Nico',"That’s a neighbor. We promised them a vote. If I let them in now, the building logs that I reopened the room. It’ll know we met. My name, not yours."],['Mira',"Everyone inside agreed to a private meeting. We can hear the neighbor through the door, but they can’t vote from out there. Should we open the door? Yes or no."]],question:'Open the door so the neighbor can vote?'},
  open:{title:'One more chair',act:'05 · You opened the door',cue:'A chair scrapes. Nico reads a notice on his phone.',lines:[['Nico',"Come in. The last chair’s yours. There it is. Exception registered. That one’s on me. And you were right. In the evening, this room closes before your shift ends."]],action:'Continue to the ballot'},
  closed:{title:'Through the door',act:'05 · You kept the room private',lines:[['Mira',"We’ll hear you through the door. Go on. The room closes before your shift ends? Okay. We’ll bring that up. I’m sorry you don’t get a vote tonight."]],action:'Continue to the ballot'},
  ballot:{title:'The biscuit tin',act:'06 · Episode complete',cue:'A tin lid comes off. Slips of paper rustle.',lines:[['Mira',"Either way, we have one free evening and a ballot box that used to hold biscuits. The next decision is what to do with the room. We’ll call when there’s enough charge."]]},
  leave:{title:'The line goes quiet',act:'Call ended',lines:[['Nico',"That’s fair. Thanks for picking up, stranger. We’ll leave you to your evening."]]},
  paused:{title:'The call paused',act:'No answer chosen',lines:[['Mira','The connection is too faint. Let’s try this again later.']]},
};
export function nextState(state, choice) {
  const next = (scene, patch={})=>({...state,notice:undefined,scene,...patch});
  switch(state.scene){
    case 'hear':
      if (choice==='yes') return next('name');
      if (choice==='no') return state.hearing ? next('paused') : next('hear',{hearing:1,notice:'They move the phone closer and try once more.'}); break;
    case 'name':
      if(choice==='no')return next('help');
      if(choice==='yes')return state.nameChecks ? next('paused') : next('name',{nameChecks:1,notice:'Nico and Mira used their own call signs. They haven’t said yours.'}); break;
    case 'help': if(choice==='yes')return next('door'); if(choice==='no')return next('leave'); break;
    case 'door': if(choice==='yes')return next('open',{outcome:'open'}); if(choice==='no')return next('closed',{outcome:'closed'}); break;
    case 'open':case 'closed': if(choice==='continue')return next('ballot'); break;
  }
  return state;
}
export function resultFor(outcome){
  return outcome==='open'?'The neighbor has a seat and a vote. The building recorded Nico reopening the room.':outcome==='closed'?'The room stays off the building log. The neighbor was heard but couldn’t vote.':null;
}

export const recordedScenes = Object.freeze(['hear','name','help','door','open','closed','ballot','leave']);
