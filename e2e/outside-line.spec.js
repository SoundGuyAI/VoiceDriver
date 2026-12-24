import {test,expect} from '@playwright/test';
for (const [word,result,line] of [['one','cold','Still cold'],['two','right','actually perfect'],['three','hot','Too hot']]) test(`Outside Line buttons: ${word} changes only the microwave payoff`,async({page})=>{
 await page.addInitScript(()=>{
   window.outsideAudio=[];window.mic=0;
   navigator.mediaDevices.getUserMedia=()=>{window.mic++;throw Error('Unexpected mic');};
   window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.outsideAudio.push(this.src);setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.locator('#storyChoice').selectOption('outside');await page.locator('#lab').click();
 await expect(page.locator('#state')).toHaveText('Choose Yes or No');await page.locator('#yes').click();
 await expect(page.locator('#state')).toHaveText('Choose a number');await expect(page.locator('#yes')).toBeHidden();
 await expect(page.locator('#outside-numbers button:visible')).toHaveCount(3);
 await page.locator(`#outside-${word}`).click();
 await expect(page.locator('#state')).toHaveText({cold:'Still cold',right:'Just right',hot:'Too hot'}[result]);await expect(page.locator('#caption')).toContainText(line);
 await expect(page.locator('#outsideOutcome')).toBeHidden();
 expect(await page.evaluate(()=>window.mic)).toBe(0);
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['opening-hear.mp3','connected.mp3','microwave.mp3','microwave-wait.mp3',`microwave-${result}.mp3`]);
});
test('Outside Line voice responses only open after playback and silence picks nothing',async({page})=>{
 await page.addInitScript(()=>{
  window.events=[];window.emit=()=>{};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.events.push('recording');setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
  window.SpeechRecognition=class{start(){window.events.push('listening');window.emit=transcript=>this.onresult?.({resultIndex:0,results:[{0:{transcript,confidence:.9},isFinal:true}]});}abort(){} };
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();
 await expect(page.locator('#state')).toContainText('Receiver ready');await page.locator('#start').click();await page.clock.runFor(850);
 expect(await page.evaluate(()=>window.events)).toEqual(['recording','listening']);
 await page.evaluate(()=>window.emit('go left'));await page.clock.runFor(100);expect(await page.evaluate(()=>window.events.length)).toBe(2);
 await page.evaluate(()=>window.emit('yes'));await page.clock.runFor(1600);
 await expect(page.locator('#hint')).toContainText('How many minutes?');
 await page.clock.runFor(12500);await expect(page.locator('#state')).toContainText('Paused without choosing a branch');
 await expect(page.locator('#outsideOutcome')).toBeHidden();
});

test('Outside Line voice accepts a whole numeric word or digit only during the microwave question',async({page})=>{
 await page.addInitScript(()=>{
  window.emit=()=>{};window.plays=[];
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.plays.push(this.src);setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
  window.SpeechRecognition=class{start(){window.emit=t=>this.onresult?.({resultIndex:0,results:[{0:{transcript:t,confidence:.95},isFinal:true}]});}abort(){}};
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();
 await page.locator('#start').click();await page.clock.runFor(850);
 const speak=async(w,ms)=>{await page.evaluate(t=>window.emit(t),w);await page.clock.runFor(ms);};
 await speak('two',100);await expect(page.locator('#state')).toContainText('yes or no');
 await speak('yes',1700);await expect(page.locator('#state')).toContainText('one, two, or three');
 await speak('yes',50);await speak('two minutes',50);await expect(page.locator('#state')).toContainText('one, two, or three');
 await speak('4',850);await expect(page.locator('#caption')).toContainText("No, that's too long");
 await speak('12',850);await expect(page.locator('#hint')).toContainText('one, two, or three');
 await speak('2',1100);await expect(page.locator('#state')).toHaveText('Just right');
 expect(await page.evaluate(()=>window.plays.at(-1))).toMatch(/microwave-right\.mp3$/);
});

test('Outside Line buttons keep trying across fourteen No answers without assigning a result',async({page})=>{
 await page.addInitScript(()=>{
  window.outsideAudio=[];window.mic=0;
  navigator.mediaDevices.getUserMedia=()=>{window.mic++;throw Error('Unexpected mic');};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.outsideAudio.push(this.src);setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('#storyChoice').selectOption('outside');await page.locator('#lab').click();
 await expect(page.locator('#caption')).toContainText('Is it on?');
 for(const prompt of ['Can you hear us now?','How about now?','Just me this time.']){
  await page.locator('#no').click();await expect(page.locator('#hint')).toContainText(prompt);
 }
 const expected=['retry-closer','retry-side','retry-case','retry-table','retry-meter','retry-still','retry-keep-trying','retry-closer','retry-side','retry-one','retry-closer'];
 for(const [i,clip] of expected.entries()){
  await page.locator('#no').click();await expect(page.locator('#state')).toHaveText('Choose Yes or No');
  expect(await page.evaluate(()=>window.outsideAudio.at(-1))).toMatch(`${clip}.mp3`);
  if(i===6)await expect(page.locator('#caption')).toContainText("No, don't give up. Let's keep trying.");
  await expect(page.locator('#outsideOutcome')).toBeHidden();
 }
 await page.locator('#yes').click();await expect(page.locator('#hint')).toContainText('How many minutes?');
 expect(await page.evaluate(()=>window.mic)).toBe(0);
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['opening-hear.mp3','retry-setting.mp3','retry-mic.mp3','retry-one.mp3',...expected.map(id=>`${id}.mp3`),'connected.mp3','microwave.mp3']);
});

test('Outside Line production opening audio decodes and starts in the actual browser',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
  window.openingPlays=[];window.openingMic=0;
  navigator.mediaDevices.getUserMedia=()=>{window.openingMic++;throw Error('Unexpected mic');};
  const NativeAudio=window.Audio;
  window.Audio=function(){const a=new NativeAudio();a.defaultPlaybackRate=5;a.playbackRate=5;a.addEventListener('playing',()=>{
    if(window.openingPlays.at(-1)?.src!==a.currentSrc)window.openingPlays.push({src:a.currentSrc,duration:a.duration,paused:a.paused});
  });return a;};
 });
 await page.goto('/');await page.locator('#storyChoice').selectOption('outside');
 const decoded=await page.evaluate(async()=>{
  const ctx=new AudioContext();try{
   const clips=['opening-hear','retry-setting','retry-mic','retry-one','connected','retry-case','retry-table','retry-meter','retry-still','microwave-too-long'];
   return await Promise.all(clips.map(async id=>{
    const response=await fetch(`./audio/outside-line/${id}.mp3`);if(!response.ok)throw Error(`Missing audio: ${id}`);
    const audio=await ctx.decodeAudioData(await response.arrayBuffer()), samples=audio.getChannelData(0);
    let sum=0,peak=0;for(const x of samples){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
    return {id,seconds:audio.duration,rms:Math.sqrt(sum/samples.length),peak};
   }));
  }finally{await ctx.close();}
 });
 for(const {seconds,rms,peak} of decoded){expect(seconds).toBeGreaterThan(3);expect(seconds).toBeLessThan(34);expect(rms).toBeGreaterThan(.025);expect(peak).toBeLessThan(.96);}
 await page.locator('#lab').click();
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBe(1);
 expect(await page.evaluate(()=>window.openingPlays[0].paused)).toBe(false);
 expect(await page.evaluate(()=>window.openingPlays[0].src)).toMatch(/opening-hear\.mp3$/);
 await expect(page.locator('#fallback')).toBeHidden();
 await page.locator('.player').screenshot({path:'/downloads/voicedriver-opening-playing-390.png'});
 await page.locator('#no').click({timeout:12000});
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBe(2);
 expect(await page.evaluate(()=>window.openingPlays[1].src)).toMatch(/retry-setting\.mp3$/);
 await page.locator('#yes').click({timeout:10000});
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBe(3);
 expect(await page.evaluate(()=>window.openingPlays[2].src)).toMatch(/connected\.mp3$/);
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length),{timeout:11000}).toBe(4);
 expect(await page.evaluate(()=>window.openingPlays[3].src)).toMatch(/microwave\.mp3$/);
 expect(await page.evaluate(()=>window.openingMic)).toBe(0);
});

test('all three beat-one scenes play, the code and seven digits are distinct, and the dorm ends the slice',async({page})=>{
 await page.addInitScript(()=>{
  window.beatClips=[];window.beatMics=0;
  navigator.mediaDevices.getUserMedia=()=>{window.beatMics++;throw Error('Unexpected mic');};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.beatClips.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('#storyChoice').selectOption('outside');
 await page.locator('#lab').click();await page.locator('#yes').click();await page.locator('#outside-two').click();
 await expect(page.locator('#hint')).toContainText('Digit 1 of 7');
 const code=await page.evaluate(()=>window.beatClips.filter(x=>/^control-digit-\d\.mp3$/.test(x)));
 expect(code).toHaveLength(4);expect(code[0]).not.toBe('control-digit-0.mp3');
 await expect(page.locator('#outside-numbers button:visible')).toHaveCount(10);
 await page.locator('.player').screenshot({path:'/downloads/VoiceDriver-control-room-digits-390.png'});
 for(const [i,digit] of ['zero','seven','seven','two','four','nine','zero'].entries()){
  await expect(page.locator('#hint')).toContainText(`Digit ${i+1} of 7`);await page.locator(`#outside-${digit}`).click();
 }
 await expect(page.locator('#hint')).toContainText('Is the plant mad');await expect(page.locator('#outside-numbers')).toBeHidden();
 await page.locator('#yes').click();await expect(page.locator('#hint')).toContainText('apologize to the pizza place');
 await page.locator('#no').click();await expect(page.locator('#hint')).toContainText('Will the laundry come back');
 await page.locator('#yes').click();await expect(page.locator('#state')).toContainText('End of this playtest');
 const {clips,mics}=await page.evaluate(()=>({clips:window.beatClips,mics:window.beatMics}));
 expect(mics).toBe(0);expect(clips.filter(x=>x==='control-lottery.mp3')).toHaveLength(1);
 expect(clips.slice(-6)).toEqual(['dorm-start.mp3','dorm-plant-yes.mp3','dorm-pizza.mp3','dorm-pizza-no.mp3','dorm-laundry.mp3','dorm-laundry-yes.mp3']);
});

test('every control-room and dorm recording decodes, including all ten spoken digits',async({page})=>{
 await page.goto('/');
 const names=await page.evaluate(async()=>{
  const {beatOne}=await import('/outside-beat-one.js');
  return [...Object.keys(beatOne),...Array.from({length:10},(_,i)=>`control-digit-${i}`)];
 });
 expect(names).toHaveLength(24);
 const decoded=await page.evaluate(async clips=>{
  const ctx=new AudioContext();try{
   return await Promise.all(clips.map(async id=>{
    const r=await fetch(`./audio/outside-line/${id}.mp3`);if(!r.ok)throw Error(`${id}: ${r.status}`);
    const a=await ctx.decodeAudioData(await r.arrayBuffer());let sq=0,peak=0;const samples=a.getChannelData(0);
    for(const s of samples){sq+=s*s;peak=Math.max(peak,Math.abs(s));}
    return {id,duration:a.duration,rms:Math.sqrt(sq/samples.length),peak};
   }));
  }finally{await ctx.close();}
 },names);
 for(const {id,duration,rms,peak} of decoded){expect(duration,id).toBeGreaterThan(.18);expect(duration,id).toBeLessThan(30);expect(rms,id).toBeGreaterThan(.018);expect(peak,id).toBeLessThan(.99);}
});

test('control-room voice gate accepts seven single digits, not a phrase or repeated recognition',async({page})=>{
 await page.addInitScript(()=>{
  window.emit=()=>{};
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
  window.SpeechRecognition=class{start(){window.emit=t=>this.onresult?.({resultIndex:0,results:[{0:{transcript:t,confidence:.95},isFinal:true}]});}abort(){}};
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();
 await page.locator('#start').click();await page.clock.runFor(850);
 const speak=async(w,ms)=>{await page.evaluate(t=>window.emit(t),w);await page.clock.runFor(ms);};
 await speak('yes',1700);await speak('3',5500);
 await expect(page.locator('#hint')).toContainText('Digit 1 of 7');
 await speak('zero two',80);await speak('yes',80);await expect(page.locator('#hint')).toContainText('Digit 1 of 7');
 await speak('0',60);await speak('two',100);await expect(page.locator('#hint')).toContainText('Digit 2 of 7');await page.clock.runFor(550);
 for(const word of ['zero','3','three','nine','1','zero'])await speak(word,800);
 await page.clock.runFor(550);await expect(page.locator('#hint')).toContainText('Is the plant mad');
});

test('an interrupted browser receiver during No #3 keeps that retry and can reopen or switch to taps',async({page})=>{
 await page.addInitScript(()=>{
  window.speech=null;window.plays=[];
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.plays.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
  window.SpeechRecognition=class{start(){window.speech=this;}abort(){}};
  window.say=transcript=>window.speech?.onresult?.({resultIndex:0,results:[{0:{transcript,confidence:.96},isFinal:true}]});
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();
 await page.locator('#start').click();await page.clock.runFor(850);
 for(let i=0;i<3;i++){await page.evaluate(()=>window.say('no'));await page.clock.runFor(850);}
 await expect(page.locator('#caption')).toContainText('Just me this time');
 await page.evaluate(()=>window.speech.onerror({error:'no-speech'}));await page.clock.runFor(500);
 await page.evaluate(()=>window.speech.onend());await page.clock.runFor(500);
 await page.evaluate(()=>window.say('no'));await page.clock.runFor(850);
 await expect(page.locator('#caption')).toContainText('little closer');
 await page.evaluate(()=>window.speech.onerror({error:'network'}));
 await expect(page.locator('#state')).toContainText('speech network service failed');await expect(page.locator('#outside-resume')).toBeVisible();
 for(const [i,id] of ['retry-side','retry-case','retry-table','retry-meter','retry-still','retry-keep-trying','retry-closer','retry-side'].entries()){
  await page.locator('#no').click();await page.clock.runFor(800);
  expect(await page.evaluate(()=>window.plays.at(-1))).toBe(`${id}.mp3`);
  if(i===5)await expect(page.locator('#caption')).toContainText("Let's keep trying");
 }
 await page.locator('#yes').click();await page.clock.runFor(1500);await expect(page.locator('#hint')).toContainText('How many minutes?');
});
