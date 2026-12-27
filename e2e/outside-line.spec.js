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
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['line-hold-01.mp3','opening-hear.mp3','connected.mp3','microwave.mp3','microwave-wait.mp3',`microwave-${result}.mp3`]);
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
 expect(await page.evaluate(()=>window.events)).toEqual(['recording','recording','listening']);
 await page.evaluate(()=>window.emit('go left'));await page.clock.runFor(100);expect(await page.evaluate(()=>window.events.length)).toBe(3);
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
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['line-hold-01.mp3','opening-hear.mp3','retry-setting.mp3','retry-mic.mp3','retry-one.mp3',...expected.map(id=>`${id}.mp3`),'connected.mp3','microwave.mp3']);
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
 const holdCaption=page.locator('#caption');
 await expect(holdCaption).toContainText('Brief phone hold music');
 await page.locator('.player').screenshot({path:'/downloads/voicedriver-hold-playing-390.png',animations:'disabled'});
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBeGreaterThanOrEqual(2);
 const first=await page.evaluate(()=>window.openingPlays.slice(0,2));
 expect(first[0].src).toMatch(/line-hold-01\.mp3$/);expect(first[1].src).toMatch(/opening-hear\.mp3$/);
 expect(first.every(x=>!x.paused)).toBe(true);
 await expect(page.locator('#fallback')).toBeHidden();
 await page.locator('.player').screenshot({path:'/downloads/voicedriver-opening-playing-390.png'});
 await page.locator('#no').click({timeout:12000});
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBe(3);
 expect(await page.evaluate(()=>window.openingPlays[2].src)).toMatch(/retry-setting\.mp3$/);
 await page.locator('#yes').click({timeout:10000});
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length)).toBe(4);
 expect(await page.evaluate(()=>window.openingPlays[3].src)).toMatch(/connected\.mp3$/);
 await expect.poll(()=>page.evaluate(()=>window.openingPlays.length),{timeout:11000}).toBe(5);
 expect(await page.evaluate(()=>window.openingPlays[4].src)).toMatch(/microwave\.mp3$/);
 expect(await page.evaluate(()=>window.openingMic)).toBe(0);
});

test('both rounds play, keeping the ticket, spoken code and all six new yes/no choices distinct',async({page})=>{
 await page.addInitScript(()=>{
  window.beatClips=[];window.beatMics=0;
  navigator.mediaDevices.getUserMedia=()=>{window.beatMics++;throw Error('Unexpected mic');};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.beatClips.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('#storyChoice').selectOption('outside');
 await page.locator('#lab').click();await page.locator('#yes').click();await page.locator('#outside-two').click();
 await expect(page.locator('#hint')).toContainText('Digit 1 of 7');
 const code=await page.evaluate(()=>window.beatClips.filter(x=>/^control-digit-\d-v\d{2}\.mp3$/.test(x)));
 expect(code).toHaveLength(4);expect(code[0]).toMatch(/^control-digit-[1-9]-v02\.mp3$/);expect(code[3]).toMatch(/-v04\.mp3$/);
 expect(new Set(code.map(x=>x.match(/-v(\d{2})/)[1])).size).toBe(4);
 await expect(page.locator('#outside-numbers button:visible')).toHaveCount(10);
 await page.locator('.player').screenshot({path:'/downloads/VoiceDriver-control-room-digits-390.png'});
 for(const [i,digit] of ['zero','seven','seven','two','four','nine','zero'].entries()){
  await expect(page.locator('#hint')).toContainText(`Digit ${i+1} of 7`);await page.locator(`#outside-${digit}`).click();
 }
 await expect(page.locator('#hint')).toContainText('Is the plant mad');await expect(page.locator('#outside-numbers')).toBeHidden();
 await page.locator('#yes').click();await expect(page.locator('#hint')).toContainText('apologize to the pizza place');
 await page.locator('#no').click();await expect(page.locator('#hint')).toContainText('Will the laundry come back');
 await page.locator('#yes').click();
 for(const [hint,answer] of [
  ['Should Mira open one','no'],['Do you think Mira got in','yes'],
  ['Are you biological','no'],['Are you sentient','yes'],
  ['Are Dev’s missing socks','no'],['Does Dev like Jules','no'],
 ]){
   await expect(page.locator('#hint')).toContainText(hint);
   await expect(page.locator('#outside-numbers')).toBeHidden();
   if(hint==='Does Dev like Jules')await page.locator('.player').screenshot({path:'/downloads/VoiceDriver-Beat2-dorm-choice-390.png'});
   await page.locator(`#${answer}`).click();
 }
 await expect(page.locator('#state')).toContainText('End of this playtest');
 expect(await page.evaluate(()=>localStorage.getItem('voicedriver.outside-line.save.v1'))).toBeNull();
 const {clips,mics}=await page.evaluate(()=>({clips:window.beatClips,mics:window.beatMics}));
 expect(mics).toBe(0);expect(clips.filter(x=>x==='control-lottery.mp3')).toHaveLength(1);
 expect(clips.filter(x=>x==='line-hold-01.mp3')).toHaveLength(1);expect(clips.slice(0,2)).toEqual(['line-hold-01.mp3','opening-hear.mp3']);
 expect(clips.filter(x=>/^line-hold-0[2-6]\.mp3$/.test(x))).toEqual([2,3,4,5,6].map(n=>`line-hold-0${n}.mp3`));
 expect(clips).toEqual(expect.arrayContaining(['control-done.mp3','dorm-start.mp3']));
 expect(clips[clips.indexOf('control-arrive.mp3')-1]).toBe('line-hold-02.mp3');
 expect(clips[clips.indexOf('dorm-start.mp3')-1]).toBe('line-hold-03.mp3');
 expect(clips.slice(clips.indexOf('control-lottery.mp3')+1,clips.indexOf('control-done.mp3'))).toEqual([0,7,7,2,4,9,0].map(n=>`sam-digit-${n}.mp3`));
 const final=clips.indexOf('kitchen-letters.mp3');
 expect(clips.slice(final-7,final-1)).toEqual(['dorm-start.mp3','dorm-plant-yes.mp3','dorm-pizza.mp3','dorm-pizza-no.mp3','dorm-laundry.mp3','dorm-laundry-yes.mp3']);
 for(const [i,scene] of ['kitchen-letters','control-simple','dorm-socks'].entries()){
  expect(clips[clips.indexOf(`${scene}.mp3`)-1],`reconnect ${i+3}`).toBe(`line-hold-0${4+i}.mp3`);
 }
 expect(clips.slice(-3)).toEqual(['dorm-crush.mp3','dorm-crush-no.mp3','dorm-wrap.mp3']);
});

test('all 151 Outside Line scene and digit recordings decode in Chromium',async({page})=>{
 await page.goto('/');
 const names=await page.evaluate(async()=>{
  const {beatOne}=await import('/outside-beat-one.js');
  const {beatTwo}=await import('/outside-beat-two.js');
  return [...Object.keys(beatOne),...Object.keys(beatTwo),...Array.from({length:6},(_,i)=>`line-hold-0${i+1}`),...Array.from({length:10},(_,i)=>[`sam-digit-${i}`,...Array.from({length:10},(_,v)=>`control-digit-${i}-v${String(v+1).padStart(2,'0')}`)]).flat()];
 });
 expect(names).toHaveLength(151);
 const decoded=await page.evaluate(async clips=>{
  const ctx=new AudioContext();try{
   const all=[];
   for(let start=0;start<clips.length;start+=10)all.push(...await Promise.all(clips.slice(start,start+10).map(async id=>{
    const r=await fetch(`./audio/outside-line/${id}.mp3`);if(!r.ok)throw Error(`${id}: ${r.status}`);
    const a=await ctx.decodeAudioData(await r.arrayBuffer());let sq=0,peak=0;const samples=a.getChannelData(0);
    for(const s of samples){sq+=s*s;peak=Math.max(peak,Math.abs(s));}
    return {id,duration:a.duration,rms:Math.sqrt(sq/samples.length),peak};
   })));
   return all;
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


test('Outside Line keeps the saved run if reset is canceled and clears only this run if confirmed',async({page})=>{
 await page.addInitScript(()=>{
  window.played=[];window.mics=0;window.hide=()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));};
  window.show=()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));};
  navigator.mediaDevices.getUserMedia=()=>{window.mics++;throw Error('No microphone expected');};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.played.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');
 await page.evaluate(()=>localStorage.setItem('voicedriver.lantern-below.save.v1','other-story-save'));
 await page.locator('#lab').click();await page.clock.runFor(160);await page.locator('#yes').click();await page.clock.runFor(1450);
 await page.locator('#outside-two').click();await page.clock.runFor(6800);await expect(page.locator('#hint')).toContainText('Digit 1 of 7');
 await page.locator('#outside-zero').click();await page.clock.runFor(180);await expect(page.locator('#hint')).toContainText('Digit 2 of 7');
 await page.locator('#outside-seven').click();await page.clock.runFor(180);await expect(page.locator('#hint')).toContainText('Digit 3 of 7');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('voicedriver.outside-line.save.v1')));
 expect(saved.lotteryDigits).toEqual([0,7]);expect(saved.code).toMatch(/^\d{4}$/);
 await page.evaluate(()=>window.hide());await expect(page.locator('#state')).toContainText('app left the foreground');
 await page.evaluate(()=>window.show());await page.clock.runFor(700);await expect(page.locator('#lab')).toHaveText('Resume Outside Line with buttons');
 await page.locator('.player').screenshot({path:'/downloads/VoiceDriver-resume-reset-390.png'});
 await page.locator('#lab').click();await page.clock.runFor(200);await expect(page.locator('#hint')).toContainText('Digit 3 of 7');
 expect(await page.evaluate(()=>window.played.filter(x=>x==='sam-digit-7.mp3').length)).toBe(1);
 await page.reload();await page.locator('#storyChoice').selectOption('outside');await expect(page.locator('#lab')).toHaveText('Resume Outside Line with buttons');
 await page.locator('#lab').click();await page.clock.runFor(200);await expect(page.locator('#hint')).toContainText('Digit 3 of 7');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('voicedriver.outside-line.save.v1')).code)).toBe(saved.code);
 await page.locator('#stop').click();
 let handling=page.waitForEvent('dialog').then(async dialog=>{
  const seen=[dialog.type(),dialog.message()];await dialog.dismiss();return seen;
 });
 await page.locator('#outside-reset-story').click();
 expect(await handling).toEqual(['confirm','Reset Outside Line? This clears your saved scene, code, and digits.']);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('voicedriver.outside-line.save.v1')))).toEqual(saved);
 await expect(page.locator('#lab')).toHaveText('Resume Outside Line with buttons');
 handling=page.waitForEvent('dialog').then(dialog=>dialog.accept());
 await page.locator('#outside-reset-story').click();await handling;
 await expect(page.locator('#state')).toHaveText('Outside Line reset');
 expect(await page.evaluate(()=>localStorage.getItem('voicedriver.outside-line.save.v1'))).toBeNull();
 expect(await page.evaluate(()=>localStorage.getItem('voicedriver.lantern-below.save.v1'))).toBe('other-story-save');
 await page.locator('#lab').click();await page.clock.runFor(200);await expect(page.locator('#hint')).toContainText('Can you hear us?');
 expect(await page.evaluate(()=>window.mics)).toBe(0);
});

test('after the page returns, Outside Line waits for a new voice start and resumes the same retry',async({page})=>{
 await page.addInitScript(()=>{
  window.trace=[];window.currentSpeech=null;
  window.visible=f=>{Object.defineProperty(document,'hidden',{configurable:true,value:!f});document.dispatchEvent(new Event('visibilitychange'));};
  navigator.mediaDevices.getUserMedia=async()=>{window.trace.push('permission');return {getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]};};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.trace.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),120);return Promise.resolve();}};
  window.SpeechRecognition=class{start(){window.trace.push('mic start');window.currentSpeech=this;}abort(){window.trace.push('mic stop');}};
  window.say=t=>window.currentSpeech?.onresult?.({resultIndex:0,results:[{0:{transcript:t,confidence:.95},isFinal:true}]});
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();
 await page.locator('#start').click();await page.clock.runFor(850);
 await page.evaluate(()=>window.say('no'));await page.clock.runFor(850);await expect(page.locator('#caption')).toContainText('Can you hear us now?');
 await page.evaluate(()=>window.visible(false));await expect(page.locator('#state')).toContainText('app left the foreground');
 expect(await page.evaluate(()=>window.trace.at(-1))).toBe('mic stop');
 const count=await page.evaluate(()=>window.trace.length);
 await page.evaluate(()=>window.visible(true));await page.clock.runFor(1200);
 expect(await page.evaluate(()=>window.trace.length)).toBe(count);
 await expect(page.locator('#start')).toHaveText('Prepare receiver');await page.locator('#start').click();
 await expect(page.locator('#start')).toHaveText('Resume Outside Line with voice');await page.locator('#start').click();await page.clock.runFor(850);
 expect(await page.evaluate(n=>window.trace.slice(n),count)).toEqual(['permission','retry-setting.mp3','mic start']);
 await page.evaluate(()=>window.say('no'));await page.clock.runFor(850);await expect(page.locator('#caption')).toContainText("the mic across the kitchen");
});

test('Outside Line can resume the second-round kitchen question without replaying its completed connect cue',async({page})=>{
 await page.addInitScript(()=>{
  window.returnAudio=[];window.returnMics=0;
  navigator.mediaDevices.getUserMedia=()=>{window.returnMics++;throw Error('Unexpected mic');};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.returnAudio.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.goto('/');await page.evaluate(()=>localStorage.setItem('voicedriver.outside-line.save.v1',JSON.stringify({scene:'kitchen-letters',code:'4871',lotteryDigits:[2,3,8,0,1,2,3],leadInPlayed:true})));
 await page.reload();await page.locator('#storyChoice').selectOption('outside');await expect(page.locator('#lab')).toContainText('Resume');await page.locator('#lab').click();
 await expect(page.locator('#hint')).toContainText('Should Mira open one');
 expect(await page.evaluate(()=>window.returnAudio)).toEqual(['kitchen-letters.mp3']);
 await page.locator('#no').click();await expect(page.locator('#hint')).toContainText('Do you think Mira got in');
 await page.locator('#yes').click();await expect(page.locator('#hint')).toContainText('Are you biological');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('voicedriver.outside-line.save.v1')));
 expect(saved).toMatchObject({scene:'control-simple',code:'4871',lotteryDigits:[2,3,8,0,1,2,3],leadInPlayed:true});
 expect(await page.evaluate(()=>window.returnMics)).toBe(0);
});
