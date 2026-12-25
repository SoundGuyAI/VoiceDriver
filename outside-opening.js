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
      ['Mira', 'There. Can you hear us now?'],
    ],
    question: 'Can you hear us now?',
  },
  'retry-mic': {
    title: 'The wrong microphone', act: '01 · Second retry',
    lines: [['Nico', "Oh, it's using the mic across the kitchen. I'll switch it to this one. How about now? Can you hear us?"]],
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
};
export const hearingRetries = Object.freeze({
  'retry-closer': {
    title: 'Move closer',
    lines: [['Mira', 'Let me get a little closer. Can you hear us now? Yes or no.']],
    question: 'Can you hear us now?',
  },
  'retry-side': {
    title: 'Try the other side',
    lines: [['Nico', "Hold still. I'll try this side. Can you hear me now? Yes or no."]],
    question: 'Can you hear me now?',
  },
  'retry-case': {title:'Check the case',lines:[['Mira','Wait. The case is covering the bottom. Can you hear us now?']],question:'Can you hear us now?'},
  'retry-table': {title:'Set it on the table',lines:[['Nico',"I'll put it on the table. How about there? Can you hear us?"]],question:'How about there? Can you hear us?'},
  'retry-meter': {title:'Watch the meter',lines:[['Mira','The little line moved. Try again. Can you hear me?']],question:'Can you hear me?'},
  'retry-still': {title:'Hold still',lines:[['Nico',"Don't move anything. I'll ask from here. Can you hear us now?"]],question:'Can you hear us now?'},
  'retry-keep-trying': {
    title: 'Keep trying',
    lines: [
      ['Nico', "I don't know what's wrong. I give up."],
      ['Mira', "No, don't give up. Let's keep trying. Can you hear us? Yes or no."],
    ],
    question: 'Can you hear us?',
  },
});
export const hearingScenes = Object.freeze(['hear', 'retry-setting', 'retry-mic', 'retry-one', 'retry-loop']);
export const openingRecordings = Object.freeze([...hearingScenes.slice(0, -1), ...Object.keys(hearingRetries), 'connected']);
const rotatingRetries = ['retry-closer', 'retry-side', 'retry-one'];
export function hearingRetry(step) {
  const first=['retry-closer','retry-side','retry-case','retry-table','retry-meter','retry-still','retry-keep-trying'];
  return first[step-4]??rotatingRetries[(step-11)%rotatingRetries.length];
}

// Start offsets for each line after the first in continuous recordings.
// Taken from the rendered line joins (and the verified speaker break in door.mp3).
export const outsideLineStarts = Object.freeze({
  hear: [3.874, 9.675, 16.129, 19.207, 22.163, 23.071, 24.679, 25.946],
  'retry-setting': [1.010, 4.052],
  'retry-keep-trying': [4.128],
  connected: [2.856],
  door: [11.45],
});
