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
 expect(await page.evaluate(()=>window.outsideAudio.map(s=>s.split('/').at(-1)))).toEqual(['hear.mp3','name.mp3','help.mp3','door.mp3',answer==='yes'?'open.mp3':'closed.mp3','ballot.mp3']);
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
 await page.evaluate(()=>window.emit('yes'));await page.clock.runFor(750);
 await expect(page.locator('#hint')).toContainText('Did they say your name?');
 await page.clock.runFor(12500);await expect(page.locator('#state')).toContainText('Paused without choosing a branch');
 await expect(page.locator('#outsideOutcome')).toBeHidden();
});
