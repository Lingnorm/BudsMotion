#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Reproducibly package the offline generator. Explicit public inputs only.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const engine = require('../patcher/engine.js');
const read = p => fs.readFileSync(path.join(__dirname,'../patcher',p),'utf8').replace(/\r\n/g,'\n');
const hash = (data,kind='base64') => crypto.createHash('sha256').update(data).digest(kind);
const name = 'STEP7424.bm.json';
const dir = path.join(__dirname,'../build/patcher');
async function run() {
  const patch = read(name);
  await engine.readPatch(patch);
  const js = ['"use strict";', 'const PATCH_TEXT = '+JSON.stringify(patch)+';',
    read('rows.js'), read('engine.js'), read('web/ui.js')].join('\n');
  const css = read('web/style.css');
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('Unexpected embedded closing tag');
  const html = read('web/index.template.html')
    .replace('__ILLUSTRATION__',() => read('web/buds.svg'))
    .replace('__STYLE_HASH__',hash(css)).replace('__SCRIPT_HASH__',hash(js))
    .replace('__STYLE__',() => css).replace('__SCRIPT__',() => js);
  const outputs = [['BudsMotion-STEP7424.html',html],[name,patch]];
  const sums = outputs.map(([filename,data]) => hash(data,'hex')+'  '+filename+'\n').join('');
  fs.mkdirSync(dir,{recursive:true});
  for (const [filename,data] of [...outputs,['SHA256SUMS.txt',sums]]) {
    fs.writeFileSync(path.join(dir,filename),data);
  }
  process.stdout.write(sums);
}
run().catch(e => { console.error(e); process.exitCode=1; });
