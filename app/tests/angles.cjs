// SPDX-License-Identifier: GPL-3.0-only
const a=require('node:assert/strict');
global.window=globalThis;
require('../ui/clips.js');require('../ui/detector.js');require('../ui/motion.js');
const expected={mix:[0,2,2,0,2],small:[0,0,0,0,2],yaw:[0,2,2,0,0],hold:[0,0,0,0,3],tilt:[0,0,0,0,0]};
for(const [name,events] of Object.entries(expected)){
  const trace=new Trace(10.5,23);
  samplesFor(name).forEach(r=>trace.add(r));
  const stats=trace.measure();
  a.deepEqual(stats.events,[...events,0]);
  if(name==='mix'){
    a.equal(stats.list.length,6);a.equal(stats.list.filter(item=>item.hit).length,6);
    const proposed=proposal(stats);
    a.deepEqual(proposed,{nod:11.5,up:null,turn:26});
    trace.update(38,60);a.deepEqual(trace.measure().events,[0,0,0,0,0,0]);
    trace.update(10.5,23);a.deepEqual(trace.measure(),stats)
  }
  if(name==='hold') a.ok(stats.list.at(-1).long&&!stats.list.at(-1).hit);
  if(name==='tilt') a.ok(!Number.isFinite(proposal(stats).turn));
  console.log('PASS',name,events[4],'nod,',events[1],'left,',events[2],'right');
}
const s=new Trace(10.5,23);
for(let t=0;t<72000;t+=25)s.add({q:[7071,7071,0,0],side:1,t});
a.ok(s.data.length<=2450 && s.data.at(-1).t-s.data[0].t<=60200);
for(const [side,t] of [[0,72000],[0,72500]]){let rec=s.add({q:[0,7071,-7071,0],side,t});a.ok(rec.gap&&rec.pitch===0&&rec.yaw===0&&rec.sim.event===0)}
console.log('PASS 60s buffer, ear swap and gap reset');

for(const [clip,expected] of [['demo',[1,2,4,4,5]],['walk',[1,2,4,4,5,1,2]]]){
  for(const thresholds of [[10.5,23,15],[20,26,20]]){
    const trace=new Trace(...thresholds,'STEP7424');
    samplesFor(clip).forEach(row=>trace.add(row));
    a.deepEqual(trace.data.filter(r=>r.sim.event).map(r=>r.sim.event),expected);
    a.deepEqual(trace.measure().list.filter(p=>p.hit).map(p=>p.type),expected);
    trace.update(...thresholds);
    a.deepEqual(trace.measure().list.filter(p=>p.hit).map(p=>p.type),expected);
  }
}
console.log('PASS synthetic step examples, all actions and peak labels at two settings');
