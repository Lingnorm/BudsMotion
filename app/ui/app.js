// SPDX-License-Identifier: GPL-3.0-only
'use strict';
const hasThreeAngles=build=>build==='LIFT7421'||build==='TONE7422'||build==='WALK7423'||build==='STEP7424';
const canTune=build=>build==='TUNE7412'||build==='LIFT7418'||build==='LIFT7419'||build==='LIFT7420'||hasThreeAngles(build);
const $=id=>document.getElementById(id);
const icons={
 heart:'M12 20S3 14 3 8.2a4.7 4.7 0 0 1 9-1.8 4.7 4.7 0 0 1 9 1.8C21 14 12 20 12 20Z',
 radio:'M9 6a8 8 0 0 0 0 12M15 6a8 8 0 0 1 0 12M5 3a12 12 0 0 0 0 18M19 3a12 12 0 0 1 0 18M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4',
 history:'M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5M12 7v5l3 2',
 bt:'M6 6l12 12-6 4V2l6 4L6 18',
 target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
 reset:'M4 10a8 8 0 1 1 .8 6M4 4v6h6',
 vertical:'M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5',
 horizontal:'M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5',
 copy:'M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2',
 magic:'M10 4c1 6 2 7 8 8-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-8m9-3v6m-3-3h6m-3 11v5m-2.5-2.5h5',
 clear:'M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 10v7m4-7v7',
 down:'M6 9l6 6 6-6',next:'M9 5l7 7-7 7',play:'M7 4l13 8-13 8Z',
 pause:'M6 5h4v14H6zM14 5h4v14h-4z',stop:'M6 6h12v12H6z',
 info:'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M12 11v5m0-9v1',
};
function ico(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path '+(['play','pause','stop'].includes(name)?'fill="currentColor" ':'')+'d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('i[data-i]').forEach(e=>e.innerHTML=ico(e.dataset.i));
const host=window.webkit?.messageHandlers?.motion;
const send=(cmd,extra={})=>host?.postMessage({cmd,...extra});
const defaults={nod:10.5,turn:23,up:15};
const changedLevels=new Set();
let levels={...defaults},trace,session=null,mode='replay',link='off',position=0,playing=false,speed=1;
let measured,prevID=-1,wear='',baseTime=null,pausedTime=null,lastEvent=0,toastTimer,requested=false;
let head=makeHead($('head')),frameHandle=null,previousTick=0;
let selectedName='demo',lastPacket=0;
function nearest(data,t){
 if(!data.length)return null;
 let lo=0,hi=data.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(data[mid].t<t)lo=mid+1;else hi=mid}
 if(lo>0&&t-data[lo-1].t<data[lo].t-t)lo--;return data[lo]
}
const clockText=ms=>{const tenths=Math.floor(ms/100);return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10};
const actionLabel=type=>({1:'左转',2:'右转',4:'点头',5:'仰头'}[type]);
const end=()=>trace.data.at(-1)?.t||0;
const first=()=>trace.data[0]?.t||0;
const set=(key,text)=>{if($(key).textContent!==text)$(key).textContent=text};
function toast(text){clearTimeout(toastTimer);set('toast',text);$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function refreshTabs(){
 const live=mode==='live',active=['live','connecting'].includes(link);
 $('liveTab').classList.toggle('on',live);$('replayTab').classList.toggle('on',!live);
 $('liveTab').setAttribute('aria-pressed',live);$('replayTab').setAttribute('aria-pressed',!live);
 $('clear').hidden=!live;$('clips').parentElement.hidden=live;
 $('connect').classList.toggle('stop',active);
 $('connect').innerHTML='<i>'+ico(active?'stop':'bt')+'</i><span>'+(active?'停止测量':'连接耳机')+'</span>';
 $('status').classList.toggle('live',link==='live');
 set('statusText',({off:host?'未连接':'离线演示',live:'Galaxy Buds Pro',error:'未连接',connecting:'连接中'})[link]);
 set('source',live?'实时':selectedName==='session'?'本次回放':'合成示范');
 $('speed').hidden=live;
 $('play').disabled=live&&!trace.data.length;
 $('seek').disabled=!trace.data.length;
 $('clear').disabled=!trace.data.length;
 $('recenter').innerHTML=live?'<i>'+ico('target')+'</i>回正校准':'<i>'+ico('next')+'</i>下个峰值';
 $('recenter').title=live?'自然看向正前方，清空当前曲线并以新姿态为零点':'定位下一次动作的最高点';
 $('recenter').disabled=live?link!=='live':!trace.data.length;
 set('hint',!host?'当前为离线演示。拖动滑块，或选择「踏步与转弯」试试新版手势。':live?'请先暂停音乐。连接 Mac 后，看向正前方一秒，再点回正校准。':'滑块在 Mac 上试调。点「写入耳机」可核对点头、转头和仰头的档位。');
 transport();
}
function transport(){
 const live=mode==='live';
 $('play').innerHTML='<i>'+ico(live?'stop':playing?'pause':'play')+'</i>';
 $('play').title=live?'停止测量并回看':playing?'暂停回放':'播放回放';
 $('play').setAttribute('aria-label',$('play').title);
 $('speed').textContent=speed+'×';
}
function sliders(){
 for(const key of ['nod','turn','up']){
   const el=$(key+'Range'),v=levels[key],a=+el.min,b=+el.max;
   el.value=v;el.style.setProperty('--pos',(100*(v-a)/(b-a))+'%');
   $(key+'Out').value=fixed(v);
   el.setAttribute('aria-valuetext',fixed(v));
   const dm=(defaults[key]-a)/(b-a);
   el.nextElementSibling.style.left='calc('+(dm*100)+'% + '+(8-16*dm)+'px)';
   el.nextElementSibling.hidden=Math.abs(v-defaults[key])<1;
   const [minus,plus]=el.closest('.tune').querySelectorAll('button');
   minus.disabled=v<=a;plus.disabled=v>=b;
 }
}
function settings(data,save=true,manual=save){
 for(const k of ['nod','turn','up']){
  const el=$(k+'Range');
  if(Number.isFinite(data[k])){
    const step=+el.step;
    levels[k]=clamp(Math.round(data[k]/step)*step,+el.min,+el.max);
    if(manual)changedLevels.add(k);
  }
 }
 sliders();trace.update(levels.nod,levels.turn,levels.up);prevID=-1;
 if(save)send('save',levels);draw()
}
function measure(force=false){
 if(!force&&trace.serial===prevID)return;
 prevID=trace.serial;
 const old=measured;measured=trace.measure();
 const {pMax,uMax,lMax,rMax,list,events}=measured;
 const peak=v=>trace.data.length?fixed(v):'—';
 set('peakP','低头峰值 '+peak(pMax));
 set('peakU','仰头峰值 '+peak(uMax));
 set('countU','预计 '+events[5]+' 次');
 set('peakY','左转 '+peak(lMax)+'　右转 '+peak(rMax));
 set('countP','预计 '+events[4]+' 次');
 set('countY','预计 '+(events[1]+events[2])+' 次');
 $('suggest').disabled=!list.some(p=>!p.long&&!p.tilt);
 if(!force&&mode==='live'&&old&&old.list.length===list.length&&old.list.at(-1)?.hit===list.at(-1)?.hit&&old.list.at(-1)?.t===list.at(-1)?.t)return;
 const box=$('peaks');box.replaceChildren();
 if(!list.length)box.textContent=mode==='live'?'动作回正后会在这里留下峰值':'还没有回正的动作';
 const visible=list.slice(-Math.max(3,Math.min(8,Math.floor((box.parentElement.clientWidth-215)/105))));
 for(const p of visible){
   const btn=document.createElement('button');
   btn.className=(p.type===4?'nod':p.type===5?'up':'turn')+(p.hit?'':' off');
   btn.dataset.t=p.t;
   btn.textContent=actionLabel(p.type)+' '+fixed(p.peak);
   btn.title=clockText(p.t-first())+' · '+(p.hit?'预计触发':p.long?'停留过久':p.tilt?'侧倾为主':'未触发')+' · 点击回看';
   btn.onclick=()=>seek(p.t);
   box.append(btn);
 }
}
function renderAngle(key,dir,n,positive,negative){
 set(dir,Math.abs(n)<.7?'':n>0?positive:negative);
 set(key,fixed(n))
}
function draw(){
 measure();
 const data=trace.data,r=nearest(data,position);
 const yaw=r?.yaw||0,pitch=r?.pitch||0,roll=r?.roll||0;
 head(yaw,pitch,roll);orbit($('ring'),yaw,pitch,levels.turn,levels.nod,levels.up);
 renderAngle('pitchVal','dirP',pitch,'低头','抬头');
 renderAngle('yawVal','dirY',yaw,'向左','向右');
 renderAngle('rollVal','dirR',roll,'向左','向右');
 const msg=r?.sim.event||data.findLast?.(v=>v.t<=position&&v.t>position-370&&v.sim.event)?.sim.event;
 let cue='';
 if(msg)cue=msg===5?'仰头回正 · 模拟点赞':actionLabel(msg)+' · 已回正';
 else if(r?.sim.phase===8)cue='转向中 · 重新校准';
 else if(r?.sim.phase===7)cue='等待仰头回正';
 else if(r?.sim.phase===5)cue='仰头 · 等待回正';
 else if(r?.sim.phase===4)cue='点头 · 等待回正';
 else if(r?.sim.phase===1||r?.sim.phase===2)cue=actionLabel(r.sim.phase)+' · 等待回正';
 else if(r?.sim.phase===0)cue='正在校准';
 if(mode==='live'){
   if(!r)cue=link==='connecting'?'等待数据':'等待连接';
   else if(wear)cue=wear;
   else if(performance.now()-lastPacket>650)cue='数据中断';
 }
 set('cue',cue);
 const duration=end()-first();
 set('time',mode==='live'?'实时  '+clockText(end()):clockText(position-first())+' / '+clockText(duration));
 const rate=mode==='live'&&data.length>10?Math.round((Math.min(45,data.length)-1)*1000/Math.max(1,end()-data[Math.max(0,data.length-45)].t))+' Hz':'';
 set('rate',r?(r.side?'左耳':'右耳')+' '+rate:'');
 $('seek').value=duration>0?(position-first())/duration*1000:0;
 chart($('chart'),trace,position,mode==='live');
 for(const b of $('peaks').children)b.classList.toggle('active',Math.abs(+b.dataset.t-position)<100);
}
function playLoop(t){
 if(!playing||mode==='live')return;
 position=Math.min(end(),position+Math.min(100,t-previousTick)*speed);previousTick=t;
 draw();if(position>=end()){pause();return}
 frameHandle=requestAnimationFrame(playLoop)
}
function pause(){playing=false;cancelAnimationFrame(frameHandle);transport()}
function seek(t){
 if(mode==='live')finish(true);
 pause();position=clamp(t,first(),end());draw()
}
function loadClip(name,from){
 pause();mode='replay';selectedName=name;$('clips').value=name;
 if(name==='session'&&session){trace=session;trace.update(levels.nod,levels.turn,levels.up)}
 else{
   trace=new Trace(levels.nod,levels.turn,levels.up,'STEP7424');samplesFor(name).forEach(row=>trace.add(row));
 }
 refreshTabs();measure(true);
 position=from??(name==='mix'||name==='demo'?measured.list.find(p=>p.type===1)?.t:measured.list[0]?.t)??first();
 draw()
}
function start(){
 if(link==='live'||link==='connecting')return;
 pause();mode='live';trace=new Trace(levels.nod,levels.turn,levels.up);measured=null;prevID=-1;
 position=0;wear='';baseTime=null;link='connecting';requested=true;
 refreshTabs();draw();
 if(host)send('connect');
 else receiveMotion({type:'state',state:'error',message:'请用 Mac 版 Buds Motion 连接耳机。'})
}
function finish(show=true,notify=true){
 const had=trace.data.length>0;
 if(mode!=='live')return;
 requested=false;link='off';
 if(had){
  session=trace;
  if(!$('clips').querySelector('[value="session"]'))$('clips').prepend(new Option('本次测量','session'));
 }
 if(notify)send('stop');
 if(show)loadClip(had?'session':selectedName,had?first():undefined);
 else {refreshTabs();draw()}
}
function newZero(calibrate){
 if(mode!=='live')return;
 trace=new Trace(levels.nod,levels.turn,levels.up,trace.walk);baseTime=null;position=0;prevID=-1;measured=null;
 refreshTabs();draw();toast(calibrate?'看向正前方，保持约一秒':'本段已清空，正在重新测量')
}
function scheduledDraw(){if(!pausedTime)pausedTime=requestAnimationFrame(()=>{pausedTime=null;draw()})}
window.receiveMotion=packet=>{
 if(packet.type==='device'){
   if(mode==='live'&&['WALK7423','STEP7424'].includes(packet.build)&&packet.both&&!packet.error){
     trace.enableWalk(packet.build==='STEP7424'?'STEP7424':true);prevID=-1;
   }
   deviceReply(packet);return
 }
 if(packet.type==='settings'){settings(packet,false);return}
 if(packet.type==='copied'){toast(packet.ok?'角度和测试结果已复制':'复制失败');return}
 if(!requested||mode!=='live')return;
 if(packet.type==='wear'){
   wear=packet.left!==1||packet.right!==1?'请戴好双耳':'';return;
 }
 if(packet.type==='state'){
   link=packet.state;refreshTabs();
   if(link==='error'||link==='off'){
      const keep=trace.data.length>0;
      finish(keep,false);
      if(!keep){link='error';set('hint',packet.message+'　点击右侧使用说明可打开蓝牙设置。')}
      toast(packet.message);
   }
   return;
 }
 if(packet.type!=='frame')return;
 // Quantize the original host clock once, before shifting the chart
 // origin. This preserves actual integer tick differences on replay.
 const old=trace.data.at(-1), tick=Math.round(packet.t);
 if(baseTime==null)baseTime=tick;
 const t=Math.max((old?.t??-1)+1,tick-baseTime);
 if(old&&old.side!==packet.side)toast('主耳已切换，重新校准中');
 trace.add({t,side:packet.side,q:packet.q});position=t;lastPacket=performance.now();
 if(!old)refreshTabs();
 scheduledDraw()
};
$('liveTab').onclick=start;
$('replayTab').onclick=()=>{if(mode==='live')finish()};
$('connect').onclick=()=>{if(requested)finish();else start()};
$('recenter').onclick=()=>{
 if(mode==='live'){newZero(true);return}
 const list=measured.list;
 if(!list.length)return toast('这段记录没有完整动作');
 seek((list.find(p=>p.t>position+80)??list[0]).t);
};
$('clear').onclick=()=>newZero(false);
$('clips').onchange=e=>loadClip(e.target.value);
$('play').onclick=()=>{
 if(mode==='live'){finish();return}
 if(playing)return pause();
 if(position>=end()-1)position=first();
 playing=true;previousTick=performance.now();transport();frameHandle=requestAnimationFrame(playLoop)
};
$('speed').onclick=()=>{speed=({1:.5,.5:.25,.25:2,2:1})[speed];transport()};
$('seek').oninput=e=>{
 const t=first()+Number(e.target.value)/1000*(end()-first());seek(t)
};
$('plot').addEventListener('pointerdown',e=>{
 if(mode==='live'&&trace.data.length){
   const rect=$('chart').getBoundingClientRect(),last=Math.max(12000,end());
   seek(last-12000+12000*clamp((e.clientX-rect.left-44)/(rect.width-58),0,1))
 }
});
for(const key of ['nod','turn','up']){
 const el=$(key+'Range');
 el.oninput=()=>settings({[key]:Number(el.value)});
 el.closest('.tune').querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>settings({[key]:levels[key]+Number(b.dataset.step)}))
}
$('suggest').onclick=()=>{
 const guide=proposal(measured,levels);
 if(!Number.isFinite(guide.nod)&&!Number.isFinite(guide.turn)&&!Number.isFinite(guide.up))return toast('先做几次自然动作并回正');
 settings(guide);
 toast('试调完成 · 点头 '+fixed(levels.nod)+'　转头 '+fixed(levels.turn)+'　仰头 '+fixed(levels.up)+'　仅模拟');
};
$('copy').onclick=async()=>{
 const m=measured;
 const text=['Buds Motion · '+(mode==='live'?'本次实时测量':$('clips').selectedOptions[0].text),
 '试调角度　点头 '+fixed(levels.nod)+'，左右转头 '+fixed(levels.turn)+'，仰头 '+fixed(levels.up),
 '回放峰值　低头 '+fixed(m.pMax)+'，左转 '+fixed(m.lMax)+'，右转 '+fixed(m.rMax)+'，仰头 '+fixed(m.uMax),
 '预计识别　点头 '+m.events[4]+' 次，左转 '+m.events[1]+' 次，右转 '+m.events[2]+' 次，仰头 '+m.events[5]+' 次',
 '动作记录　'+m.list.slice(-15).map(p=>actionLabel(p.type)+fixed(p.peak)+(p.hit?'':'（未触发）')).join('、'),
 '这是 Mac 试调结果。用「写入耳机」核对实机档位。LIFT7421、TONE7422、WALK7423 和 STEP7424 可写入仰头角度。'].join('\n');
 if(host)send('copy',{text});else try{await navigator.clipboard.writeText(text);toast('已复制结果')}catch{toast('请在 Mac 应用中复制')}
};
$('reset').onclick=()=>{settings(defaults);toast('已重置 Mac 试调值，耳机设置不变')};
$('guide').querySelector('.close').onclick=()=>$('guide').close();
$('settings').onclick=()=>send('bluetooth');
$('help').onclick=()=>$('guide').showModal();
window.addEventListener('keydown',e=>{
 if($('guide').open||$('syncPanel').open||e.target.matches('input,button,select')||mode==='live')return;
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(position+(e.key==='ArrowLeft'?-100:100))}
});
window.addEventListener('resize',()=>{measure(true);scheduledDraw()});
setInterval(()=>{if(mode==='live'&&link==='live'&&performance.now()-lastPacket>650)scheduledDraw()},500);
window.appSummary=()=>({frames:trace.data.length,mode,link,position,events:measured.events,levels,peakCount:measured.list.length,source:selectedName});


// Dragging a slider only changes the simulation. Writes are explicit and
// rechecked by the native bridge before and after a separate connection.
const panel=$('syncPanel'),pSelect=$('targetP'),ySelect=$('targetY'),uSelect=$('targetU');
let reading=null,deviceBusy=false,pending=null,readOnly=false;
const closestIndex=(values,v)=>values.reduce((best,x,i)=>Math.abs(x-v)<Math.abs(values[best]-v)?i:best,0);
for(const [el,values] of [[pSelect,angleOptions.nod],[ySelect,angleOptions.turn],[uSelect,angleOptions.up]]){
 values.forEach((v,i)=>el.add(new Option(fixed(v),String(i))));
 el.onchange=syncControls;
}
function validTriple(pkt){
 const v=pkt?.pair;
 return Array.isArray(v)&&v.length===3&&v.every(i=>Number.isInteger(i)&&i>=0&&i<=10)&&
    ((pkt.upRaw===0&&v[2]===5)||pkt.upRaw===160+v[2]);
}
function validBackup(pkt){
 const values=pkt?.saved;
 return pkt?.backup && Array.isArray(values) &&
   values.length===(hasThreeAngles(pkt.build)?3:2) &&
   values.every(i=>Number.isInteger(i)&&i>=0&&i<=10);
}
function syncControls(){
 const dial=hasThreeAngles(reading?.build);
 const ready=!!(!readOnly&&reading&&canTune(reading.build)&&reading.both&&reading.coupled&&validBackup(reading)&&reading.ambient?.[0]===0&&(!dial||validTriple(reading)));
 const n=+pSelect.value,t=+ySelect.value,u=+uSelect.value;
 const exact=angleOptions.nod[n]===levels.nod&&angleOptions.turn[t]===levels.turn&&(!dial||angleOptions.up[u]===levels.up);
 const controls=dial?[pSelect,ySelect,uSelect]:[pSelect,ySelect];
 const labels=['点头','转头','仰头'];
 const edits=[];
 controls.forEach((el,i)=>{
    const change=ready&&reading.pair?.[i]!==+el.value;
    el.classList.toggle('changed',!!change);
    if(change)edits.push(labels[i]+' '+el.selectedOptions[0].text);
 });
 const same=edits.length===0;
 $('commit').disabled=deviceBusy||!ready||same;
 $('restoreDevice').disabled=deviceBusy||!ready||controls.every((_,i)=>reading.pair?.[i]===reading.saved?.[i]);
 $('refreshDevice').disabled=deviceBusy;
 panel.querySelector('.close').disabled=!!pending;
 pSelect.disabled=ySelect.disabled=uSelect.disabled=!!pending;
 const summary=ready?(same?'准备写入的角度与耳机一致。':'将修改'+edits.join('、')+'。'+(edits.length<controls.length?'其余角度保持不变。':'')):'';
 set('relation',dial?summary:!reading?'':(exact?'档位与试调一致。':'请核对将写入的两个角度。')+'此版本的仰头滑块仅供预览。');
 set('commit',pending?'正在回读…':ready&&same?'已是此档位':'确认写入');
}
function readState(text,warn=false){
 set('readState',text);$('readState').classList.toggle('warn',warn);
}
function liftDetails(pkt){
 const box=$('liftDetails'),v=pkt?.liftStats;
 const dial=hasThreeAngles(pkt?.build),sync=dial||pkt?.build==='LIFT7420';
 const threshold=dial&&validTriple(pkt)?angleOptions.up[pkt.pair[2]]:15;
 box.hidden=!((sync||pkt?.build==='LIFT7419')&&pkt.both&&pkt.coupled&&!pkt.written&&!pkt.error);
 $('readout').hidden=true;
 if(box.hidden){box.open=false;return}
 if(readOnly){
   box.hidden=true;
   $('readout').hidden=false;
   for(const id of ['crossed','qualified','submitted','answered','lastPeak','progressInfo','comparison','lastTask'])set(id,'—');
   set('readHint','未读到仰头记录。可尝试重新读取。');
   set('readOnlyNote','保持双耳连接，耳机关机后记录会清空。');
 }
 const ok=Array.isArray(v)&&v.length===(sync?20:16)&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&
   (sync?[0,3,4,5,6,8,11,12,13,14]:[0,3,4,5,6,8]).includes(v[2])&&v[3]<=7&&v[6]<=3&&v[12]<=8&&
   v[13]<=(sync?15:10)&&v[15]<=1&&(!sync||(v[16]<=3&&v[17]<=6&&v[19]<=45));
 if(!ok){
   set('liftCounts','未读到记录');
   set('liftHint','可以点「重新读取」。计数保存在当前主耳，关机后清空。');
   set('liftNote','');return
 }
 const [windows,joins,stage,err,status,notes,offer,lifts,tries,acks,drops,props,bind,at]=v;
 const steps=['尚未启动','准备广播','等待 LE','查找苹果媒体服务','查找媒体指令','查找通知设置','订阅命令列表','已订阅','发送喜欢','流程中止','连接窗口已结束','查找播放通知','订阅播放状态','请求播放进度','核对播放进度','进度已匹配'];
 const fail=['','连接或播放状态已变','蓝牙接口拒绝请求','任务未入队','服务内容不匹配','手机未确认该请求','连接已变化','蓝牙繁忙'];
 const route=['连接尚未确认','','LE 未关联到音频设备','两路连接的编号不同','LE 连接记录或地址不符','播放状态改变','佩戴或主耳改变','检测到通话状态','播放设备发生变化'];
 const [play,check,raised,peak]=v.slice(16);
 const playing=['未收到播放进度','播放通知不完整','未识别到正常播放','已收到播放进度'];
 const result=['还没有核对','无法查询普通蓝牙进度','在等播放进度回复','播放条件不符','两路进度不符','两路进度相符','播放进度回复超时'];
 const hint=at===10?'上次仰头仅重新开启了连接窗口。':
  err===1&&bind!==1&&!(sync&&bind===3)?route[bind]+'，已停止发送。':
  err?fail[err]+'。':
  acks?'iPhone 已确认接收，是否收藏请以播放器红心为准。':
  tries?'已尝试发送，还未收到成功回执。':
  !windows&&!joins?'本次开机还没有连接记录。':
  !joins?'未记录到 LE 连接。':
  offer===2?'收到的命令列表与两款播放器的样本不同。':
  offer===3?'最近的命令列表没有「喜欢」。':
  !offer?'尚未收到可用的命令列表。':
  sync&&check&&check!==5?result[check]+'，未发出喜欢。':
  sync&&play!==3?playing[play]+'，暂时不能核对。':
  sync&&!lifts&&raised?'已达到仰头幅度。请在约半秒内回到正前方。':
  sync&&!lifts&&peak<threshold?'记录中的上仰幅度还没到 '+threshold+'°。':
  !lifts?'已收到「喜欢」指令列表，未记录到有效仰头。':
  '最近一次仰头时的状态为「'+steps[at]+'」。';
 set('liftCounts','识别 '+lifts+'　尝试 '+tries+'　回执 '+acks);
 set('liftHint',hint);
 if(readOnly){
   set('crossed',sync?raised:'—');set('qualified',lifts);set('submitted',tries);set('answered',acks);
   set('readHint',hint);
   set('lastPeak',sync&&peak?'约 '+peak+'°':'—');
   set('progressInfo',sync?playing[play]:'此版本未记录');
   set('comparison',sync?result[check]:'此版本未记录');
   set('lastTask',steps[stage]);
   set('readOnlyNote',(['TONE7422','WALK7423','STEP7424'].includes(pkt.build)?'收到点赞成功回执后，耳机会尝试响一声。请以播放器红心为准。':'')+'主耳本次开机累计，换主耳或关机后可能变化。LE 连入 '+joins+' 次，断开 '+drops+' 次。收到命令列表 '+notes+' 次。');
 }
 const detail=sync?'仰头峰值约 '+peak+'°，达到起始条件 '+raised+' 次。'+playing[play]+'，'+result[check]+'。':'';
 set('liftNote',detail+'当前主耳本次开机累计。LE 连接 '+joins+' 次，断开 '+drops+' 次，命令通知 '+notes+' 次。最近任务为「'+steps[stage]+'」，状态值 '+status+'。');
}
function readDevice(){
 if(!deviceBusy)liftDetails(null);
 if(deviceBusy)return;
 reading=null;deviceBusy=true;
 readState('正在读取耳机版本和当前角度…');
 set('currentP','—');set('currentY','—');set('currentU','—');set('backupInfo','请保持双耳连接 Mac。读取不会修改耳机。');
 syncControls();
 if(host)send('inspect');else deviceReply({error:'请使用安装在 Mac 上的 Buds Motion。'})
}
function deviceReply(pkt){
 if(!panel.open)return;
 liftDetails(pkt);
 const target=pending;
 deviceBusy=false;pending=null;reading=pkt.error?null:pkt;
 if(pkt.error){
   set('currentP','—');set('currentY','—');set('currentU','—');set('backupInfo','无法确认耳机当前档位。重新读取后再操作。');
   readState(pkt.error,true);syncControls();return
 }
 const isTune=canTune(pkt.build),disabled=pkt.ambient?.[0]===0;
 const dial=hasThreeAngles(pkt.build);
 panel.classList.toggle('dial',dial);
 const [n,t,u=5]=(isTune&&disabled&&pkt.pair)||[5,5,5];
 const known=dial&&validTriple(pkt)&&disabled&&pkt.both&&pkt.coupled;
 set('currentU',known?fixed(angleOptions.up[u]):'—');
 if(known&&!target&&!readOnly){
    // A stale Mac draft must never change another angle implicitly.
    if(!changedLevels.has('nod'))pSelect.value=String(n);
    if(!changedLevels.has('turn'))ySelect.value=String(t);
    if(!changedLevels.has('up'))uSelect.value=String(u);
 }
 set('currentP',fixed(angleOptions.nod[n]));set('currentY',fixed(angleOptions.turn[t]));
 if(readOnly){
   if(!pkt.coupled||!pkt.both)readState('双耳尚未确认，请保持连接后重新读取。',true);
   else if(!['LIFT7419','LIFT7420','LIFT7421','TONE7422','WALK7423','STEP7424'].includes(pkt.build))readState('此版本尚不支持读取仰头记录。',true);
   else readState(pkt.build+'　·　只读　·　点头 '+fixed(angleOptions.nod[n])+'，转头 '+fixed(angleOptions.turn[t])+(known?'，仰头 '+fixed(angleOptions.up[u]):''));
   syncControls();return
 }
 if(!isTune)readState('此版本使用固定角度。请检查双耳固件版本。',true);
 else if(!pkt.coupled||!pkt.both)readState('未确认双耳版本和连接状态，请重新读取。',true);
 else if(!disabled)readState('自定义环境音已开启，手势使用默认值。未修改耳机。',true);
 else if(dial&&!known)readState('未能同时核实三个角度，请重新读取。',true);
 else if(!validBackup(pkt))readState('无法备份当前设置或档位无效，已禁止写入。',true);
 else if(target){
   if(pkt.written&&pkt.pair&&target.build===pkt.build&&target.n===n&&target.t===t&&(!dial||target.u===u)){
     readState(target.restore?'已恢复原值并回读确认。':'已写入耳机，重新连接后回读一致。');
     pSelect.value=String(n);ySelect.value=String(t);
     const next={nod:angleOptions.nod[n],turn:angleOptions.turn[t]};
     if(dial){uSelect.value=String(u);next.up=angleOptions.up[u]}
     changedLevels.clear();
     settings(next,true,false);
     showDraft();
   }else readState('未能确认写入，请重新读取耳机。',true);
 }else if(dial)readState(pkt.build+'　·　双耳一致，仰头回正至 5° 内触发。');
 else readState(pkt.build.startsWith('LIFT')?pkt.build+'　·　双耳已确认，仰头 15°，回正至 5° 内。':'TUNE7412　·　已确认双耳版本，当前档位由主耳上报。');
 const saved=pkt.saved;
 set('backupInfo',validBackup(pkt)?'本机首次备份为点头 '+fixed(angleOptions.nod[saved[0]])+'、转头 '+fixed(angleOptions.turn[saved[1]])+(dial?'、仰头 '+fixed(angleOptions.up[saved[2]]):'')+'。「恢复备份」会写回这组角度。':'本机备份不可用。');
 syncControls()
}
function commitDevice(restore){
 const b=$(restore?'restoreDevice':'commit');
 if(readOnly||b.disabled||deviceBusy||!reading)return;
 if(!validBackup(reading))return;
 const n=restore?reading.saved[0]:+pSelect.value,t=restore?reading.saved[1]:+ySelect.value;
 const dial=hasThreeAngles(reading.build),u=restore?reading.saved[2]:+uSelect.value;
 if(dial&&!validTriple(reading))return;
 pending={n,t,u,build:reading.build,restore};deviceBusy=true;
 readState('正在核对双耳并写入，请保持连接。');
 syncControls();
 send(restore?'restoreAngles':'writeAngles',dial?{n,t,u,expected:[...reading.ambient,reading.upRaw]}:{n,t,expected:reading.ambient});
}
$('sync').title='读取角度和仰头记录，只有确认后才写入档位';
$('sync').onclick=()=>showPanel(false);
$('inspectLift').onclick=()=>showPanel(true);
$('onlyDone').onclick=()=>panel.close();
function showDraft(){
 set('draftP',fixed(levels.nod));set('draftY',fixed(levels.turn));set('draftU',fixed(levels.up));
}
function showPanel(inspect){
 if(panel.open||pending)return;
 readOnly=inspect;
 panel.classList.toggle('readonly',inspect);
 $('onlyDone').hidden=!inspect;
 set('syncTitle',inspect?'仰头记录':'耳机角度');
 const wasLive=mode==='live';
 if(wasLive)finish();else pause();
 showDraft();
 uSelect.value=String(closestIndex(angleOptions.up,levels.up));
 pSelect.value=String(closestIndex(angleOptions.nod,levels.nod));
 ySelect.value=String(closestIndex(angleOptions.turn,levels.turn));
 liftDetails(null);panel.showModal();
 if(wasLive){
   reading=null;syncControls();readState('本次测量已保留。正在切换到耳机设置…');
   set('currentP','—');set('currentY','—');set('currentU','—');
   setTimeout(()=>{if(panel.open&&!reading&&!deviceBusy)readDevice()},550);
 }else readDevice()
};
$('commit').onclick=()=>commitDevice(false);
$('restoreDevice').onclick=()=>commitDevice(true);
$('refreshDevice').onclick=readDevice;
panel.querySelector('.close').onclick=()=>{if(!pending)panel.close()};
panel.oncancel=e=>{if(pending)e.preventDefault()};
panel.onclose=()=>{if(!pending){if(deviceBusy)send('stop');deviceBusy=false;reading=null}};
if(!host){
  for(const id of ['connect','sync','inspectLift','liveTab','settings']){
    $(id).disabled=true;
    $(id).title='此功能需使用 macOS 应用';
  }
}
sliders();loadClip('demo');send('ready');
