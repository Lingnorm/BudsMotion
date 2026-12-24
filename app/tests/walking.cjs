// SPDX-License-Identifier: GPL-3.0-only
const assert=require('assert/strict');
global.window=globalThis;
require('../ui/detector.js');require('../ui/clips.js');require('../ui/motion.js');
function frame(yaw,pitch,side){
 const a=yaw*Math.PI/360,b=pitch*Math.PI/360*(side?1:-1);
 return [Math.cos(a+b),Math.cos(a-b),Math.sin(a-b),Math.sin(a+b)].map(x=>Math.round(x*10000*Math.SQRT1_2));
}
for(const side of [0,1]){
 for(const target of [-180,-90,-25,25,90,180]){
  const trace=new Trace(7.5,12,15);let t=0;
  const put=(y,p=0)=>trace.add({q:frame(y,p,side),t:(t+=26),side});
  function hold(y,n=44){for(let i=0;i<n;i++)put(y)}
  function move(a,b,n=38){for(let i=1;i<=n;i++)put(a+(b-a)*(1-Math.cos(Math.PI*i/n))/2)}
  function act(y,p){
   for(let i=1;i<=24;i++){const f=Math.sin(Math.PI*i/24);put(target+y*f,p*f)}
   hold(target,30);
  }
  hold(0);trace.enableWalk();move(0,target);hold(target,90);
  assert(trace.data.some(r=>r.sim.phase===8));
  assert(Math.abs(trace.data.at(-1).yaw)<0.1);
  assert.deepEqual(trace.measure().events,[0,0,0,0,0,0]);
  act(0,13);act(0,-18);act(19,0);act(-19,0);
  assert.deepEqual(trace.measure().events,[0,1,1,0,1,1]);
  assert.equal(trace.measure().list.filter(p=>p.hit).length,4);
  trace.update(7.5,12,15);
  assert.deepEqual(trace.measure().events,[0,1,1,0,1,1]);
  move(target,0);hold(0,100);
  assert(Math.abs(trace.data.at(-1).yaw)<0.1);
  assert.deepEqual(trace.measure().events,[0,1,1,0,1,1]);
 }
}
console.log('PASS WALK7423 both sides and 12 heading changes. New visual zero, no delayed skips, motion and lift indicators, replay.');
for(const [m,events] of [['yaw',[0,2,2,0,0,0]],['small',[0,0,0,0,2,0]],['tilt',[0,0,0,0,0,0]]]){
 const s=new Trace(7.5,12,15,true);
 for(const r of samplesFor(m))s.add(r);
 assert.deepEqual(s.measure().events,events);
}
console.log('PASS WALK7423 preview for synthetic turns, nods and shoulder tilts.');
for(const side of [0,1]){
 for (const turn of [-90,90]){
  const trace=new Trace(20,26,20,true);let t=0;
  const put=(y,p=0)=>trace.add({q:frame(y,p,side),t:(t+=26),side});
  function hold(y,n=44){for(let i=0;i<n;i++)put(y)}
  function act(y,p){
   for(let i=1;i<=24;i++){const f=Math.sin(Math.PI*i/24);put(turn+y*f,p*f)}
   hold(turn,20);
  }
  hold(0);for(let i=1;i<=38;i++)put(turn*(1-Math.cos(Math.PI*i/38))/2);
  hold(turn,100);
  act(23,0);act(0,18);act(0,-18);
  assert.deepEqual(trace.measure().events,[0,0,0,0,0,0]);
  act(32,0);act(-32,0);act(0,23);act(0,-23);
  assert.deepEqual(trace.measure().events,[0,1,1,0,1,1]);
 }
}
console.log('PASS WALK7423 preview at 20/26/20. Alternating subthreshold dips do not shift centre or suppress turns.');
for (const side of [0,1]) for(const direction of [-1,1]) for(const a of [12,15,20,24]){
  const trace=new Trace(20,26,20,true);
  const target=direction*a;
  for(let i=0;i<160;i++){
    const y=target*(1-Math.cos(Math.PI*Math.min(1,Math.max(0,(i-40)/35))))/2;
    trace.add({t:26*i,side,q:frame(y,0,side)});
  }
  assert(Math.abs(trace.data.at(-1).yaw)<0.1);
  assert.deepEqual(trace.measure().events,[0,0,0,0,0,0]);
  trace.update(20,26,20);
  assert(Math.abs(trace.data.at(-1).yaw)<0.1);
}
console.log('PASS WALK7423 recentres 16 visual traces under the 26 degree turn threshold.');
