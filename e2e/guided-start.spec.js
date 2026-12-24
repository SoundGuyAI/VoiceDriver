import {test,expect} from '@playwright/test';
async function setup(page){
 await page.addInitScript(()=>{
  window.mics=[];window.plays=[];window.asks=0;
  navigator.mediaDevices.getUserMedia=()=>{window.mics.push(navigator.userActivation.isActive);return new Promise((resolve,reject)=>{
   window.allowMic=()=>resolve({getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]});
   window.denyMic=()=>reject(new DOMException('Denied','NotAllowedError'));
  });};
  window.SpeechRecognition=class{start(){window.asks++;}abort(){}};
  window.Audio=class{play(){window.plays.push(this.src);setTimeout(()=>this.onended?.(),140);return Promise.resolve();}pause(){}load(){}removeAttribute(){}};
 });
 await page.goto(process.env.VOICEDRIVER_LIVE_URL||'/');
}
for(const width of [320,390,1280])test(`one guided launcher keeps the parked gate and has separate prepare and start taps at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});await setup(page);await page.locator('#storyChoice').selectOption('outside');await page.locator('#engine').selectOption('browser');
 const primary=page.locator('#start');await expect(primary).toHaveText('Prepare receiver');await expect(page.locator('#hybrid')).toBeHidden();
 await expect(page.locator('.player input[type=checkbox]')).toHaveCount(0);
 await expect(page.locator('#launcher-help')).toContainText('Set up and tap only when safely stopped');
 await primary.evaluate(button=>button.click());
 expect(await page.evaluate(()=>[window.mics.length,window.plays.length])).toEqual([0,0]);
 if(width!==320)await page.locator('.player').screenshot({path:`/downloads/voice-driver-prepare-${width}.png`});
 await primary.click();await expect(primary).toHaveText('Preparing receiver…');await expect(primary).toBeDisabled();
 await page.evaluate(()=>window.denyMic());await expect(page.locator('#launcher-error')).toContainText('permission denied');await expect(primary).toHaveText('Prepare receiver');
 await primary.click();await page.evaluate(()=>window.allowMic());await expect(primary).toHaveText('Start Outside Line with voice');await expect(page.locator('#launcher-error')).toBeHidden();await expect(page.locator('#hybrid')).toBeVisible();
 expect(await page.evaluate(()=>[window.mics,window.plays,window.asks])).toEqual([[true,true],[],0]);
 if(width!==320)await page.locator('.player').screenshot({path:`/downloads/voice-driver-ready-${width}.png`});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await primary.click();await expect(page.locator('#state')).toHaveText('Outside Line: listening for yes or no');await page.locator('#stop').click();
});
test('changing receiver resets the top action; Dungeon Buttons works without preparing or asking for mic',async({page})=>{
 await setup(page);await page.locator('#storyChoice').selectOption('dungeon');await page.locator('#engine').selectOption('browser');
 const primary=page.locator('#dungeon-voice');await expect(primary).toHaveText('Prepare receiver');
 await primary.click();await page.evaluate(()=>window.allowMic());await expect(primary).toHaveText('Play with voice');
 await page.locator('#engine').selectOption('local');await expect(primary).toHaveText('Prepare receiver');await expect(page.locator('#dungeon-hybrid')).toBeHidden();
 await page.locator('#dungeon-play').click();await expect(page.locator('#dungeon-status')).toContainText('Tap a choice. The microphone is off.');
 expect(await page.evaluate(()=>[window.mics.length,window.asks,window.plays])).toEqual([1,0,['./audio/dungeon/narrator-identity/ancestry.mp3']]);
 await page.locator('#dungeon-stop').click();await page.locator('#engine').selectOption('manual');await expect(primary).toBeHidden();
 await page.locator('#dungeon-play').click();await expect(page.locator('#dungeon-status')).toContainText('microphone is off');expect(await page.evaluate(()=>window.mics.length)).toBe(1);
});
test('leaving the foreground discards receiver preparation without starting a story',async({page})=>{
 await setup(page);await page.locator('#engine').selectOption('browser');const primary=page.locator('#start');
 await primary.click();await page.evaluate(()=>window.allowMic());await expect(primary).toHaveText('Start hands-free drama');
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
 await expect(primary).toHaveText('Prepare receiver');await expect(page.locator('#state')).toContainText('left the foreground');
 await page.evaluate(()=>{delete document.hidden;});
 expect(await page.evaluate(()=>[window.mics.length,window.plays.length,window.asks])).toEqual([1,0,0]);
});
