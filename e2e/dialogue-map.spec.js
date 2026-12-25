import {test,expect} from '@playwright/test';
for(const width of [320,390,1280])for(const kind of ['outside','dungeon'])test(`${kind} tree: spoiler gate, real connectors and transcript links at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.addInitScript(()=>{window.micCalls=0;navigator.mediaDevices.getUserMedia=()=>{window.micCalls++;throw Error('Unexpected microphone call');};});
 await page.goto('/');
 const dungeon=kind==='dungeon',title=dungeon?'The Lantern Below':'Outside Line';
 await page.getByRole('link',{name:`${title} story tree (spoilers)`}).click();
 await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
 await expect(page.getByText('Story spoilers ahead.',{exact:false})).toBeVisible();
 await expect(page.locator('#story-tree article')).toHaveCount(0);
 const gate=page.getByRole('button',{name:'Reveal the tree'});await gate.focus();await page.keyboard.press('Enter');
 await expect(page.locator('#story-tree article')).toHaveCount(dungeon?14:27);
 await expect(page.locator('details')).toHaveCount(0);
 const expected=dungeon?[['foyer','inspect'],['foyer','skip-inspect'],['inspect','junction'],['skip-inspect','junction'],['junction','sluice'],['junction','stair'],['sluice','sluice-cleared'],['sluice','dry-steps'],['stair','dry-steps'],['stair','door-opened'],['sluice-cleared','lantern'],['dry-steps','lantern'],['door-opened','lantern'],['lantern','ending-carry'],['lantern','ending-leave']]:[['hear','retry-setting'],['hear','connected'],['retry-setting','retry-mic'],['retry-setting','connected'],['retry-mic','retry-one'],['retry-mic','connected'],['retry-one','retry-loop'],['retry-one','connected'],['retry-loop','connected'],['connected','microwave'],['microwave','wait-one'],['microwave','wait-two'],['microwave','wait-three'],['wait-one','microwave-cold'],['wait-two','microwave-right'],['wait-three','microwave-hot']];
 for(const [from,to] of expected){const wire=page.locator(`path[data-from=${from}][data-to=${to}]`);await expect(wire).toHaveAttribute('d',/^M .* C /);expect(await wire.evaluate(p=>p.getTotalLength())).toBeGreaterThan(30);}
 const split=dungeon?'lantern':'microwave';const destinations=dungeon?'#ending-carry,#ending-leave':'#wait-one,#wait-two,#wait-three';
 const y=await page.locator(destinations).evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().y));expect(new Set(y).size).toBe(1);
 const dest=page.locator(`#${split} a`);await dest.click();await expect(page).toHaveURL(new RegExp(`#read-${split}$`));
 await expect(page.locator(`#read-${split}`)).toContainText(dungeon?'Will you lift it':'How many minutes for these leftovers?');
 await page.locator(`#read-${split} .back-to-node`).click();await expect(page).toHaveURL(new RegExp(`#${split}$`));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(await page.evaluate(()=>window.micCalls)).toBe(0);
 await page.locator('#story-tree').screenshot({path:`/downloads/voicedriver-opening-${kind}-tree-${width}.png`});
 const other=dungeon?'Outside Line':'The Lantern Below';await page.getByRole('navigation',{name:'Story maps'}).getByRole('link',{name:other}).click();
 await expect(page.getByRole('heading',{name:other,exact:true})).toBeVisible();await expect(page.locator('#story-tree article')).toHaveCount(0);
 await page.getByRole('link',{name:'Back to player'}).click();await expect(page.locator('#storyChoice option')).toHaveCount(4);
});
