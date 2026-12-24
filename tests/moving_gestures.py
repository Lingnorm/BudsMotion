# SPDX-License-Identifier: GPL-3.0-only
"""Optional sensitivity study with gestures *during* ongoing synthetic
walking. Uses the reference pose math, not media, earbud or radio functions.
The sway amplitude is the peak horizontal oscillation, in degrees.
Each cell tests all four movements independently after two seconds.
A missed response is not counted as the opposite command."""
from gait import *
from collections import Counter

def trial(f,tgt,dur,amp,hz,off,act,interval,side=0,origin=0,dt=26,pa=1.8,ra=2.5):
    st=ct.create_string_buffer(36);st[25]=side
    mist=[];events=[];lastphase=0
    for ms in range(-1700,int(1000*(dur+interval))+1630,dt):
        t=ms/1000; tau=t-dur-interval
        fwd=(1-cos(min(1,max(t,0)/dur)*pi))/2
        yaw=origin+tgt*fwd
        u=t*hz*2*pi+off
        yaw+=amp*sin(u)
        pitch=pa*sin(2*u+.35)
        roll=ra*sin(u+.5)
        if 0<=tau<=.57:
            k=sin(pi*tau/.57)
            if act=='left': yaw+=32*k
            if act=='right':yaw-=32*k
            if act=='nod':pitch+=24*k
            if act=='up':pitch-=24*k
        if tau<0:lastphase=st.raw[24]
        ev=f(st,ms+1750,pose(yaw,pitch,side,roll),9)
        if ev:(events if tau>0 else mist).append(ev)
    return mist,events,lastphase,st.raw[24]
def test(pa=1.8,ra=2.5):
 with tempfile.TemporaryDirectory() as d:
    path=Path(d)
    f=oracle(path,0xaa246000)
    for amp in (1.5,2.5,3.5,4.5,5.5):
        counts=Counter();den=0
        for side,target,dur,hz,off in product((0,1),(-180,-90,-35,-15,15,35,90,180),(.65,1.8),(.85,1.3,1.75,2.1),(0,1.25,2.5,3.75,5)):
            den+=1
            for name,event in [('left',1),('right',2),('up',6),('nod',4)]:
                m,e,prev,end=trial(f,target,dur,amp,hz,off,name,2,side=side,origin=170,pa=pa,ra=ra)
                counts['before']+=int(bool(m))
                counts['pre_cal']+=int(prev!=3)
                counts[name]+=int(e==[event])
                counts['late']+=int(end!=3)
                counts['wrong']+=int(e not in ([],[event]))
        print(amp,'n',den, dict(counts),flush=True)

        assert counts['before']==counts['wrong']==0
        assert den==640
        assert min(counts['left'],counts['right'])>=600 and min(counts['nod'],counts['up'])>=620,counts
        if amp<=2.5 and pa==1.8:
            assert counts['left']==counts['right']==counts['nod']==den
    print('PASS motion during continuous walking. 12800 simulated gestures at pitch',pa,'and roll',ra,'degrees. No wrong command or double event.')
if __name__=='__main__':
    test()
    test(4.0,4.5)
