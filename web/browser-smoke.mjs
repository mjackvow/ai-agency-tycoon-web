import { chromium, devices, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const base=process.env.TEST_URL??'https://tycoon.test';
async function loadBuild(page) {
  if(!process.env.TEST_URL) {
    await page.route('https://tycoon.test/**',async route=>{
      const file=new URL(route.request().url()).pathname.replace(/^\//,'')||'index.html';
      try { await route.fulfill({path:path.join('dist',file)}); } catch { await route.fulfill({status:404,body:'Not found'}); }
    });
  }
  await page.goto(base,{waitUntil:'networkidle'});
}
const out=process.env.TEST_SCREENSHOT_DIR??'/tmp';
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];
page.on('pageerror',e=>errors.push(String(e)));
await loadBuild(page);
await expect(page.locator('#view canvas')).toBeVisible();
await expect(page.locator('#start')).toBeVisible();
await page.screenshot({path:out+'/agency-cover.png'});
await page.locator('#start').click();
await expect(page.locator('#objective')).toHaveText('Pick up salvaged server parts');
const move=async (code,time)=>{ await page.keyboard.down(code); await page.waitForTimeout(time); await page.keyboard.up(code); };
const drag=async dx=>{await page.mouse.move(650,480);await page.mouse.down();await page.mouse.move(650+dx,480,{steps:12});await page.mouse.up();};
await drag(-334);
await page.keyboard.down('w');
try { await expect(page.locator('#use')).toContainText('Salvage shelf',{timeout:12000}); } finally { await page.keyboard.up('w'); }
await expect(page.locator('#use')).toContainText('Salvage shelf',{timeout:4000});
await page.keyboard.press('e');
await expect(page.locator('#objective')).toHaveText('Build your DIY server');
await expect(page.locator('#progress')).toContainText('1/12');
await page.reload({waitUntil:'networkidle'});await page.locator('#start').click();
await expect(page.locator('#progress')).toContainText('1/12');
await page.screenshot({path:out+'/agency-interior.png'});
await page.locator('#defense').click();
await expect(page.locator('#strike')).toBeVisible();
await expect(page.locator('#strike canvas')).toBeVisible();
await page.screenshot({path:out+'/agency-strike.png'});
await page.locator('#strike').getByRole('button',{name:/exit/i}).click();
await expect(page.locator('#strike')).toBeHidden();
await expect(page.locator('#progress')).toContainText('1/12');
assert.deepEqual(errors,[]);
const phone=await browser.newPage({...devices['iPhone 13'],defaultBrowserType:'chromium'});
phone.on('pageerror',e=>errors.push(String(e)));
await loadBuild(phone);
await phone.locator('#start').tap();
await expect(phone.locator('#stick')).toBeVisible();
await expect(phone.locator('#objective')).toHaveText('Pick up salvaged server parts');
assert.equal(await phone.locator('body').evaluate(b=>b.scrollWidth<=innerWidth),true);
await phone.screenshot({path:out+'/agency-mobile.png'});
assert.deepEqual(errors,[]);
await browser.close();
console.log('Desktop walked and collected salvage, reloaded save, entered and exited 3D defense; mobile controls and no overflow.');
