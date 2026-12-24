// Opening only. The existing episode resumes at its word check.
export const opening = {
  hear: {
    title: 'A voice in the kitchen', act: '01 · First contact',
    cue: 'A kettle clicks off. Nico and Mira are talking to each other, near the phone.',
    lines: [
      ['Mira', "Is it on? What's it supposed to do now?"],
      ['Nico', "Yeah. I just switched it on. Hang on. It says to wait for the other end to connect."],
      ['Mira', "It's doing a little spin. Oh. It says connected."],
      ['Nico', 'So whoever’s on the other side can hear us?'],
      ['Mira', 'I think so. Wow.'],
      ['Nico', 'Ask them something.'],
      ['Mira', 'What do I say?'],
      ['Nico', 'Ask if they can hear us.'],
      ['Mira', 'Hello? Can you hear us?'],
    ],
    question: 'Can you hear us?',
  },
  'retry-setting': {
    title: 'Try the other setting', act: '01 · First retry',
    lines: [
      ['Mira', 'Let me turn this up.'],
      ['Nico', "That's our volume, not theirs. Try the switch under it."],
      ['Mira', 'There. Can you hear us now? Yes or no.'],
    ],
    question: 'Can you hear us now?',
  },
  'retry-mic': {
    title: 'The wrong microphone', act: '01 · Second retry',
    lines: [['Nico', "Oh, it's using the mic across the kitchen. I'll switch it to this one. How about now? Can you hear us? Yes or no."]],
    question: 'How about now? Can you hear us?',
  },
  'retry-one': {
    title: 'One voice', act: '01 · Third retry',
    lines: [['Mira', "We keep talking over each other. Nico, back up a little. Just me this time. Can you hear me? Yes or no."]],
    question: 'Just me this time. Can you hear me?',
  },
  connected: {
    title: 'Weak connection', act: '01 · Connected',
    lines: [
      ['Nico', "They heard us! I'm Nico, by the way."],
      ['Mira', "And I'm Mira. Wait. It says weak connection. We got through, but it might not get a whole sentence. One word at a time for now, OK?"],
    ],
    action: 'Continue to the word check',
  },
  'opening-limit': {title: 'End of this playtest path', act: '01 · Playtest checkpoint', lines: []},
};
export const hearingScenes = Object.freeze(['hear', 'retry-setting', 'retry-mic', 'retry-one']);
export const openingRecordings = Object.freeze([...hearingScenes, 'connected']);
export const openingLimitMessage = 'End of this playtest path. No story outcome was chosen.';

// Start offsets for each line after the first in continuous recordings.
// Taken from the rendered line joins (and the verified speaker break in door.mp3).
export const outsideLineStarts = Object.freeze({
  hear: [3.874, 9.675, 16.129, 19.207, 22.163, 23.071, 24.679, 25.946],
  'retry-setting': [1.010, 4.052],
  connected: [2.856],
  door: [11.45],
});
