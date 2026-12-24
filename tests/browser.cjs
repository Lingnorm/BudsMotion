// SPDX-License-Identifier: GPL-3.0-only
// Optional UI test. Set BROWSER_BIN to use a local Chromium installation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async function run(){
  const url=pathToFileURL(path.join(__dirname,'../app/ui/index.html')).href;
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN});
  try{
    const page=await browser.newPage({viewport:{width:1224,height:820},deviceScaleFactor:1});
    page.setDefaultTimeout(5000);
    const errors=[],traffic=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route(/^https?:/,route=>{ traffic.push(route.request().url()); return route.abort(); });
    await page.goto(url);
    await page.waitForFunction(()=>typeof window.appSummary==='function');
    const state=()=>page.evaluate(()=>appSummary());
    assert.deepEqual((await state()).events,[0,1,1,0,2,1]);
    assert.equal((await state()).source,'demo');
    for(const id of ['connect','sync','liveTab','inspectLift'])assert(await page.isDisabled('#'+id));
    await page.evaluate(()=>document.fonts.ready);
    if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW});
    for(const [width,height] of [[1224,820],[875,612]]){
      await page.setViewportSize({width,height});
      await page.selectOption('#clips','walk');
      assert.deepEqual((await state()).events,[0,2,2,0,2,1]);
      await page.click('#recenter');
      const initial=(await state()).position;
      await page.click('#play');
      await page.waitForFunction(t=>appSummary().position!==t,initial);
      await page.click('#play');
      await page.locator('#upRange').fill('20');
      await page.locator('#turnRange').fill('26');
      await page.locator('#nodRange').fill('20');
      assert.deepEqual((await state()).levels,{nod:20,turn:26,up:20});
      assert.deepEqual((await state()).events,[0,2,2,0,2,1]);
      await page.click('#reset');
      assert.deepEqual((await state()).levels,{nod:10.5,turn:23,up:15});
      await page.click('#help');
      assert.ok((await page.innerText('#guide')).includes('STEP7424'));
      await page.click('#guide .close');
      await page.selectOption('#clips','demo');
      // With no reset after the first turn, the rolling zero can shift.
      await page.locator('#turnRange').fill('36');
      assert.deepEqual((await state()).events,[0,0,1,0,2,1]);
      await page.locator('#turnRange').fill('38');
      assert.deepEqual((await state()).events,[0,0,0,0,2,1]);
      await page.click('#reset');
      assert.deepEqual((await state()).events,[0,1,1,0,2,1]);
      assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(traffic,[]);
    console.log('PASS offline browser, two window sizes, pose replay, angle updates, help, no network requests');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
