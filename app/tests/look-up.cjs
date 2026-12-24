// SPDX-License-Identifier: GPL-3.0-only
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
require('../ui/clips.js');
require('../ui/detector.js');
require('../ui/motion.js');

// Pitch is positive down. Compose world yaw, a horizontal ear axis and body pitch.
function sample(t,side,pitch=0,yaw=0){
  const a=pitch*(side?1:-1)*Math.PI/360,b=yaw*Math.PI/360;
  const q=[Math.cos(a+b),Math.cos(a-b),Math.sin(b-a),Math.sin(a+b)]
    .map(v=>Math.round(v*7071));
  return {t,q,side};
}
function ready(side,up=15){
  const trace=new Trace(10.5,23,up);
  for(let t=0;t<=300;t+=50)trace.add(sample(t,side));
  return trace;
}
const {up:angles}=require('../../firmware/core/presets.json');
assert.deepEqual(angles,Array.from({length:11},(_,i)=>i+10));
for(const side of [0,1]) for(const deg of angles){
  for(const [extra,back,expected] of [[.2,4.8,5],[-.2,0,0],[.2,5.2,0]]){
    const seq=ready(side,deg);
    seq.add(sample(350,side,-deg-extra));
    seq.add(sample(400,side,-deg-extra));
    assert.equal(seq.add(sample(500,side,-back)).sim.event,expected);
  }
}
console.log('PASS 11 lift thresholds, both sides, 5 degree return and near misses');
for(const side of [0,1]){
  const trace=ready(side);
  let t=350;
  for(const p of [-8,-16,-20,-18,-12,-6,0,0,0]){
    const r=trace.add(sample(t,side,p));
    assert.equal(r.sim.event,t===650?5:0);
    assert.equal(r.sim.phase,t>=400&&t<650?5:3);
    assert.equal(trace.det.phase,3);
    t+=50;
  }
  const stats=trace.measure();
  assert.deepEqual(stats.events,[0,0,0,0,0,1]);
  assert.ok(Math.abs(stats.uMax-20)<.05);
  assert.equal(stats.list.length,1);
  assert.equal(stats.list[0].type,5);
  assert.equal(stats.list[0].hit,true);
  assert.ok(proposal(stats).up>15&&proposal(stats).up<20);
  trace.update(10.5,23,22);
  assert.equal(trace.measure().events[5],0);
  assert.equal(trace.measure().list[0].hit,false);
  trace.update(10.5,23);
  assert.deepEqual(trace.measure(),stats);
  for(const p of [0,0,0,-9,-18,-19,-12,-6,0]){
    trace.add(sample(t,side,p));
    t+=50;
  }
  assert.equal(trace.measure().events[5],2);
  assert.equal(trace.measure().list.length,2);

  for(const yaw of [4,6.5]){
    const test=ready(side);
    test.add(sample(350,side,-19,6));
    test.add(sample(400,side,-19,6));
    test.add(sample(450,side,0,yaw));
    assert.equal(test.measure().events[5],yaw===4?1:0);
  }
  const unfinished=ready(side);
  unfinished.add(sample(350,side,-20));
  unfinished.update(10.5,23,18);
  assert.equal(unfinished.add(sample(450,side)).sim.event,5);
  const reset=new Trace(10.5,23);
  reset.add(sample(0,side,-20));
  reset.add(sample(100,side));
  assert.equal(reset.measure().events[5],0);

  for(const ms of [79,80,750,751,1800]){
    const test=ready(side);
    for(let dt=0;dt<ms;dt+=50)test.add(sample(350+dt,side,-19));
    test.add(sample(350+ms,side));
    assert.equal(test.measure().events[5],ms>=80&&ms<=750?1:0,'duration '+ms);
    if(ms>750)assert.equal(test.measure().list.at(-1).long,true);
  }
  for(const [name,disruption] of [
    ['side switch',sample(400,1-side,-19)],
    ['missing data',sample(600,side,-19)],
    ['clock reset',sample(320,side,-19)],
    ['bad sample',{side,t:400,q:[0,0,0,0]}],
    ['yaw',sample(400,side,-19,9)],
    ['turn',sample(400,side,-19,-31)],
    ['nod',sample(400,side,18)]
  ]){
    const test=ready(side);
    test.add(sample(350,side,-19));
    test.add(disruption);
    test.add(sample(disruption.t+100,disruption.side));
    assert.equal(test.measure().events[5],0,name);
    test.update(10.5,23,6);
    assert.equal(test.measure().events[5],0,name+' replay');
  }
}
console.log('PASS lookup preview, both ears, replay, time limits, cancellations');

// A long look down can move the tracker reference. Returning to the
// calibrated neutral should never count as looking up, even at 6 degrees.
for(const name of ['mix','small','yaw','hold','tilt']){
  const trace=new Trace(10.5,23,6),original=new NodsDetector();
  for(const row of samplesFor(name)){
    const rec=trace.add(row);
    if(rec.gap)original.reset();
    assert.deepEqual(rec.sim,original.step(row.t,row.q,row.side,10.5,23),name);
  }
  assert.equal(trace.measure().events[5],0,name);
  trace.update(10.5,23,15);
  assert.equal(trace.measure().events[5],0,name+' replay');
}
console.log('PASS synthetic nods, held look-down, turns and tilts match NODS7411');
