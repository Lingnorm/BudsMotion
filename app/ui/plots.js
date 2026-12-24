// SPDX-License-Identifier: GPL-3.0-only
'use strict';
function surface(canvas){
 const width=canvas.clientWidth,height=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(d*width)||canvas.height!==Math.round(d*height)){
   canvas.width=Math.round(d*width);canvas.height=Math.round(d*height);
 }
 const ctx=canvas.getContext('2d');
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);
 return {ctx,width,height}
}
const green='#65ebcd',amber='#ffb268',rose='#ff92ae';
function orbit(canvas,yaw,pitch,turn,nod,up){
 const {ctx:c,width:w,height:h}=surface(canvas);
 c.translate(w/2,h*.455);
 const rad=Math.min(h*.43,w*.282);
 const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()};
 const path=(r,start,end,color,width=1)=>{
    c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 };
 const line=(x,y,xx,yy,color,width=1)=>{
   c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=width;c.stroke();
 };
 path(rad*.97,0,Math.PI*2,'#324851');
 path(rad*1.16,0,Math.PI*2,'#49657442');
 path(rad*1.44,0,Math.PI*2,'#4965742b');
 for(let i=-70;i<=70;i+=5){
   const angle=i*Math.PI/180;
   const k=(i%15===0?11:5);
   for(const s of [-1,1]){
     const X=s*Math.cos(angle),Y=Math.sin(angle);
     line(X*rad,Y*rad,X*(rad+k),Y*(rad+k),i%15===0?'#72939e':'#405760')
   }
 }
 const angle=clamp(pitch,-65,65)*Math.PI/180;
 for(const s of [-1,1]){
  const a=nod*Math.PI/180;
  circle(s*Math.cos(a)*rad,Math.sin(a)*rad,2.4,'#65ebcd99');
  const u=-up*Math.PI/180;circle(s*Math.cos(u)*rad,Math.sin(u)*rad,2.4,rose+'a0');
  const b=s===-1?Math.PI:0;
  path(rad,Math.min(b,b+s*angle),Math.max(b,b+s*angle),angle<0?rose:green,2.2);
  circle(s*Math.cos(angle)*rad,Math.sin(angle)*rad,4,angle<0?rose:green);
 }
 c.font='11px -apple-system, sans-serif';c.fillStyle='#859cac';c.textAlign='center';c.textBaseline='middle';
 for(const s of [-1,1]){
  const along=Math.min(rad*1.56,w/2-25);
  c.fillText(s===1?'右':'左',along*s,0);
  line(s*(rad+20),0,s*(along-14),0,'#48616b');
 }
 c.save();c.translate(0,rad*.55);c.scale(1,.29);
 path(rad*1.36,0,Math.PI*2,'#648e993d',2.7);
 c.restore();
 const k=clamp(-yaw/74,-1,1);
 for(const dx of [-1,1])circle(rad*1.36*dx*turn/74,rad*(.55+.394*Math.sqrt(1-(turn/74)**2)),2,amber+'9a');
 circle(rad*1.36*k,rad*(.55+.394*Math.sqrt(1-k*k)),4,amber);
}
function chart(canvas,trace,t,live){
 const {ctx:c,width:w,height:h}=surface(canvas);
 const rows=trace.data;
 const end=rows.at(-1)?.t??0;
 const b=live?Math.max(end,12000):Math.max(end,500);
 const a=live?Math.max(b-12000,0):(rows[0]?.t||0);
 const x0=44,x1=w-14,y0=10,y1=h-22;
 const points=rows.filter(r=>r.t>=a);
 const max= Math.max(40,trace.nod+2,trace.turn+2,...points.map(r=>Math.max(Math.abs(r.yaw),Math.abs(r.pitch))));
 const span=Math.ceil(max/10)*10;
 const x=v=>x0+(x1-x0)*(v-a)/(b-a),y=v=>y0+(y1-y0)*(.5-v/(2*span));
 function line(l,t,r,b,color,size=1,dash=[]){c.beginPath();c.setLineDash(dash);c.moveTo(l,t);c.lineTo(r,b);c.lineWidth=size;c.strokeStyle=color;c.stroke();c.setLineDash([])}
 c.font='11px -apple-system,sans-serif';c.textBaseline='middle';c.textAlign='right';
 for(const tick of [span,span/2,0,-span/2,-span]){
   if(h<125&&Math.abs(tick)===span/2)continue;
   line(x0,y(tick),x1,y(tick),tick?'#29343e':'#41505b');
   c.fillStyle='#8797a5';c.fillText((tick>0?'+':'')+tick+'°',x0-10,y(tick));
 }
 const step=[500,1000,2000,5000,10000,15000].find(z=>(b-a)/z<12)||15000;
 c.textAlign='center';
 for(let v=Math.ceil(a/step)*step;v<=b;v+=step){
   const xx=x(v);line(xx,y0,xx,y1,'#46647436');
   c.fillStyle='#8797a5';c.fillText((v/1000)+'s',xx,h-8)
 }
 for(const [v,color] of [[trace.nod,green],[-trace.up,rose],[trace.turn,amber],[-trace.turn,amber]])line(x0,y(v),x1,y(v),color+'78',1,[5,5]);
 const dot=(x,y,r,fill,edge)=>{
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=1.4;c.stroke()}
 };
 for(const [k,color] of [['yaw',amber],['pitch',green]]){
   if(k==='pitch'){
     const grad=c.createLinearGradient(0,y(0)-2,0,y(0)+2);
     grad.addColorStop(0,green);grad.addColorStop(1,rose);c.strokeStyle=grad;
   }else c.strokeStyle=color;
   c.lineWidth=1.95;c.lineCap='round';c.lineJoin='round';c.beginPath();
   points.forEach((pt,i)=>{
      if(!i||pt.gap)c.moveTo(x(pt.t),y(pt[k]));
      else c.lineTo(x(pt.t),y(pt[k]));
   });c.stroke();
 }
 if(!points.length){c.fillStyle='#a6b9c8';c.fillText('等待耳机数据',w/2,y(0)-10);return}
 for(const pt of points)if(pt.sim.event)dot(x(pt.t),y(pt.sim.event>=4?pt.pitch:pt.yaw),3.5,'#141a21',pt.sim.event===4?green:pt.sim.event===5?rose:amber);
 const ct=nearest(rows,t);
 if(ct&&ct.t>=a){
   const cx=x(ct.t);
   line(cx,y0-4,cx,y1+3,'#e2edf3aa');
   for(const [v,col] of [[ct.yaw,amber],[ct.pitch,ct.pitch<0?rose:green]])dot(cx,y(v),4.5,col,'#101419');
 }
}
