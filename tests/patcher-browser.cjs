// SPDX-License-Identifier: GPL-3.0-only
// Test the final single-file download with its network disabled.
'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const browsers = require('playwright');
const firmware = require('../patcher/engine.js');
const name = process.env.BROWSER || 'chromium';
const asset = process.env.PATCHER_HTML ||
  path.join(__dirname,'../build/patcher/BudsMotion-STEP7424.html');

async function main() {
  assert.ok(['chromium','webkit','firefox'].includes(name));
  const browser = await browsers[name].launch({
    executablePath:process.env.BROWSER_BIN || undefined, headless:true, timeout:20000
  });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'buds-offline-'));
  try {
    const page = await browser.newPage({acceptDownloads:true,viewport:{width:1190,height:870}});
    const errors = [], traffic = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
    page.on('request',r=>{ if (/^(https?|wss?):/i.test(r.url())) traffic.push(r.url()); });
    await page.context().setOffline(true);
    // No sibling files can substitute for missing styles, scripts or patches.
    const local = path.join(tmp,'离线 STEP7424.html');
    fs.copyFileSync(asset,local);
    await page.goto(pathToFileURL(local).href);
    await page.waitForFunction(()=>!document.getElementById('drop').disabled);
    if (process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW,fullPage:true});
    const choose = file => page.setInputFiles('#fileInput',file);
    const corrupt = () => choose({name:'AVF1.bin',mimeType:'application/octet-stream',buffer:Buffer.alloc(4)});
    const fits = () => page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth);
    assert(await page.isDisabled('#build'));
    assert(await page.isDisabled('#agree'));
    await corrupt();
    await page.waitForSelector('#message.error');
    assert.match(await page.innerText('#message'),/2,339,478/);
    assert(await page.isHidden('#save'));
    await page.click('#lang');
    assert.match(await page.innerText('h1'),/Firmware builder/);
    await page.setViewportSize({width:375,height:812});
    assert(await fits());
    const stock = process.argv[2];
    if (stock) {
      const bytes = fs.readFileSync(stock);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),firmware.STOCK);
      const wrong = Buffer.from(bytes);
      wrong[210000] ^= 1;
      await choose({name:'FOTA_R190XXU0AVF1.bin',mimeType:'application/octet-stream',buffer:wrong});
      await page.waitForSelector('#message.error');
      assert.match(await page.innerText('#message'),/does not match/);
      assert(await page.isDisabled('#build'));
      await choose(stock);
      await page.waitForSelector('#agree:enabled');
      assert(await page.isDisabled('#build'));
      assert.equal(await page.textContent('#hash'),firmware.STOCK);
      await page.check('#agree');
      await page.click('#build');
      await page.waitForSelector('#save:visible');
      assert(await fits());
      const remoteHash = await page.textContent('#hash');
      const le = await page.textContent('#le');
      assert.match(le,/^BM74[A-F0-9]{4}$/);
      const [download] = await Promise.all([page.waitForEvent('download'),page.click('#save')]);
      assert.equal(download.suggestedFilename(),'SM-R190-AVF1-STEP7424-'+le+'-experimental.bin');
      const generated = path.join(tmp,'download.bin');
      await download.saveAs(generated);
      const output = fs.readFileSync(generated);
      const inspected = await firmware.inspect(output);
      assert.equal(inspected.kind,'ready');
      assert.equal(inspected.name,le);
      assert.equal(inspected.sha256,remoteHash);
      assert.equal(createHash('sha256').update(output).digest('hex'),remoteHash);
      const [picker] = await Promise.all([page.waitForEvent('filechooser'),page.click('#again')]);
      await picker.setFiles(generated);
      await page.waitForFunction(()=>document.getElementById('workTitle').textContent==='Verification complete');
      assert(await page.isHidden('#save'));
      assert.equal(await page.textContent('#hash'),remoteHash);
      await page.click('#clear');
      assert.equal(await page.textContent('#hash'),'');
      assert(await page.isDisabled('#build'));
      assert(!await page.isChecked('#agree'));
      await page.setViewportSize({width:1024,height:768});
      output[603881] ^= 1;
      await choose({name:'changed.bin',mimeType:'application/octet-stream',buffer:output});
      await page.waitForSelector('#message.error');
      assert(await page.isHidden('#save'));
      assert(await page.isDisabled('#build'));
      assert.match(await page.innerText('#message'),/Verification failed/);
      assert(await fits());
      console.log('PASS '+name+' offline build, download, readback, reset, corrupt output and wrong input.');
    }
    assert.deepEqual(traffic,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' standalone page, two languages, narrow screen and no network requests.');
  } finally {
    await browser.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
