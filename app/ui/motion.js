// SPDX-License-Identifier: GPL-3.0-only
'use strict';
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const fixed=v=>Math.abs(v).toFixed(1)+'°';
const gz=([w,x,y,z])=>Math.asin(clamp(1-2*(x*x+y*y)/(w*w+x*x+y*y+z*z),-1,1))*180/Math.PI;
function relative(q,c,side){
  const [w,x,y,z]=q,[a,b,k,d]=c,den=w*a+x*b+y*k+z*d,m=z*a-w*d,n=y*b-x*k;
  const angle=v=>Math.atan2(den<0?-v:v,Math.abs(den))*360/Math.PI;
  return {yaw:angle(m+n),pitch:angle(m-n)*(side?1:-1),roll:(gz(c)-gz(q))*(side?1:-1)};
}
const streams={mix:[0,1],small:[0],yaw:[1],hold:[2,3],tilt:[4],demo:[5],walk:[6]};
function samplesFor(which){
  const rows=[];
  for(const id of streams[which]){
    const [side,clip]=clips[id],offset=rows.length?rows.at(-1).t+250:0;
    for(const [t,...q] of clip)rows.push({t:t+offset,q,side});
  }
  return rows;
}
// Keep the manual zero for the graphic. Follow small gyro drift only near neutral.
// The firmware preview runs its own reference and timing independently.
class Trace{
 constructor(nod,turn,up=15,walk=false){
   this.data=[];this.walk=walk;this.det=new NodsDetector(walk);this.serial=0;
   this.levels(nod,turn,up);
 }
 levels(nod,turn,up){
   this.nod=nod;this.turn=turn;this.up=Number.isFinite(up)?clamp(up,6,38):15;
   this.homeSince=this.upStart=null;
 }
 enableWalk(value=true){
   if(this.walk===value)return;
   this.walk=value;this.det=new NodsDetector(value);
   this.update(this.nod,this.turn,this.up);
 }
 simulate(r){
   if(r.gap){
     this.det.reset();this.homeSince=this.upStart=null;
   }
   const {t,q,side,pitch,yaw,roll}=r;
   const old=this.det.phase, previousRef=this.det.ref;
   const sim=this.det.step(t,q,side,this.nod,this.turn,this.up);
   r.sim=sim;r.upMotion=false;
   if(this.walk){
     // Follow the settled reference even on a course change smaller
     // than the selected turn. Keep the last zero during a gesture.
     if(r.gap || !this.viewRef || ((old===8 || (this.walk==='STEP7424' && old===0)) && sim.phase===3)) this.viewRef=q;
     else if(old===3 && sim.phase===3 && previousRef!==this.det.ref) this.viewRef=this.det.ref;
     Object.assign(r,relative(q,this.viewRef,side));
     r.upMotion=sim.phase===5 || (sim.phase===3 && sim.pitch < -5 && Math.abs(sim.yaw)<=8);
     return;
   }
   // Preview only. Use the calibrated pose, since the detector's reference
   // can drift down while reading a phone and make returning look like a lift.
   // The firmware may also shift its reference while looking up, and
   // enter its nod phase on the way back. Never change that detector.
   if(!sim.valid||sim.event||sim.phase===1||sim.phase===2||
      !Number.isFinite(pitch+yaw+roll)||pitch>5||Math.abs(yaw)>(pitch<-5?(this.up>=10?8:clamp(this.up*8/15,5,8)):5)||
      Math.abs(roll)>(this.up>=10?11.9:clamp(this.up*11.9/15,8,11.9))){
     this.homeSince=this.upStart=null;
     return;
   }
   if(pitch>=-5){
     if(this.upStart!==null){
       const ms=t-this.upStart;
       if(ms>=80&&ms<=750)r.sim={...sim,event:5};
       this.upStart=this.homeSince=null;
     }
     // Crossing neutral while lifting the head after a long look down
     // isn't a new resting pose. Require a pause close to center.
     if(Math.abs(pitch)<=3.5)this.homeSince??=t;
     else if(this.homeSince!==null&&t-this.homeSince<240)this.homeSince=null;
     return;
   }
   // Start each lift from a stable neutral pose. After a timeout, a turn
   // or a stream reset, wait for a fresh neutral interval before rearming.
   if(this.homeSince===null||t-this.homeSince<240){
     this.homeSince=this.upStart=null;
     return;
   }
   r.upMotion=true;
   if(-pitch>=this.up)this.upStart??=t;
   if(this.upStart===null)return;
   if(t-this.upStart>750){
     this.homeSince=this.upStart=null;
     return;
   }
   r.sim={...sim,phase:5};
 }
 add(row){
   const {q,t,side}=row,prev=this.data.at(-1);
   const gap=!prev||side!==prev.side||t-prev.t>180||t<=prev.t;
   if(gap){
     this.ref=q;this.anchor=t;this.anchorAngle=0;this.drift=0;
   }
   const pose=relative(q,this.ref,side);
   if(t-this.anchor>430){
     const step=pose.yaw-this.anchorAngle;
     if(Math.abs(step)<1.12&&Math.abs(pose.yaw-this.drift)<4&&Math.abs(pose.pitch)<4&&Math.abs(pose.roll)<5){
       this.drift+=.55*(pose.yaw-this.drift)
     }
     this.anchor=t;this.anchorAngle=pose.yaw;
   }
   pose.yaw-=this.drift;
   const rec={...row,...pose,gap};
   this.simulate(rec);
   this.data.push(rec);this.serial++;
   if(this.data.length>2550||t-this.data[0].t>60200){
     while(this.data.length>2450||t-this.data[0].t>60000)this.data.shift();
     this.data[0].gap=true
   }
   return rec;
 }
 update(nod,turn,up=15){
   this.levels(nod,turn,up);
   this.det.reset();this.viewRef=null;
   for(const r of this.data)this.simulate(r);
   this.serial++;
 }
 measure(){
   let list=[],pMax=0,uMax=0,lMax=0,rMax=0,events=[0,0,0,0,0,0],acc=null;
   for(const f of this.data){
     const {pitch:p,yaw:y,sim,t}=f;
     if(f.gap||!sim.valid)acc=null;
     if(!sim.valid)continue;
     if(sim.phase===8){acc=null;continue;}
     pMax=Math.max(pMax,p);uMax=Math.max(uMax,-p);lMax=Math.max(lMax,y);rMax=Math.max(rMax,-y);
     // When the STEP7424 detector has an active gesture, measure its
     // actual axis through the return. A walking bob can cross a generic
     // peak display gate before both components have come back to centre.
     if(this.walk==='STEP7424'){
       const phase=sim.phase;
       const axis=sim.event || (phase===1 || phase===2 || phase===4 || phase===5 ? phase : 0);
       if(axis){
         if(!acc?.locked || acc.type!==axis)acc={type:axis,start:t,t,peak:0,hit:false,locked:true};
         const amp=axis===5?-sim.pitch:axis===4?sim.pitch:axis===1?sim.yaw:-sim.yaw;
         if(amp>acc.peak){acc.peak=amp;acc.t=t;acc.tilt=Math.abs(f.roll)>amp}
         if(sim.event){
           events[axis]++;
           if(acc.peak>0)list.push({...acc,end:t,hit:true,long:false});
           acc=null;
         }
         continue;
       }
       if(acc?.locked)acc=null;
     }
     if(acc?.type===5&&(Math.abs(y)>5||Math.abs(f.roll)>8||p>5))acc=null;
     if(sim.event) {
       events[sim.event]++;
       const last=list.at(-1);
       if(!acc&&last&&last.type===sim.event&&t-last.end<240)last.hit=true;
     }
     if(!acc){
       let type=Math.abs(y)>8?(y>0?1:2):(p>5.7&&Math.abs(y)<=5.5?4:f.upMotion&&p< -5.7?5:0);
       if(!type)continue;
       acc={type,start:t,t,peak:0,hit:false};
     }
     if(acc.type===4&&Math.abs(y)>11&&acc.peak<11)acc={type:y>0?1:2,start:t,t,peak:0,hit:false};
     const amp=acc.type===5?-p:acc.type===4?p:(acc.type===1?y:-y);
     if(amp>acc.peak){acc.peak=amp;acc.t=t;acc.tilt=Math.abs(f.roll)>amp}
     if(sim.event===acc.type)acc.hit=true;
     if(amp<=(acc.type===5?5:acc.type===4?4.99:7)){
       if(t-acc.start>=65){
         acc.end=t;acc.long=acc.type===5?!acc.hit&&t-acc.start>750:acc.type===4&&t-acc.start>950;
         list.push(acc)
       }
       acc=null
     }
   }
   return {list,pMax,uMax,lMax,rMax,events};
 }
}
function proposal(stats,current){
  const vals=type=>stats.list.filter(p=>p.type===type&&!p.long&&!p.tilt).map(p=>p.peak).sort((a,b)=>a-b);
  const n=vals(4),l=vals(1),r=vals(2);
  function guide(a,min,max){
    if(!a.length)return null;
    const v=a[Math.floor(a.length*.2)];
    return clamp(Math.round((v-Math.min(3,v*.18))*2)/2,min,max);
  }
  return {nod:guide(n,6,38),up:guide(vals(5),10,20),turn:Math.min(guide(l,10,60)??Infinity,guide(r,10,60)??Infinity)};
}
Object.assign(globalThis,{Trace,relative,proposal,samplesFor});
