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
 await expect(page.locator('#state')).toContainText('End of this playtest');await expect(page.locator('#caption')).toContainText(line);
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
 await speak('2',1100);await expect(page.locator('#state')).toContainText('End of this playtest');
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
 const expected=['retry-closer','retry-side','retry-one','retry-closer','retry-side','retry-one','retry-keep-trying','retry-closer','retry-side','retry-one','retry-closer'];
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
   const clips=['opening-hear','retry-setting','retry-mic','retry-one','connected'];
   return await Promise.all(clips.map(async id=>{
    const response=await fetch(`./audio/outside-line/${id}.mp3`);if(!response.ok)throw Error(`Missing audio: ${id}`);
    const audio=await ctx.decodeAudioData(await response.arrayBuffer()), samples=audio.getChannelData(0);
    let sum=0,peak=0;for(const x of samples){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
    return {id,seconds:audio.duration,rms:Math.sqrt(sum/samples.length),peak};
   }));
  }finally{await ctx.close();}
 });
 for(const {seconds,rms,peak} of decoded){expect(seconds).toBeGreaterThan(4);expect(seconds).toBeLessThan(34);expect(rms).toBeGreaterThan(.025);expect(peak).toBeLessThan(.96);}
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
