// SPDX-License-Identifier: GPL-3.0-only
// One supported input, one independently pinned template, one fresh LE ID per output.
'use strict';
const BudsFirmware = (() => {
  const node = typeof module !== 'undefined' && module.exports;
  const rows = node ? require('./rows.js') : BudsRows;
  const web = node ? require('node:crypto').webcrypto : globalThis.crypto;
  const SIZE = 2339478, SEGMENT = 212245, LENGTH = 408770;
  const ID = 603881, NAME = 604701, VERSION = 602017;
  const STOCK = '687011b78a2667d2e7d386c5968b09273a2876a91edf71893ce138f2137d8157';
  const PATCH = 'b74a59254cc07aa1c6ee2eb4d89c22c414654e69bb6d7ae33095055ee33407ff';
  // Hash of a model with inert placeholders, including its checksums. All
  // outputs must normalize back to this exact byte stream before download.
  const TEMPLATE = 'b643fcc43a3f50c9d66e189d401e5a211ac9c6e2c354309758d081ad085fc818';
  const SEGMENTS = [[1,212121],[6,408770],[7,92676],[10,156148],[11,59336],
                    [12,167224],[20,1243075]];
  const REGION = [[16,84,0x3a1250,146420],[48,146504,0x23c000,262266]];
  const text = s => new TextEncoder().encode(s);
  const matches = (file,at,s) => text(s).every((v,i) => file[at+i] === v);
  const hex = bytes => Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
  function check(ok,code) {
    if (!ok) throw Object.assign(new Error(code),{code});
  }
  function requireCrypto() {
    check(web && web.subtle && web.getRandomValues,'CRYPTO');
  }
  async function sha(data) {
    requireCrypto();
    return hex(new Uint8Array(await web.subtle.digest('SHA-256',data)));
  }
  const crcTable = Uint32Array.from({length:256},(_,i) => {
    for (let b=0; b<8; b++) i = (i>>>1) ^ ((i&1) ? 0xedb88320 : 0);
    return i;
  });
  function crc(data,from,to) {
    let value = 0xffffffff;
    for (let i=from; i<to; i++) value = crcTable[(value^data[i])&255] ^ (value>>>8);
    return (value ^ 0xffffffff) >>> 0;
  }
  function sumField(bytes,offset,count) {
    let n = 0;
    for (let i=offset; i<offset+count; i++) n += bytes[i];
    return (-n) & 65535;
  }
  const view = file => new DataView(file.buffer,file.byteOffset,file.byteLength);

  function validate(file) {
    check(file.length === SIZE,'SIZE');
    const v = view(file);
    const u32 = pos => v.getUint32(pos,true);
    check(u32(0) === 0xcafecafe && u32(4) === SIZE && u32(8) === 7,'HEADER');
    let p = 124;
    for (let i=0; i<SEGMENTS.length; i++) {
      const [id,n] = SEGMENTS[i], h = 12+16*i;
      check(u32(h) === id && u32(h+8) === p && u32(h+12) === n,'HEADER');
      check(crc(file,p,p+n) === u32(h+4),'CRC');
      p += n;
    }
    check(p === SIZE-4 && crc(file,0,p) === u32(p),'CRC');
    for (const [d,from,address,length] of REGION) {
      const at = SEGMENT+d;
      check(u32(at) === from && u32(at+4) === address && u32(at+8) === length,'HEADER');
      check(v.getUint16(at+14,true) === sumField(file,SEGMENT+from,length),'SUM');
    }
    check(u32(SEGMENT+80) === sumField(file,SEGMENT,80),'SUM');
  }
  function checksums(file) {
    const v = view(file);
    for (const [d,from,,length] of REGION) {
      v.setUint16(SEGMENT+d+14,sumField(file,SEGMENT+from,length),true);
    }
    v.setUint32(SEGMENT+80,sumField(file,SEGMENT,80),true);
    v.setUint32(32,crc(file,SEGMENT,SEGMENT+LENGTH),true);
    v.setUint32(SIZE-4,crc(file,0,SIZE-4),true);
  }

  async function readPatch(source) {
    // Normalize line endings for checkouts made with Windows autocrlf.
    const data = source.replace(/\r\n/g,'\n');
    check(await sha(text(data)) === PATCH,'PATCH');
    const p = JSON.parse(data);
    check(p.format === 'BudsMotion/1' && p.model === 'SM-R190' && p.base === 'R190XXU0AVF1' &&
      p.baseSha256 === STOCK && p.version === 'STEP7424' && p.layout === 'avf1-rows-v1' &&
      p.writes.length === 23,'PATCH');
    return p.writes.map(({offset,data}) => ({
      offset, data: Uint8Array.from(atob(data), c => c.charCodeAt(0))
    }));
  }

  function apply(source,code) {
    const result = new Uint8Array(source);
    const edits = [...code,...rows.pack(source)].sort((a,b) => a.offset-b.offset);
    let cursor = SEGMENT+84;
    for (const {offset,data} of edits) {
      check(Number.isSafeInteger(offset) && offset >= cursor && data.length > 0 &&
            offset+data.length <= SEGMENT+LENGTH,'BOUNDS');
      result.set(data,offset);
      cursor = offset+data.length;
    }
    check(matches(result,VERSION,'STEP7424\0') && matches(result,ID,'BMLEID') &&
          matches(result,NAME,'BM74XXXX'),'LAYOUT');
    checksums(result);
    return result;
  }

  // The controller and the app-side table present addresses in opposite
  // orders. Reserve the static-address bits at both ends. Four middle bytes
  // plus two six-bit fields vary per file. Never read a device MAC address.
  const validId = v => (v[0]&192) === 192 && (v[5]&192) === 192 &&
      v.subarray(1,5).some(x => x !== 0) && v.subarray(1,5).some(x => x !== 255);
  function freshId() {
    for (let i=0; i<8; i++) {
      const bytes = web.getRandomValues(new Uint8Array(6));
      bytes[0] |= 192;
      bytes[5] |= 192;
      if (validId(bytes)) return bytes;
    }
    check(false,'RANDOM');
  }
  const localName = v => 'BM74' + hex(v.subarray(2,4)).toUpperCase();

  async function inspectBytes(file) {
    check(file.length === SIZE,'SIZE');
    const digest = await sha(file);
    if (digest === STOCK) {
      validate(file);
      return {kind:'stock',sha256:digest};
    }
    check(matches(file,VERSION,'STEP7424\0'),'BASE');
    validate(file);
    const id = file.subarray(ID,ID+6);
    const name = localName(id);
    check(validId(id) && matches(file,NAME,name),'IDENTITY');
    const normalized = new Uint8Array(file);
    normalized.set(text('BMLEID'),ID);
    normalized.set(text('BM74XXXX'),NAME);
    checksums(normalized);
    check(await sha(normalized) === TEMPLATE,'TEMPLATE');
    return {kind:'ready',sha256:digest,name,filename:'SM-R190-AVF1-STEP7424-'+name+'-experimental.bin'};
  }

  async function inspect(input) {
    return inspectBytes(new Uint8Array(input));
  }

  async function build(input,patchText) {
    const source = new Uint8Array(input);
    check((await inspectBytes(source)).kind === 'stock','REPATCH');
    const blocks = await readPatch(patchText);
    const bytes = apply(source,blocks);
    check(await sha(bytes) === TEMPLATE,'TEMPLATE');
    const id = freshId();
    bytes.set(id,ID);
    bytes.set(text(localName(id)),NAME);
    checksums(bytes);
    const metadata = await inspectBytes(bytes);
    check(metadata.kind === 'ready' && metadata.name === localName(id),'IDENTITY');
    check(rows.verify(source,bytes) === 823,'TABLE');
    return {...metadata,bytes};
  }
  return Object.freeze({SIZE,STOCK,PATCH,inspect,build,readPatch});
})();
if (typeof module !== 'undefined') module.exports = BudsFirmware;
