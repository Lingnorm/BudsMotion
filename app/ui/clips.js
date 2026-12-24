// SPDX-License-Identifier: GPL-3.0-only
// Deterministic synthetic WXYZ examples. No headset capture is included.
// Yaw rotates around world Z, pitch around the ear axis. Opposite sides
// use opposite pitch signs. The sample rate is 40 Hz for the preview.
(() => {
  'use strict';
  function sequence(side, parts, walking=false) {
    const rows=[];
    let heading=0;
    const frame=(y=0,p=0,r=0)=>{
      const t=rows.length*25;
      if(walking){
        const phase=2*Math.PI*1.15*t/1000;
        y+=3.2*Math.sin(phase);
        p+=2.6*Math.sin(2*phase+.4);
        r+=3.0*Math.sin(phase+.5);
      }
      const a=(heading+y)*Math.PI/360;
      const b=p*(side?1:-1)*Math.PI/360;
      const x=(90+r)*Math.PI/360;
      const q=[Math.cos(a+b)*Math.cos(x),Math.cos(a-b)*Math.sin(x),
        Math.sin(a-b)*Math.sin(x),Math.sin(a+b)*Math.cos(x)];
      rows.push([t,...q.map(v=>Math.round(10000*v))]);
    };
    const still=n=>{ for(let i=0;i<n;i++)frame(); };
    still(walking?68:35);
    for(const [kind,peak,frames=24,hold=0] of parts){
      if(kind==='corner'){
        for(let i=1;i<=frames;i++)frame(peak*(1-Math.cos(Math.PI*i/frames))/2);
        heading+=peak;
        still(96);
        continue;
      }
      const put=k=>frame(kind==='yaw'?k:0,kind==='pitch'?k:0,kind==='roll'?k:0);
      for(let i=1;i<=frames;i++){
        put(peak*Math.sin(i*Math.PI/frames));
        if(i===frames/2)for(let j=0;j<hold;j++)put(peak);
      }
      still(36);
    }
    return [side,rows];
  }
  globalThis.clips=[
    sequence(0,[['pitch',14],['pitch',17]]),
    sequence(1,[['yaw',29],['yaw',34],['yaw',-31],['yaw',-36]]),
    sequence(0,[['pitch',15],['pitch',19],['pitch',17]]),
    sequence(0,[['pitch',25,24,112]]),
    sequence(1,[['roll',23],['roll',-24],['roll',28],['roll',-21]]),
    sequence(0,[['yaw',35],['yaw',-33],['pitch',25],['pitch',24],['pitch',-27]]),
    sequence(1,[['yaw',64,18],['yaw',-71,18],['pitch',26],['pitch',26],
      ['pitch',-26],['corner',90,52],['yaw',34],['yaw',-33]],true)
  ];
})();
