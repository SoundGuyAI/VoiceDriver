import {test,expect} from '@playwright/test';
async function mock(page){
 await page.addInitScript(()=>{
  window.started=[];window.paused=[];window.seeks=[];window.mics=0;window.word=()=>{};window.finishAudio=()=>{};
  navigator.mediaDevices.getUserMedia=async()=>{window.mics++;return {getTracks:()=>[{stop(){}}],getAudioTracks:()=>[{}]};};
  window.Audio=class{readyState=4;at=0;get currentTime(){return this.at;}set currentTime(t){this.at=t;window.seeks.push(t);}play(){this.at=0;window.started.push(this.src);window.finishAudio=()=>this.onended?.();return Promise.resolve();}pause(){window.paused.push(this.src);}load(){}removeAttribute(){this.src='';}};
  window.SpeechRecognition=class{start(){window.word=(transcript)=>this.onresult?.({resultIndex:0,results:[{0:{transcript,confidence:.95},isFinal:true}]});}abort(){}};
 });
 await page.clock.install();
}
async function finish(page){await page.evaluate(()=>window.finishAudio());await page.clock.runFor(600);}
async function word(page,answer){await page.evaluate(w=>window.word(w),answer);}
async function prep(page,kind){
 await page.locator(`#${kind}engine`).selectOption('browser');await page.locator(`#${kind}prepare`).click();
 await expect(page.locator(kind?'#map-receiver-state':'#state')).toContainText('Receiver ready');
}
test('outside hybrid Skip Line opens the choice; accepted voice is colored during next playback, tap does not claim recognition',async({page})=>{
 await mock(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('#storyChoice').selectOption('outside');await prep(page,'');await page.locator('#hybrid').click();
 await expect(page.locator('#yes')).toBeDisabled();await word(page,'yes');await expect(page.locator('#voice-detected')).toBeHidden();
 const skip=page.locator('#skip-line');
 await expect(page.locator('#caption')).toContainText('Brief phone hold music');await finish(page);
 await skip.click();await expect(page.locator('#yes')).toBeDisabled();await expect(page.locator('#state')).toHaveText('A voice in the kitchen');
 expect(await page.evaluate(()=>window.seeks)).toEqual([3.874]);
 for(let i=0;i<8;i++)await skip.click();
 await page.clock.runFor(550);await expect(page.locator('#yes')).toBeEnabled();await expect(skip).toBeHidden();
 await word(page,'banana');await expect(page.locator('#voice-detected')).toBeHidden();
 await word(page,'yes');await expect(page.locator('#state')).toHaveText('Weak connection');await expect(page.locator('#voice-detected')).toHaveText('Heard: yes');
 await expect(page.locator('.player')).toHaveAttribute('data-heard','yes');await expect(page.locator('#yes')).toBeDisabled();
 await page.locator('.player').screenshot({path:'/downloads/voice-driver-hybrid-390.png'});
 await page.clock.runFor(2500);await expect(page.locator('#voice-detected')).toBeHidden();await finish(page);await expect(page.locator('#state')).toHaveText('Something easy');await finish(page);
 await page.locator('#outside-two').click();await expect(page.locator('#state')).toHaveText('While it runs');await expect(page.locator('#voice-detected')).toBeHidden();
 expect(await page.evaluate(()=>window.paused[0])).toMatch(/opening-hear\.mp3$/);
});
test('dungeon main hybrid preserves answer gating and normal save semantics',async({page})=>{
 await mock(page);await page.goto('/');await page.locator('#storyChoice').selectOption('dungeon');await prep(page,'');
 await page.locator('#dungeon-hybrid').click();await expect(page.locator('#dungeon-choices [data-word=right]')).toBeDisabled();
 await page.locator('#skip-line').click();await page.clock.runFor(500);await expect(page.locator('#dungeon-choices [data-word=right]')).toBeEnabled();
 await word(page,'right');await expect(page.locator('#voice-detected')).toHaveText('Heard: right');await expect(page.locator('#dungeon-state')).toHaveText('What you carry');
 await finish(page);await page.locator('#dungeon-choices [data-word=down]').click();await expect(page.locator('#dungeon-state')).toHaveText('The flooded landing');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('voicedriver.lantern-below.save.v1')).role)).toBe('wizard');
});
for(const width of [320,390,1280])test(`tree hybrid branch taps, sticky playback, jump opt-in, and stop at ${width}px`,async({page})=>{
 await mock(page);await page.setViewportSize({width,height:844});await page.goto('/dialogue-map.html');
 await expect(page.locator('#story-tree article')).toHaveCount(0);await page.locator('#map-reveal').click();
 expect(await page.evaluate(()=>window.mics)).toBe(0);await page.getByRole('button',{name:'Set up tree playback'}).click();
 await expect(page.locator('.map-controls-setup input[type=checkbox]')).toHaveCount(0);
 await page.locator('#map-start-hybrid').click();await expect(page.locator('#map-receiver-state')).toContainText('Prepare the selected voice receiver');
 await prep(page,'map-');await page.locator('#map-start-hybrid').click();
 await expect(page.locator('#hear')).toHaveAttribute('aria-current','step');await expect(page.locator('#map-jump')).not.toBeChecked();
 await expect(page.locator('.map-choice')).toHaveCount(0);await expect(page.locator('#map-caption')).toContainText('Brief phone hold music');await finish(page);await page.locator('#map-skip').click();
 expect(await page.evaluate(()=>window.seeks.at(-1))).toBe(3.874);await expect(page.locator('.map-choice')).toHaveCount(0);await finish(page);
 await expect(page.locator('#connected .map-choice')).toHaveText('Yes');await expect(page.locator('#retry-setting .map-choice')).toHaveText('No');
 await word(page,'yes');await expect(page.locator('#connected')).toHaveAttribute('aria-current','step');await expect(page.locator('#map-heard')).toHaveText('Heard: yes');
 if(width!==320)await page.screenshot({path:`/downloads/voice-driver-tree-heard-${width}.png`});
 await finish(page);await expect(page.locator('#microwave')).toHaveAttribute('aria-current','step');await finish(page);await page.locator('#wait-one .map-choice').click();await expect(page.locator('#wait-one')).toHaveAttribute('aria-current','step');
 await page.locator('#map-jump').check();await page.locator('#wait-two h2 a').click();await expect(page.locator('#wait-two')).toHaveAttribute('aria-current','step');
 expect(await page.evaluate(()=>window.started.at(-1))).toMatch(/microwave-wait.mp3$/);await page.locator('#map-skip').click();
 expect(await page.evaluate(()=>window.seeks.at(-1))).toBe(2.25);await finish(page);
 await expect(page.locator('#microwave-right')).toHaveAttribute('aria-current','step');
 if(width!==320)await page.screenshot({path:`/downloads/voice-driver-tree-jump-${width}.png`});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#map-stop').click();await expect(page.locator('#map-jump')).not.toBeChecked();await expect(page.locator('#map-playing-status')).toContainText('Stopped');
});
test('dungeon tree tap and remote jump use correct contextual audio without touching a saved run',async({page})=>{
 await mock(page);await page.goto('/dungeon-map.html');await page.evaluate(()=>localStorage.setItem('voicedriver.lantern-below.save.v1','saved-run-sentinel'));
 await page.locator('#map-reveal').click();await page.getByRole('button',{name:'Set up tree playback'}).click();await page.locator('#map-start-taps').click();await finish(page);
 await expect(page.locator('#role .map-choice')).toHaveCount(2);await page.locator('#role [data-word=right]').click();await expect(page.locator('#role')).toHaveAttribute('aria-current','step');
 await page.locator('#map-jump').check();await page.locator('#sluice-cleared h2 a').click();await expect(page.locator('#sluice-cleared')).toHaveAttribute('aria-current','step');
 await page.locator('#lantern .map-choice').click();await expect(page.locator('#lantern')).toHaveAttribute('aria-current','step');
 expect(await page.evaluate(()=>[window.mics,window.started.at(-1),localStorage.getItem('voicedriver.lantern-below.save.v1')])).toEqual([0,'./audio/dungeon/narrator-v2/lantern-sluice-cleared.mp3','saved-run-sentinel']);
 await page.locator('#map-reveal').click();await expect(page.locator('#map-content')).toBeHidden();await page.locator('#map-reveal').click();await expect(page.locator('.map-now')).toBeHidden();
});

for (const mode of ['buttons','voice']) test(`Outside Line Skip Line seeks during ${mode} without answering`,async({page})=>{
 await mock(page);await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.locator('#storyChoice').selectOption('outside');
 if(mode==='voice')await prep(page,'');
 await page.locator(mode==='voice'?'#start':'#lab').click();
 const skip=page.locator('#skip-line');
 await expect(skip).toBeVisible();await expect(skip).toBeEnabled();
 await expect(page.locator('#caption')).toContainText('Brief phone hold music');await finish(page);
 await expect(page.locator('#caption')).toContainText('Mira: Hello? Can you hear us?');
 await expect(page.locator('#caption')).not.toContainText('Yes or no.');
 await skip.click();await skip.click();
 expect(await page.evaluate(()=>window.seeks)).toEqual([3.874,9.675]);
 await expect(page.locator('#state')).toHaveText('A voice in the kitchen');
 await expect(page.locator('#fallback')).toBeHidden();
 expect(await page.evaluate(()=>window.started)).toHaveLength(2);
 expect(await page.evaluate(()=>window.paused)).toHaveLength(0);
 await finish(page);await expect(skip).toBeHidden();
 await expect(page.locator('#hint')).toContainText('Can you hear us?');
 if(mode==='buttons'){
  expect(await page.evaluate(()=>window.mics)).toBe(0);
  await page.locator('#no').click();await expect(page.locator('#caption')).not.toContainText('Yes or no.');
  await skip.click();await expect(page.locator('#state')).toHaveText('Try the other setting');
  expect(await page.evaluate(()=>window.seeks.at(-1))).toBe(1.010);
 }
});
