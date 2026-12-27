// SPDX-License-Identifier: GPL-3.0-only
// No firmware is shipped. Pass a local stock AVF1 path for positive integration tests.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const crypto = require('node:crypto');
const fw = require('../patcher/engine.js');
const rows = require('../patcher/rows.js');
const root = path.join(__dirname,'..');
const patchPath = path.join(root,'patcher/STEP7424.bm.json');
const patch = fs.readFileSync(patchPath,'utf8');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const cli = (...args) => spawnSync(process.execPath,[path.join(root,'patcher/cli.cjs'),...args],{encoding:'utf8'});
const stock = process.argv[2];

async function main() {
  const blocks = await fw.readPatch(patch);
  assert.equal(blocks.length,23);
  assert.equal(blocks.reduce((n,b)=>n+b.data.length,0),5844);
  assert.deepEqual(await fw.readPatch(patch.replace(/\r?\n/g,'\r\n')), blocks);
  await assert.rejects(fw.readPatch(patch.replace('STEP7424','STEP0000')),{code:'PATCH'});
  for (const size of [0,fw.SIZE-1,fw.SIZE+1]) {
    await assert.rejects(fw.build(new Uint8Array(size),patch), {code:'SIZE'});
  }
  await assert.rejects(fw.build(new Uint8Array(fw.SIZE),patch), {code:'BASE'});
  const fake = Buffer.alloc(fw.SIZE);
  fake.write('STEP7424',602017);
  await assert.rejects(fw.inspect(fake), {code:'HEADER'});
  assert.throws(()=>rows.pack(fake));
  console.log('PASS patch fingerprint, section count, malformed inputs, invalid table and header.');
  if (!stock) return;
  const source = fs.readFileSync(stock);
  assert.equal(hash(source),fw.STOCK);
  assert.equal((await fw.inspect(source)).kind,'stock');
  const bad = Buffer.from(source);
  bad[12345] ^= 1;
  await assert.rejects(fw.build(bad,patch), {code:'BASE'});
  const first = await fw.build(source,patch);
  const second = await fw.build(new Uint8Array(source),patch);
  assert.equal(hash(source),fw.STOCK);
  assert.equal(first.bytes.length,fw.SIZE);
  assert.equal(hash(first.bytes),first.sha256);
  assert.equal((await fw.inspect(first.bytes)).sha256,first.sha256);
  assert.equal(rows.verify(source,first.bytes),823);
  assert.notEqual(first.sha256,second.sha256);
  assert.notDeepEqual(first.bytes.subarray(603881,603887),second.bytes.subarray(603881,603887));
  for (let i=0; i<fw.SIZE; i++) {
    if (first.bytes[i] !== second.bytes[i]) {
      assert.ok((i>=32 && i<36) || (i>=212307 && i<212309) ||
        (i>=212325 && i<212329) || (i>=603881 && i<603887) ||
        (i>=604705 && i<604709) || i>=fw.SIZE-4, 'Unexpected variation at '+i);
    }
    if ((i<212245 || i>=621015) && (i<32 || i>=36) && i<fw.SIZE-4) {
      assert.equal(first.bytes[i],source[i],'Unexpected non-target change at '+i);
    }
  }
  await assert.rejects(fw.build(first.bytes,patch), {code:'REPATCH'});
  for (const offset of [64, 300429, 602181, 603884, 604707, fw.SIZE-1]) {
    const broken = first.bytes.slice();
    broken[offset] ^= 1;
    await assert.rejects(fw.inspect(broken));
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'buds-motion-'));
  try {
    const out = path.join(dir,'test file.bin');
    const result = cli(stock,'--out',out,'--patch',patchPath);
    assert.equal(result.status,0,result.stderr);
    const snapshot = fs.readFileSync(out);
    assert.ok(result.stdout.includes(hash(snapshot)));
    assert.equal(cli('--verify',out).status,0);
    assert.notEqual(cli(stock,'--out',out).status,0);
    assert.deepEqual(fs.readFileSync(out),snapshot);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
  console.log('PASS AVF1, 823 rows, independent identities, bounded changes, corruption, CLI and overwrite refusal.');
}
main().catch(e=>{ console.error(e); process.exitCode=1; });
