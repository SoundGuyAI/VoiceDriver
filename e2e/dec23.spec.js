import {test,expect} from '@playwright/test';

test('restored tab requires a fresh parked mic check and can recover in place',async({page})=>{
  await page.addInitScript(()=>{
    window.checks=[];window.stoppedTracks=0;
    navigator.mediaDevices.getUserMedia=()=>{
      window.checks.push(navigator.userActivation.isActive);
      if(window.checks.length===2) return Promise.reject(new DOMException('Denied','NotAllowedError'));
      const track={stop:()=>window.stoppedTracks++};
      return Promise.resolve({getTracks:()=>[track],getAudioTracks:()=>[track]});
    };
    window.SpeechRecognition=class{start(){window.speechStarts=(window.speechStarts||0)+1;}abort(){}};
  });
  await page.goto('/');await page.locator('#engine').selectOption('browser');
  await page.locator('#prepare').click();await expect(page.locator('#state')).toContainText('Receiver ready');
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await expect(page.locator('#state')).toContainText('Restored tab');
  await expect(page.locator('#start')).toHaveText('Prepare receiver');
  await page.locator('#start').click();await expect(page.locator('#launcher-error')).toContainText('permission denied');
  await page.locator('#prepare').click();await expect(page.locator('#state')).toContainText('Receiver ready');
  expect(await page.evaluate(()=>[window.checks,window.stoppedTracks])).toEqual([[true,true,true],2]);
  await page.locator('summary').click();await page.locator('#test').click();
  await expect(page.locator('#workbenchState')).toHaveText('Workbench listening');
  expect(await page.evaluate(()=>window.speechStarts)).toBe(1);
});

for(const cast of ['female','male']) test(`full story: ${cast} cast has tight radio transitions and no microphone`,async({page})=>{
  await page.addInitScript(()=>{
    window.paths=[];window.starts=[];window.micRequests=0;
    navigator.mediaDevices.getUserMedia=()=>{window.micRequests++;throw Error('unexpected mic request');};
    window.Audio=class{removeAttribute(){}load(){}pause(){}play(){window.paths.push(this.src);window.starts.push(performance.now());setTimeout(()=>this.onended?.(),2);return Promise.resolve();}};
  });
  await page.goto('/');await page.clock.install();
  await page.locator('#storyChoice').selectOption('full');await page.locator('#voice').selectOption(cast);await page.locator('#start').click();
  await page.clock.runFor(45000);
  await expect(page.locator('#state')).toHaveText('Transmission complete');
  const {paths,starts,micRequests}=await page.evaluate(()=>({paths,starts,micRequests}));
  expect(micRequests).toBe(0);
  const lines=paths.filter(path=>!path.includes('/effects/'));
  expect(lines).toHaveLength(53);
  expect(lines[0]).toContain(`/cypher/${cast}/c01.mp3`);
  expect(lines).toContain(`./audio/story/narrator/${cast==='female'?'male':'female'}/n01.mp3`);
  expect(lines).not.toContain(`./audio/story/cypher/${cast}/c04.mp3`);
  expect(lines.at(-1)).toContain(`/background/${cast}/r35.mp3`);
  const closed=paths.findIndex(path=>path.includes('/background/effects/close'));
  expect(paths[closed+1]).toContain('/background/effects/open');
  expect(starts[closed+1]-starts[closed]).toBe(652);
  expect(starts[3]-starts[2]).toBe(952);
});

test('packaged Wall Tones audio starts in the story selector on a phone viewport',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');await page.locator('#storyChoice').selectOption('full');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);

  const voice=page.waitForResponse(r=>r.url().endsWith('/audio/story/cypher/female/c01.mp3')&&r.ok());
  await page.locator('#start').click();await voice;
  await expect(page.locator('#caption')).toContainText('Connection... established.');
  await expect(page.locator('#caption')).toContainText('Radio closes',{timeout:12000});
  await page.locator('#stop').click();await expect(page.locator('#state')).toContainText('Stopped');
});
