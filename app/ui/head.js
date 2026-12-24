// SPDX-License-Identifier: GPL-3.0-only
/* Original articulated head. Positive yaw goes to the viewer's left in mirror mode. */
function makeHead(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})||canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl || !window.THREE) return planarHead(canvas);
  const T=THREE, renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0,0);
  const cam=new T.PerspectiveCamera(28,1,.01,60), scene=new T.Scene(), neck=new T.Group();
  scene.add(neck);
  cam.position.set(0,.20,7.83);
  cam.lookAt(0,-.20,0);
  const light=(color,p,x,y,z)=>{
    const l=new T.DirectionalLight(color,p);l.position.set(x,y,z);scene.add(l);
  };
  scene.add(new T.HemisphereLight(0xe5f6ff,0x354354,1.07));
  light(0xe1f2ff,2.65,-4,5,3);
  light(0xc0ddff,.85,3,1,3);
  light(0x46e6d2,3,-4,1,-3);
  light(0xa8b6f8,2.5,4,2,-3);
  const paint=(color,roughness=.4,metalness=.05)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const shell=paint(0xcbd7e4,.33,.26), ceramic=paint(0xeff4ff,.24,.23), gun=paint(0x344150,.28,.65), seam=paint(0x111a24,.55,.2);
  const mint = new T.MeshBasicMaterial({color:0x76ffe3}), soft=paint(0x7a94a7,.28,.53);
  const glass=new T.MeshPhongMaterial({color:0x08121e,specular:0x3a5065,shininess:52});
  function mesh(g,m,root,x,y,z) {const obj=new T.Mesh(g,m);root.add(obj);obj.position.set(x,y,z);return obj}
  // Normals of a rounded superellipsoid, with no seams at the silhouette.
  const power=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  function oval(w,h,d,r,mat,x,y,z,root=neck) {
    const geo=new T.SphereGeometry(1,76,48);
    const pos=geo.attributes.position,n=geo.attributes.normal;
    const norm=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      pos.setXYZ(i,w*power(a,r),h*power(b,r),d*power(c,r));
      norm.set(power(a,2-r)/w,power(b,2-r)/h,power(c,2-r)/d).normalize();
      n.setXYZ(i,norm.x,norm.y,norm.z);
    }
    return mesh(geo,mat,root,x,y,z);
  }
  function disk(radius,height,mat,x,y,z,parent=neck){
    return mesh(new T.CylinderGeometry(radius,radius,height,64),mat,parent,x,y,z);
  }
  neck.position.y=-.92;
  oval(1.194,1.098,1.005,.79,shell,0,.98,-.057);
  oval(1.197,1.098,1.004,.79,soft,0,.98,.006);
  oval(1.203,1.102,1.013,.79,ceramic,0,.98,.055);
  oval(1.088,.832,.64,.72,gun,0,.923,.585);
  oval(1.063,.806,.64,.72,seam,0,.923,.607);
  oval(1.036,.783,.638,.72,glass,0,.924,.635);
  // Rounded luminous eyes and their reflections on the visor.
  const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128;
  const c=haloCanvas.getContext('2d'),grad=c.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(71,255,214,.57)');grad.addColorStop(.5,'rgba(34,247,212,.18)');grad.addColorStop(1,'rgba(0,235,210,0)');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(haloCanvas);
  for(const k of [-1,1]){
    const eye=oval(.084,.179,.044,.84,mint,k*.39,.966,1.252);
    eye.rotation.y=k*.14;
    const glow=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,opacity:.54,depthWrite:false,blending:T.AdditiveBlending}));
    glow.scale.set(.55,.79,1);glow.position.set(k*.39,.966,1.284);neck.add(glow);
    const ear=new T.Group();neck.add(ear);ear.position.set(k*1.15,.90,-.05);ear.rotation.z=-k*Math.PI/2;
    for(const [radius,length,material,at] of [
      [.436,.165,gun,0],[.416,.086,seam,.1],[.393,.05,mint,.158],[.391,.07,soft,.201],[.362,.103,shell,.265]
    ])disk(radius,length,material,0,at,0,ear);
    oval(.36,.10,.36,1,ceramic,0,.32,0,ear);
    oval(.236,.052,.236,1,gun,0,.404,0,ear);
    oval(.14,.016,.14,1,seam,0,.452,0,ear);
    oval(.057,.01,.057,1,mint,0,.47,0,ear);
  }
  // Upper body remains still while the head rotates about its neck.
  oval(1.52,.6,.74,.94,gun,0,-1.98,-.15,scene);
  oval(1.53,.585,.75,.89,shell,0,-2.02,-.12,scene);
  disk(.58,.12,gun,0,-1.43,0,scene);
  disk(.537,.055,mint,0,-1.358,0,scene);
  disk(.508,.52,seam,0,-1.142,0,scene);
  for(let i=0;i<4;i++) disk(.517,.048,soft,0,-1.32+i*.102,0,scene);
  let before='',size='';
  return (yaw,pitch,roll)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const key=[yaw,pitch,roll].map(a=>a.toFixed(2)).join(',')+w+':'+h;
    if(before===key)return;before=key;
    if(size!==w+':'+h){size=w+':'+h;renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
    const r=Math.PI/180;
    neck.rotation.set(pitch*r,-yaw*r,roll*r,'YXZ');
    renderer.render(scene,cam);
  }
}
// Light-weight projection for Macs with hardware acceleration turned off.
function planarHead(canvas) {
  const c=canvas.getContext('2d');
  return (yaw,pitch,roll)=>{
    const d=Math.min(2,devicePixelRatio);
    canvas.width=canvas.clientWidth*d;canvas.height=canvas.clientHeight*d;
    const s=canvas.height/280;
    c.setTransform(s,0,0,s,canvas.width/2,canvas.height*.45);
    const ellipse=(x,y,w,h,color)=>{c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill()};
    const grad=c.createLinearGradient(-70,-70,30,100);grad.addColorStop(0,'#f3faff');grad.addColorStop(1,'#869bad');
    ellipse(0,153,112,54,grad);ellipse(0,96,43,35,'#355066');
    c.rotate(-roll*Math.PI/180);
    const x=-Math.sin(yaw*Math.PI/180),y=Math.sin(pitch*Math.PI/180);
    for(const v of [-1,1])ellipse(v*89-17*x,0,21,34,'#6bf9df');
    ellipse(0,0,95,87,grad);c.clip();
    c.translate(x*72,y*64);c.scale(1-.32*x*x,1-.27*y*y);
    ellipse(0,0,81,63,'#0b1924');
    for(const v of [-1,1])ellipse(v*29,0,6,14,'#76ffe3');
  };
}
