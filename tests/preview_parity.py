# SPDX-License-Identifier: GPL-3.0-only
"""Compare the JavaScript preview with STEP7424 using synthetic paths."""
WORD=0xaa246000
from gait import oracle,pose,route,ct
from pathlib import Path
import sys,struct,subprocess,json,tempfile
from math import pi,sin

PREVIEW = '''
const assert=require('assert/strict');
require(process.argv[1]);
for(const [side,rows] of JSON.parse(require('fs').readFileSync(0,'utf8'))){
 const d=new NodsDetector('STEP7424');
 for(const [t,q,p,e,began,ref,probe,peak] of rows){
   const s=d.step(t,q,side,20,26,20);
   assert.equal(s.event,e===6?5:e);
   assert.equal(s.phase,p===6?5:p);
   assert.equal(d.began,began);
   assert.deepEqual(d.ref,ref);
   if(p===1 || p===2)assert.equal(d.maximum,peak);
   else assert.deepEqual(d.probe,probe);
 }
}
'''
def simulate(fn,side,rows):
    st=ct.create_string_buffer(36);st[25]=side
    out=[]
    for ms,q in rows:
        ev=fn(st,ms,q,9)
        raw=st.raw
        out.append([ms,struct.unpack_from('<4h',q,1),raw[24],ev,struct.unpack_from('<I',raw,4)[0],
                     struct.unpack_from('<4h',raw,8),struct.unpack_from('<4h',raw,16),struct.unpack_from('<I',raw,16)[0]])
    return side,out
def verify_preview(js):
    with tempfile.TemporaryDirectory() as d:
        fn=oracle(d,WORD)
        cases=[]
        for side in (0,1):
            for target in (-180,-70,-31,-18,15,35,70,180):
                seq=[(ms+2050,q) for ms,q in route(target,.68,4.5,1.2,1.4,side=side,wait=2.3)]
                start=seq[-1][0]+26
                for j in range(640):
                    a,b=((64,0),(-71,0),(0,24),(0,-24),(77,0),(0,25),(0,-25),(24,0))[j//80]
                    k=sin(pi*min(1,(j%80)/(18 if j<320 else 55)))
                    p=pose(target+4.5*sin(j*.2)+a*k,3.95*sin(j*.4)+b*k,side,4*sin(j*.23))
                    if j%2:p=struct.pack('<B4h',51,*[-v for v in struct.unpack_from('<4h',p,1)])
                    seq.append((start+26*j,p))
                cases.append(simulate(fn,side,seq))
        subprocess.run(['node','-e',PREVIEW,str(Path(js).resolve())],input=json.dumps(cases),text=True,check=True)
        print('PASS JavaScript and C agree after every frame, including phases, events, onset time, reference, idle filter and peak.',len(cases),'runs',sum(len(b) for _,b in cases),'frames')
if __name__=='__main__':verify_preview(Path(__file__).resolve().parents[1]/'app/ui/detector.js')
