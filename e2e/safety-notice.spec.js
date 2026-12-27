import {test,expect} from '@playwright/test';
test('the approved Safety Notice is a separate page linked from the game, not a gate',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const origin=process.env.VOICEDRIVER_LIVE_URL||'/';await page.goto(origin);
 await expect(page.locator('#start')).toHaveText('Prepare receiver');await expect(page.locator('dialog[open]')).toHaveCount(0);
 const link=page.getByRole('link',{name:'Safety Notice',exact:true});await expect(link).toBeVisible();
 await link.scrollIntoViewIfNeeded();await page.locator('footer').screenshot({path:'/downloads/VoiceDriver-safety-footer-390.png'});
 await link.click();await expect(page).toHaveURL(/\/safety-notice\.html$/);
 await expect(page.getByRole('heading',{level:1})).toHaveText('VoiceDriver Safety Notice');
 await expect(page.locator('main > p').nth(1)).toHaveText("If you're driving, set up VoiceDriver and start playback only when safely stopped. While moving, let a passenger handle the screen. If voice play stalls, leave it paused until you can safely use the controls.");
 await expect(page.locator('main > p').nth(2)).toHaveText("Voice mode may ask for microphone access. Buttons mode doesn't use the mic. This is a prototype: locked-screen, background, Bluetooth and in-car playback haven't been verified.");
 await expect(page.locator('input,button,dialog')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'/downloads/VoiceDriver-approved-safety-notice-390.png',fullPage:true});
 await page.getByRole('link',{name:'Back to VoiceDriver'}).click();await expect(page.locator('#start')).toHaveText('Prepare receiver');
});
