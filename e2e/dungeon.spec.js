import {test,expect} from '@playwright/test';
test('parked dungeon choice saves on reload, cancelled reset preserves it, confirmed reset preserves other stories',async({page})=>{
 await page.addInitScript(()=>{window.mics=0;window.Audio=class{play(){setTimeout(()=>this.onended?.(),110);return Promise.resolve();}pause(){}load(){}removeAttribute(){}};navigator.mediaDevices.getUserMedia=()=>{window.mics++;throw Error('Unexpected mic');};});
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.evaluate(()=>localStorage.setItem('other-story','leave this alone'));
 await page.locator('#storyChoice').selectOption('dungeon');await expect(page.locator('#dungeon-play')).toHaveText('Play with buttons');
 await page.locator('#dungeon-play').click();
 for(const word of ['right','down','yes','one','left','yes'])await page.locator(`#dungeon-choices [data-word=${word}]`).click();
 await expect(page.locator('#dungeon-state')).toHaveText('The lantern room');
 await page.locator('#dungeon-panel').screenshot({path:'/downloads/lantern-below-button-local-phone.png'});
 await page.reload();await page.locator('#storyChoice').selectOption('dungeon');
 await expect(page.locator('#dungeon-play')).toHaveText('Resume with buttons');await page.locator('#dungeon-play').click();
 await expect(page.locator('#dungeon-state')).toHaveText('The lantern room');await page.locator('#dungeon-stop').click();
 await page.locator('#dungeon-reset').click();await page.locator('#dungeon-reset-cancel').click();
 await expect(page.locator('#dungeon-play')).toHaveText('Resume with buttons');await page.locator('#dungeon-play').click();
 await expect(page.locator('#dungeon-state')).toHaveText('The lantern room');await page.locator('#dungeon-stop').click();
 await page.locator('#dungeon-reset').click();await page.locator('#dungeon-reset-apply').click();
 await expect(page.locator('#dungeon-play')).toHaveText('Play with buttons');
 await page.locator('#dungeon-play').click();await expect(page.locator('#dungeon-state')).toHaveText('Before the descent');
 expect(await page.evaluate(()=>[localStorage.getItem('other-story'),window.mics])).toEqual(['leave this alone',0]);
 await page.locator('#dungeon-stop').click();await page.locator('#storyChoice').selectOption('outside');await expect(page.locator('#dungeon-panel')).toBeHidden();
 await expect(page.locator('#lab')).toHaveText('Play Outside Line with buttons');
});
test('dungeon voice only takes each scene vocabulary, plays in order, and scopes numerals away from workbench',async({page})=>{
 await page.addInitScript(()=>{
  window.events=[];window.speak=()=>{};
  window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.events.push(this.src.split('/').at(-1));setTimeout(()=>this.onended?.(),180);return Promise.resolve();}};
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
  window.SpeechRecognition=class{start(){window.events.push('listen');window.speak=transcript=>this.onresult?.({resultIndex:0,results:[{0:{transcript,confidence:.9},isFinal:true}]});}abort(){window.events.push('closed');}};
 });
 await page.goto('/');await page.clock.install();await page.locator('#storyChoice').selectOption('dungeon');await page.locator('#engine').selectOption('browser');
 await page.locator('#prepare').click();await expect(page.locator('#state')).toContainText('Receiver ready');
 await page.locator('#dungeon-voice').click();await expect(page.locator('#dungeon-status')).toContainText('narrator is speaking');
 expect(await page.evaluate(()=>window.events)).toEqual(['ancestry.mp3']);
 await page.evaluate(()=>window.speak('yes'));await page.clock.runFor(650);await expect(page.locator('#dungeon-state')).toHaveText('Before the descent');
 async function utter(word){await page.evaluate(w=>window.speak(w),word);await page.clock.runFor(650);}
 for(const word of ['one','yes','no','up'])await utter(word);
 await expect(page.locator('#dungeon-state')).toHaveText('Before the descent');
 await expect(page.locator('#dungeon-status')).toContainText('left or right');
 await utter('right');await expect(page.locator('#dungeon-status')).toContainText('up or down');
 for(const word of ['yes','no','left','right'])await utter(word);
 await expect(page.locator('#dungeon-state')).toHaveText('What you carry');
 await utter('down');await expect(page.locator('#dungeon-state')).toHaveText('The flooded landing');
 await utter('up');await expect(page.locator('#dungeon-state')).toHaveText('The flooded landing');
 await utter('yes');
 await expect(page.locator('#dungeon-status')).toContainText('one or five');
 await utter('yes');await expect(page.locator('#dungeon-state')).toHaveText('Two things in the dark');
 await utter('1');await expect(page.locator('#dungeon-status')).toContainText('left or right');
 await utter('go left');await expect(page.locator('#dungeon-state')).toHaveText('The split stair');
 await utter('left');await utter('yes');await utter('no');await expect(page.locator('#dungeon-status')).toHaveText('Dungeon complete.');
 expect((await page.evaluate(()=>window.events)).filter(s=>s.endsWith('.mp3'))).toEqual(['ancestry','role','foyer','inspect','junction','sluice-dial','lantern-sluice-cleared','ending-leave'].map(x=>x+'.mp3'));
 await page.locator('#storyChoice').selectOption('lab');await page.locator('summary').click();await page.locator('#test').click();
 await expect(page.locator('#state')).toHaveText('Workbench listening');for(const word of ['five','up','down']){await utter(word);await expect(page.locator('#result')).toContainText('rejected');}
});
test('dungeon silence and playback failure never choose or overwrite the last good save',async({page})=>{
 await page.addInitScript(()=>{
  window.SoundFiles=[];window.breakAudio=false;window.Audio=class{pause(){}load(){}removeAttribute(){}play(){window.SoundFiles.push(this.src);setTimeout(()=>window.breakAudio?this.onerror?.():this.onended?.(),150);return Promise.resolve();}};
  navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});window.SpeechRecognition=class{start(){}abort(){}};
 });
 await page.goto('/');await page.clock.install(); await page.locator('#storyChoice').selectOption('dungeon');
 await page.locator('#dungeon-play').click();await page.clock.runFor(220);await page.locator('#dungeon-choices [data-word=right]').click();
 await page.locator('#dungeon-stop').click();await page.locator('#storyChoice').selectOption('lab');await page.locator('#storyChoice').selectOption('dungeon');
 await page.locator('#engine').selectOption('browser');await page.locator('#prepare').click();await expect(page.locator('#state')).toContainText('Receiver ready');
 await page.locator('#dungeon-voice').click();await page.clock.runFor(12800);
 await expect(page.locator('#dungeon-status')).toContainText('No answer received');await expect(page.locator('#dungeon-voice')).toHaveText('Resume with voice');
 await page.evaluate(()=>window.breakAudio=true);await page.locator('#dungeon-voice').click();await page.clock.runFor(900);
 await expect(page.locator('#dungeon-status')).toContainText('No story step was skipped');
 const sources=await page.evaluate(()=>window.SoundFiles);expect(sources).toEqual(['./audio/dungeon/narrator-identity/ancestry.mp3','./audio/dungeon/narrator-identity/role.mp3','./audio/dungeon/narrator-identity/role.mp3','./audio/dungeon/narrator-identity/role.mp3']);
 await page.locator('#dungeon-play').click();await expect(page.locator('#dungeon-state')).toHaveText('What you carry');
});
test('parked Buttons mode plays genuine audible ancestry and class MP3s without a microphone',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
  const RealAudio=window.Audio;window.audioMetrics=[];window.mics=0;
  navigator.mediaDevices.getUserMedia=()=>{window.mics++;throw Error('Unexpected microphone');};
  window.Audio=function VoiceDriverAudio(){
    const audio=new RealAudio(),context=new AudioContext(),meter=context.createAnalyser();
    context.createMediaElementSource(audio).connect(meter);meter.connect(context.destination);const play=audio.play.bind(audio);
    audio.play=()=>{void context.resume();return play();};
    const samples=new Float32Array(meter.fftSize);
    audio.addEventListener('playing',()=>{const key=audio.currentSrc;let peak=0;const id=setInterval(()=>{
      if(audio.currentSrc!==key||audio.paused){clearInterval(id);return;}
      meter.getFloatTimeDomainData(samples);for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
      if(peak>.025){window.audioMetrics.push({href:key,peak,muted:audio.muted,volume:audio.volume,duration:audio.duration});clearInterval(id);}
    },80);});
    window.storyAudio=audio;return audio;
  };
 });
 await page.goto(process.env.VOICEDRIVER_LIVE_URL||'/');await page.locator('#storyChoice').selectOption('dungeon');await page.locator('#dungeon-play').click();
 await expect(page.locator('#dungeon-line')).toContainText('The leaf on the left is for elves.');
 await expect.poll(()=>page.evaluate(()=>window.audioMetrics.length),{timeout:10000}).toBe(1);
 await expect(page.locator('#dungeon-choices [data-word=right]')).toBeDisabled();
 await page.locator('.player').screenshot({path:'/downloads/voice-driver-dungeon-audio-390.png'});
 await page.evaluate(()=>{window.storyAudio.currentTime=window.storyAudio.duration-.1;});
 await page.locator('#dungeon-choices [data-word=right]').click();
 await expect(page.locator('#dungeon-line')).toContainText('If you’re a warrior, choose up.');
 await expect.poll(()=>page.evaluate(()=>window.audioMetrics.length),{timeout:10000}).toBe(2);
 const result=await page.evaluate(()=>({clips:window.audioMetrics,micRequests:window.mics}));
 expect(result.micRequests).toBe(0);expect(result.clips.map(c=>new URL(c.href).pathname.split('/').slice(-2).join('/'))).toEqual(['narrator-identity/ancestry.mp3','narrator-identity/role.mp3']);
 for(const clip of result.clips){expect(clip.muted).toBe(false);expect(clip.volume).toBe(1);expect(clip.duration).toBeGreaterThan(15);expect(clip.peak).toBeGreaterThan(.025);}
 console.log('Real browser audio:',JSON.stringify(result));await page.locator('#dungeon-stop').click();
});
