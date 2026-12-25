const scene=(title,act,lines,step)=>({title,act,lines,...step});
const onward=Object.freeze({action:'Continue'});
const kitchen='05 · Kitchen', control='06 · Control room', dorm='07 · Dorm';
export const beatTwo = {
  'kitchen-letters':scene('Still unopened',kitchen,[
    ['Nico','Those are still there.'],
    ['Mira','I know where they are.'],
    ['Nico','You wanted that PhD. Open one.'],
    ['Mira',"I wanted in. That's not the same as wanting to find out I didn't get in."],
    ['Nico','Okay. I can sit here, if you want.'],
    ['Mira','Assistant, should I open one?'],
  ],{question:'Should Mira open one of the letters?'}),
  'kitchen-open-yes':scene('One letter',kitchen,[['Mira','One. Not the one on top.']],onward),
  'kitchen-open-no':scene('The letters can wait',kitchen,[['Mira','See? The envelopes can wait.']],onward),
  'kitchen-guess':scene('One guess',kitchen,[['Mira','But you get one guess. Did I get in?']],{question:'Do you think Mira got in?'}),
  'kitchen-guess-yes':scene('A little hopeful',kitchen,[['Mira',"Don't make me hopeful. Okay. A little hopeful."]],onward),
  'kitchen-guess-no':scene('Only a guess',kitchen,[['Nico',"It's guessing, Mira. It can't see through paper."]],onward),
  'kitchen-wrap':scene('Stay a minute',kitchen,[['Mira','I can open it later. Sit here a minute anyway.']],onward),
  'control-simple':scene('Why simple?',control,[
    ['Grant','So why is this one better than anything else?'],
    ['Eli',"It's simple. That's why it's better."],
    ['Grant','So what? Why is simple good?'],
    ['Eli',"It works more like a biological network than an artificial one. One signal at a time. If it doesn't hear you, it waits."],
    ['Grant',"Let's ask it. Assistant, are you biological?"],
  ],{question:'Are you biological?'}),
  'control-biology-yes':scene('Confidence',control,[['Grant',"That's a lot of confidence for something in your pocket."]],onward),
  'control-biology-no':scene('The theory',control,[['Grant',"There. You've hurt his theory."]],onward),
  'control-sentience':scene('Another test',control,[['Grant','All right, assistant. Are you sentient?']],{question:'Are you sentient?'}),
  'control-sentience-yes':scene('Saying yes',control,[['Eli',"It said yes. That isn't the same as knowing."]],onward),
  'control-sentience-no':scene('Saying no',control,[['Eli','See? It can say no to the boss.']],onward),
  'control-wrap':scene('Leave it on',control,[['Grant','Leave it on. I might have another question.']],onward),
  'dorm-socks':scene('Missing socks',dorm,[['Dev','Assistant, are my missing socks together somewhere?']],{question:'Are Dev’s missing socks together somewhere?'}),
  'dorm-socks-yes':scene('Together',dorm,[['Jules','Good. One couple in this room is doing fine.']],onward),
  'dorm-socks-no':scene('Apart',dorm,[['Jules','Sad. I liked those two together.']],onward),
  'dorm-crush':scene('For real',dorm,[['Jules','Okay. My turn, for real. Assistant, does Dev like me?']],{question:'Does Dev like Jules?'}),
  'dorm-crush-yes':scene('Ask me',dorm,[['Dev',"You could've asked me. But, yeah."]],onward),
  'dorm-crush-no':scene('Ask me',dorm,[['Dev',"That's wrong. You could've asked me. But, yeah."]],onward),
  'dorm-wrap':scene('Without the phone',dorm,[['Jules','Oh. Can you say that again without the phone?']],{playtestEnd:true}),
};
const pair=(stem)=>({yes:`${stem}-yes`,no:`${stem}-no`});
const on=(id)=>({continue:id});
export const beatTwoRoutes = {
  'dorm-laundry-yes':on('kitchen-letters'),'dorm-laundry-no':on('kitchen-letters'),
  'kitchen-letters':pair('kitchen-open'),
  'kitchen-open-yes':on('kitchen-guess'),'kitchen-open-no':on('kitchen-guess'),
  'kitchen-guess':pair('kitchen-guess'),
  'kitchen-guess-yes':on('kitchen-wrap'),'kitchen-guess-no':on('kitchen-wrap'),
  'kitchen-wrap':on('control-simple'),
  'control-simple':pair('control-biology'),
  'control-biology-yes':on('control-sentience'),'control-biology-no':on('control-sentience'),
  'control-sentience':pair('control-sentience'),
  'control-sentience-yes':on('control-wrap'),'control-sentience-no':on('control-wrap'),
  'control-wrap':on('dorm-socks'),
  'dorm-socks':pair('dorm-socks'),
  'dorm-socks-yes':on('dorm-crush'),'dorm-socks-no':on('dorm-crush'),
  'dorm-crush':pair('dorm-crush'),
  'dorm-crush-yes':on('dorm-wrap'),'dorm-crush-no':on('dorm-wrap'),
};
export const beatTwoSettings=Object.freeze(['kitchen-letters','control-simple','dorm-socks']);
