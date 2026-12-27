// SPDX-License-Identifier: GPL-3.0-only
// Repack the owner's AVF1 tables at run time. This file contains only the
// layout and codec. The 823 original pairs come exclusively from the input.
'use strict';
const BudsRows = (() => {
  const BASE = 602181;
  const DELAY = 0xffffff00;
  const DICT = 7444, INDEX = 7684;
  const TABLES = [
    [0,17],[136,9],[208,1],[216,6],[264,8],[328,12],[424,1],[432,13],
    [536,1],[544,13],[648,16],[776,11],[864,13],[968,25],[1168,6],
    [1184,6],[1232,9],[1304,65],[1824,32],[2208,16],[2464,5],[2504,19],
    [2656,18],[2800,15],[2920,57],[3376,21],[3544,83],[4208,48],[4592,12],
    [4688,1],[4824,7],[5804,36],[6092,3],[6116,5],[6156,6],[6204,86],
    [6892,32],[7148,20],[7444,21],[7612,9],[7684,3],[7708,4],[7740,5],
    [7780,22],[7956,5]
  ];
  // Order affects which already stored literal rows can be reused.
  const ORDER = [38,15,39,2,29,17,4,7,11,44,14,32,16,30,26,10,22,28,27,1,18,
    20,23,9,24,36,37,21,19,33,0,6,35,5,40,34,31,41,25,8,12,42,43,3,13];
  const check = (ok) => { if (!ok) throw new Error('AVF1 table layout or readback mismatch'); };
  const same = (a,b) => a.key === b.key && a.value === b.value;
  const width = n => Math.max(1, Math.ceil((32 - Math.clz32(n)) / 8));
  const word = n => [n & 255, (n >>> 8) & 255];
  const dword = n => [...word(n), ...word(n >>> 16)];
  const view = data => new DataView(data.buffer, data.byteOffset + BASE, 7996);

  function read(source) {
    const data = view(source);
    return TABLES.map(([at, count]) => Array.from({length:count}, (_,i) => ({
      key:data.getUint32(at + 8*i, true),
      value:data.getUint32(at + 8*i + 4, true)
    })));
  }

  // Stable sorts preserve first occurrence when scores tie.
  function encode(tables) {
    const prefixes = new Set(), counts = new Map(), deltas = new Map();
    const add = (map,x) => map.set(x, (map.get(x) || 0) + 1);
    for (const group of tables) {
      let prev;
      for (const {key,value} of group) {
        check(key && !(key & 3));
        prefixes.add(key >>> 16);
        add(counts,value);
        const delta = key - prev;
        if (key !== DELAY && delta >= -32768 && delta < 32768) add(deltas,delta);
        prev = key;
      }
    }
    const high = [...prefixes].sort((a,b) => a-b);
    const score = n => width(n) * counts.get(n);
    const values = [...counts.keys()].sort((a,b) => score(b)-score(a))
      .filter((v,i) => i < 11 || (width(v)-1)*counts.get(v) > 4);
    const steps = [...deltas.keys()].sort((a,b) => deltas.get(b)-deltas.get(a)).slice(0,11);
    check(high.length === 16 && values.length === 46 && steps.length === 11);
    const dictionary = [...high.flatMap(word), ...values.flatMap(dword), ...steps.flatMap(word)];
    for (const group of tables) {
      let prev;
      for (const row of group) {
        const {key,value} = row;
        let mode, tag = values.indexOf(value);
        const tail = [];
        const delta = steps.indexOf(key - prev);
        if (key === DELAY) mode = 4;
        else if (delta >= 0) mode = 5 + delta;
        else {
          const pos = high.indexOf(key >>> 16)*16384 + ((key & 65535) >>> 2);
          mode = pos >>> 16;
          tail.push(...word(pos));
        }
        if (tag < 0) {
          tag = 11 + width(value);
          for (let j = width(value)-1; j >= 0; j--) tail.push((value >>> (j*8)) & 255);
        } else if (tag >= 11) {
          tail.push(tag);
          tag = 11;
        }
        const code = (mode << 4) | tag;
        check((code >>> 2) !== 17);
        row.bytes = [code, ...tail];
        prev = key;
      }
    }
    return dictionary;
  }

  // A reference may point only to a consecutive run of actual literals.
  // Keep the original order in the presence of equal-cost alternatives.
  function plan(tables) {
    const plans = new Map(), aliases = new Map(), literals = new Map();
    const id = row => row.key + '/' + row.value;
    for (const a of ORDER) {
      const group = tables[a], n = group.length;
      const match = [...plans.keys()].find(b =>
        tables[b].length >= n && group.every((row,i) => same(row,tables[b][i])));
      if (match !== undefined) { aliases.set(a,match); continue; }
      const cost = Array(n+1).fill(0), choices = Array(n);
      for (let i=n-1; i>=0; i--) {
        const row = group[i];
        cost[i] = cost[i+1] + row.bytes.length;
        choices[i] = {end:i+1};
        for (const [b,j] of literals.get(id(row)) || []) {
          const earlier = tables[b];
          if ((earlier[j].bytes[0] >>> 4) > 4 &&
              (i === 0 || j === 0 || group[i-1].key !== earlier[j-1].key)) continue;
          const limit = Math.min(33, n-i, earlier.length-j);
          for (let k=1; k<=limit; k++) {
            if (!plans.get(b).starts.has(j+k-1) || !same(earlier[j+k-1],group[i+k-1])) break;
            if (k >= 2 && cost[i+k] + 3 < cost[i]) {
              cost[i] = cost[i+k] + 3;
              choices[i] = {end:i+k, ref:b, index:j};
            }
          }
        }
      }
      const starts = new Map(), entries = [];
      let pos = 0;
      for (let i=0; i<n;) {
        const {end,ref,index} = choices[i];
        if (ref === undefined) {
          const key = id(group[i]);
          if (!literals.has(key)) literals.set(key,[]);
          literals.get(key).push([a,i]);
          starts.set(i,pos);
          entries.push(group[i].bytes);
          pos += group[i].bytes.length;
        } else {
          entries.push({ref, length:end-i, offset:plans.get(ref).starts.get(index)});
          pos += 3;
        }
        i = end;
      }
      check(pos === cost[0]);
      plans.set(a,{entries,starts,size:pos});
    }
    return {plans,aliases};
  }

  function pack(source) {
    const groups = read(source);
    const dictionary = encode(groups);
    const {plans,aliases} = plan(groups);
    const slots = [[0,2080],[2208,2336],[4824,4880],[5804,7308],[7444,7996]];
    function reserve(n,align=1) {
      let best, head;
      for (const slot of slots) {
        const at = Math.ceil(slot[0]/align)*align;
        if (at+n <= slot[1] && (!best || slot[1]-at < best[1]-head)) {
          best = slot;
          head = at;
        }
      }
      check(best);
      best[0] = head+n;
      return head;
    }
    check(reserve(dictionary.length,4) === DICT);
    check(reserve(4*(groups.length+1),4) === INDEX);
    const chunks = [{offset:BASE+DICT, data:Uint8Array.from(dictionary)}];
    const dest = [];
    for (const [i,item] of [...plans].sort((a,b) => b[1].size-a[1].size)) {
      dest[i] = reserve(item.size);
    }
    for (const [i,ref] of aliases) dest[i] = dest[ref];
    for (const [i,item] of plans) {
      const out = [];
      for (const e of item.entries) {
        if (Array.isArray(e)) out.push(...e);
        else {
          const at = dest[e.ref] + e.offset;
          check(at < 8192 && e.length >= 2 && e.length <= 33);
          const val = (e.length-2)*8192 + at;
          out.push(0x44 + (val >>> 16), ...word(val));
        }
      }
      check(out.length === item.size);
      chunks.push({offset:BASE+dest[i], data:Uint8Array.from(out)});
    }
    const entries = TABLES.flatMap(([at,n],i) => dword((dest[i]<<18) | (n<<11) | (at>>>2)));
    chunks.push({offset:BASE+INDEX, data:Uint8Array.from([...entries,0,0,0,0])});
    check(((slots[0][0]+3) & ~3) === 116);
    return chunks;
  }

  // Independent readback from the completed image, including every row
  // reachable by an alias or a shared literal run.
  function verify(source, result) {
    const data = view(result), groups = read(source);
    const u8 = pos => data.getUint8(pos);
    const u16 = pos => data.getUint16(pos,true);
    const u32 = pos => data.getUint32(pos,true);
    let count = 0;
    groups.forEach((group,i) => {
      const entry = u32(INDEX+i*4);
      check((entry & 2047)*4 === TABLES[i][0] && (entry >>> 11 & 127) === group.length);
      let p = entry >>> 18, prev, remaining = 0, resume;
      for (const row of group) {
        let code = u8(p++);
        if ((code >>> 2) === 17) {
          check(!remaining);
          const run = ((code & 3) << 16) | u16(p);
          resume = p+2;
          remaining = (run >>> 13)+2;
          p = run & 8191;
          code = u8(p++);
          check((code >>> 2) !== 17);
        }
        const mode = code >>> 4, tag = code & 15;
        let key, value = 0;
        if (mode < 4) {
          const v = u16(p);
          p += 2;
          key = 65536*u16(DICT+2*(4*mode+(v>>>14))) + 4*(v & 16383);
        } else if (mode === 4) key = DELAY;
        else key = prev + data.getInt16(DICT+206+mode*2,true);
        if (tag <= 11) {
          const index = tag === 11 ? u8(p++) : tag;
          check(index < 46);
          value = u32(DICT+32+4*index);
        } else {
          for (let b=0; b<tag-11; b++) value = 256*value + u8(p++);
        }
        check(key === row.key && value === row.value);
        prev = key;
        count++;
        if (remaining && --remaining === 0) p = resume;
      }
      check(remaining === 0);
    });
    check(count === 823 && u32(INDEX+groups.length*4) === 0);
    return count;
  }
  return Object.freeze({pack,verify});
})();
if (typeof module !== 'undefined') module.exports = BudsRows;
