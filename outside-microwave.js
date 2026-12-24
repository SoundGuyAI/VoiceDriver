// First assistant job. These timings and outcomes are only for the story.
export const microwaveChoices = Object.freeze(['one','two','three']);
export const microwaveVoiceChoices=Object.freeze([...microwaveChoices,'four','five','six','seven','eight','nine','long-number']);
export const microwave = {
  microwave:{title:'Something easy',act:'02 · A first test',lines:[["Nico", "Let’s ask it something. Something easy."], ["Mira", "Assistant? How many minutes for these leftovers? One, two, or three?"]],question:'How many minutes? Choose one, two, or three.',choices:microwaveChoices},
  'microwave-too-long':{title:'Something easy',act:'02 · A first test',lines:[['Mira',"No, that's too long. That's stupid. One, two, or three minutes?"]],question:'How many minutes? Choose one, two, or three.',choices:microwaveChoices},
  'microwave-wait':{title:'While it runs',act:'02 · Waiting',cue:'The microwave starts humming.',lines:[["Mira", "There. Leave it."], ["Nico", "If this works, I’m asking it to read your letters."], ["Mira", "My letters are fine."], ["Nico", "You put one under the kettle so you wouldn’t have to open it."], ["Mira", "It stopped the kettle rocking."]],action:'Hear what happens'},
  'microwave-cold':{title:'Still cold',act:'02 · First test result',cue:'The microwave beeps.',lines:[["Mira", "Still cold in the middle. Hand me the fork. Not that one."]],action:'Continue'},
  'microwave-right':{title:'Just right',act:'02 · First test result',cue:'The microwave beeps.',lines:[["Nico", "Oh. That’s actually perfect. Don’t look so pleased."]],action:'Continue'},
  'microwave-hot':{title:'Too hot',act:'02 · First test result',cue:'The microwave beeps.',lines:[["Mira", "Too hot. Put it down. Nico, put it down."]],action:'Continue'},
};
export const microwaveResult = Object.freeze({one:'microwave-cold',two:'microwave-right',three:'microwave-hot'});
export const microwaveLineStarts = Object.freeze({'microwave': [2.9], 'microwave-wait': [2.25, 5.145, 7.021, 9.821]});
