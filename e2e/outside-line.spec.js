import {test,expect} from '@playwright/test';
for (const [answer,consequence] of [['yes',/neighbor has a seat and a vote/],['no',/neighbor was heard but couldn’t vote/]]) test(`Outside Line buttons: ${answer} completes without mic, preserves choice`,async({page})=>{
 await page.addInitScript(()=>{
   window.outsideAudio=[];window.mic=0;
   navigator.mediaDevices.getUserMedia=()=>{window.mic++;throw Error('Unexpected mic');};
   window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.outsideAudio.push(this.src);setTimeout(()=>this.onended?.(),20);return Promise.resolve();}};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.locator('#storyChoice').selectOption('outside');await page.locator('#lab').click();
 await expect(page.locator('#state')).toHaveText('Choose Yes or No');
 for(const word of ['yes','no','yes',answer])await page.locator(`#${word}`).click();
 await expect(page.locator('#state')).toHaveText('Outside Line: episode complete');
 await expect(page.locator('#outsideOutcome')).toContainText(consequence);
 expect(await page.evaluate(()=>window.mic)).toBe(0);
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['opening-hear.mp3','connected.mp3','name.mp3','help.mp3','door.mp3',answer==='yes'?'open.mp3':'closed.mp3','ballot.mp3']);
 await page.screenshot({path:`/downloads/outside-line-preview-choice-${answer}.png`,fullPage:true});
 await page.locator('#storyChoice').selectOption('full');await expect(page.locator('#outsideOutcome')).toBeHidden();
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
 await expect(page.locator('#hint')).toContainText('Did they say your name?');
 await page.clock.runFor(12500);await expect(page.locator('#state')).toContainText('Paused without choosing a branch');
 await expect(page.locator('#outsideOutcome')).toBeHidden();
});

test('Outside Line buttons hear three different retries, then stop without a story ending',async({page})=>{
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
 await page.locator('.player').screenshot({path:'/downloads/voicedriver-opening-third-retry-390.png'});
 await page.locator('#no').click();
 await expect(page.locator('#state')).toHaveText('End of this playtest path. No story outcome was chosen.');
 await expect(page.locator('#outsideOutcome')).toBeHidden();
 await expect(page.locator('#fallback')).toBeHidden();
 expect(await page.evaluate(()=>window.mic)).toBe(0);
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['opening-hear.mp3','retry-setting.mp3','retry-mic.mp3','retry-one.mp3']);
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
 expect(await page.evaluate(()=>window.openingPlays[3].src)).toMatch(/name\.mp3$/);
 expect(await page.evaluate(()=>window.openingMic)).toBe(0);
});
