# SPDX-License-Identifier: GPL-3.0-only
"""Offline synthetic walking. No physical inputs, audio, or radio. The
C oracle is tested separately against the linked Cortex-M3 code."""
from pathlib import Path
from math import pi,cos,sin,radians,atan2,degrees
from itertools import product
import os
import ctypes as ct, subprocess,struct,tempfile,sys
here=Path(__file__).resolve().parents[1]/'firmware/core'
def pose(yaw,pitch=0,side=0,roll=0):
    a=radians(yaw)/2; b=radians(pitch)/2*(1 if side else -1)
    x=radians(90+roll)/2
    q=(cos(a+b)*cos(x),cos(a-b)*sin(x),sin(a-b)*sin(x),sin(a+b)*cos(x))
    return struct.pack('<B4h',0x33,*(round(v*10000) for v in q))
def route(target,seconds,amp,hz,offset=0,side=0,dt=26,wait=2.0,origin=0):
    # Tilt centre and walking pace independent of the corner. Phase is
    # continuous across entry, turn and settling. No intentional gesture.
    for ms in range(-1040,int(1000*(seconds+wait))+dt,dt):
        t=ms/1000
        f=min(1,max(t,0)/seconds)
        path=target*(1-cos(f*pi))/2
        u=t*hz*(2*pi)+offset
        ease=max(0,min(1,(t+.65)*4))
        yaw=origin+path+amp*sin(u)*ease
        pitch=1.9*sin(2*u+.55)*ease
        roll=2.8*sin(u+.4)*ease
        yield ms,pose(yaw,pitch,side,roll)
def load_reference(temp,word=0x104000):
    c=Path(temp)/'test.c'
    c.write_text('#include "reference.c"\nuint32_t gesture_test_word='+hex(word)+';\n')
    so=Path(temp)/('test.dylib' if sys.platform=='darwin' else 'test.so')
    shared=['-dynamiclib'] if sys.platform=='darwin' else ['-shared','-fPIC']
    subprocess.run([os.environ.get('CC','cc'),'-O2','-fwrapv','-DGESTURE_TEST','-I'+str(here),*shared,'-o',str(so),str(c)],check=True)
    lib=ct.CDLL(str(so)); fun=lib.motion_step
    fun.argtypes=(ct.c_void_p,ct.c_uint32,ct.c_void_p,ct.c_uint32)
    fun.restype=ct.c_uint8
    return lib

def oracle(temp,word=0x104000):
    return load_reference(temp, word).motion_step

def run(f,path,side=0):
    st=ct.create_string_buffer(36)
    st[25]=side
    ev=[];hist=[]
    for ms,q in path:
        act=f(st,ms+2000,q,9)
        if act:ev.append((ms,act))
        hist.append((ms,st.raw[24]))
    return ev,hist
def validate_routes(word=0x104000):
    with tempfile.TemporaryDirectory() as folder:
        f=oracle(folder,word)
        worst=0; total=0; count=0; errors=[]; unready=[]; maximum=None
        for side,amp,target,dur,hz,off in product((0,1),(0,1.5,2.5,3.5,4.5,5.5),(15,25,35,45,60,75,90,135,180),(.32,.8,1.5,2.6,4.2),(.8,1,1.3,1.7,2.05),(0,1.5,3,4.5)):
            direction=target if not side else -target
            variant=dict(side=side,dt=(26 if not side else (20,25,31,40)[int(off/1.5)]),origin=175 if side else 0)
            trial=(direction,dur,amp,hz,off)
            ev,h=run(f,route(*trial,**variant,wait=3.2),side)
            total+=1
            if ev:errors.append((trial,ev))
            if h[-1][1]!=3:unready.append((trial,h[-1]))
            lag=max([ms for ms,p in h if p!=3]+[-1000])+variant['dt']-round(dur*1000)
            if lag>worst:worst,maximum=lag,trial
            count+=lag<=2000
        print('Oracle walk paths',total,'errors',len(errors),'unready',len(unready),'ready within 2s',count,'maximum final re-arm ms',worst,maximum)
        assert total==10800 and not errors and not unready and worst<=2000,(errors[:5],unready[:5])
        print('PASS synthetic gait, 15-180 degrees, both main ears, 5 turn lengths, 5 gait frequencies, 4 phases, swing up to 5.5 degrees, 20-40 ms frame intervals, no standalone actions.')

if __name__=='__main__':
    validate_routes()
    validate_routes(0xaa246000)
