# SPDX-License-Identifier: GPL-3.0-only
"""Differential tests against the STEP7424 C gesture reference.
No recordings, external interfaces or private settings are needed."""
from pathlib import Path
import sys, os, tempfile, subprocess
from elftools.elf.elffile import ELFFile
ROOT=Path(__file__).resolve().parents[1]
here=ROOT/'firmware/core'
APP=0x23c000
from random import Random
import ctypes as ct,math
from struct import pack
from unicorn import Uc,UC_ARCH_ARM,UC_MODE_THUMB,UC_MODE_MCLASS,UC_PROT_READ,UC_PROT_EXEC
from unicorn.arm_const import (UC_ARM_REG_R0 as R0,UC_ARM_REG_R4 as R4,UC_ARM_REG_SP as SP,
    UC_ARM_REG_LR as LR,UC_ARM_REG_PC as PC,UC_CPU_ARM_CORTEX_M3)
def compare(sy,app,tmp):
    c=tmp/"original.c"
    c.write_text('#include "reference.c"\nuint32_t gesture_test_word;\n')
    so=tmp/("original.dylib" if sys.platform=='darwin' else 'original.so')
    shared=['-dynamiclib'] if sys.platform=='darwin' else ['-shared','-fPIC']
    subprocess.run([os.environ.get('CC','cc'),'-O2','-fwrapv','-DGESTURE_TEST','-I'+str(here),*shared,'-o',str(so),str(c)],check=True)
    lib=ct.CDLL(str(so))
    original=lib.motion_step
    original.argtypes=(ct.c_void_p,ct.c_uint32,ct.c_void_p,ct.c_uint32)
    original.restype=ct.c_uint8
    word=ct.c_uint32.in_dll(lib,'gesture_test_word')
    u=Uc(UC_ARCH_ARM,UC_MODE_THUMB|UC_MODE_MCLASS)
    u.ctl_set_cpu_model(UC_CPU_ARM_CORTEX_M3)
    u.mem_map(APP,0x42000,UC_PROT_READ|UC_PROT_EXEC)
    u.mem_write(APP,app)
    u.mem_protect(0x277000,4096,7)
    mem=0x60000000
    u.mem_map(mem,0x4000)
    src=mem+2048
    st=mem+512
    top=mem+0x4000
    end=mem+0x2000
    rng=Random(7419)
    counter=0
    results={}
    marker=b'\xcc'*8
    def test(state,now,frame,setting,offset=0):
        nonlocal counter
        counter+=1
        word.value=setting
        u.mem_write(0x27dc28,pack('<I',word.value))
        ptr=src+offset if frame!=None else 0
        n=len(frame) if frame!=None else 9
        if frame:u.mem_write(ptr,frame)
        u.mem_write(st-8,marker+state+marker)
        buf=ct.create_string_buffer(state,36)
        want=original(buf,now,frame,n)
        for reg,v in enumerate([st,now,ptr,n]):u.reg_write(R0+reg,v&0xffffffff)
        for j in range(8):u.reg_write(R4+j,0x8880+j)
        u.reg_write(SP,top);u.reg_write(LR,end|1)
        u.emu_start(sy['motion_step'],end,count=2000)
        actual=u.reg_read(R0)
        got=bytes(u.mem_read(st-8,52))
        assert u.reg_read(PC)==end and u.reg_read(SP)==top
        assert all(u.reg_read(R4+j)==0x8880+j for j in range(8))
        assert actual==want and got==marker+buf.raw+marker,(counter,frame,hex(setting),now,state.hex(),want,actual,buf.raw.hex(),got[8:-8].hex())
        results[actual]=results.get(actual,0)+1
        return buf.raw
    def pose(v):return pack('<4h',*v)
    def state(t,elapsed,side,phase,ref=(10000,0,0,0),probe=(10000,0,0,0),good=1):
        return pack('<II',t&0xffffffff,(t-elapsed)&0xffffffff)+pose(ref)+pose(probe)+bytes([phase,side,side,13])+rng.randbytes(6)+bytes([good,19])
    def frame(v):return b'\x33'+pose(v)
    def tilt(a,x=0,y=0):
        f=math.radians(a/2)
        return frame([round(10000*math.cos(f)),x,y,round(10000*math.sin(f))])
    for bits in range(1024):
        for a in (8,11,17,22,29,34,41):
            test(state(400,500,1,3),426,tilt(a),bits<<12,bits%4)
    for side in (0,1):
        for phase in (0,1,2,3,4,6,7,8):
            base=state(0xffffffea,250,side,phase)
            for f in (None,b'',b'\x33'*8,b'\x33'*10,b'\x34'+bytes(8),b'\x33'+bytes(8),frame([-32768]*4),frame([-32768,0,0,0])):
                test(base,4,f,0x104000)
            for dt in (0,1,26,80,178,180,181,2147483648):
                for a in (0,1.5,3,4.95,5,5.05,7,7.5,12,15,15.05,45,180,-5,-12,-15,-15.05):
                    test(base,0xffffffea+dt,tilt(a),0x104000)
    def random_pose():
        a=[rng.gauss(0,1) for _ in range(4)]
        k=rng.randrange(8990,10900)/math.hypot(*a)
        return [round(v*k) for v in a]
    for i in range(20000):
        phase=rng.choice((0,1,2,3,3,3,4,6,7,8))
        ref=random_pose();q=random_pose()
        if i%3:
            q=[x+rng.randint(-900,900) for x in ref]
        if i%7==0:
            ref=[0,7071,-7071,0]
            t=rng.uniform(-23,23)*math.pi/360
            q=[round(7071*x) for x in (math.sin(t),math.cos(t),-math.cos(t),math.sin(t))]
        tick=rng.getrandbits(32)
        a=state(tick,rng.randrange(860),i%2,phase,ref,random_pose(),int(i%35!=0))
        if i%31==0:a=a[:26]+bytes([1-a[25]])+a[27:]
        test(a,tick+rng.randrange(195),frame(q),rng.getrandbits(32),i%4)
    assert set(results)=={0,1,2,4,6},results
    print("PASS",counter,"C versus Thumb pose comparisons, 1,024 settings words, both sides, reference drift, all actions, wrap, invalid and unaligned samples. All 36 state bytes and saved registers match.",dict(sorted(results.items())))
def standalone(folder):
    # Link the two pure routines into a virtual address space. No OEM
    # sections, controller, audio or Bluetooth code is loaded or executed.
    subprocess.run([str(ROOT/'scripts/arm-objects.sh')],check=True)
    layout=folder/'mock.ld'
    layout.write_text("SECTIONS { .text 0x23c000 : { *(.text.motion_step) *(.text.upnote) } diag = 0x277000; }")
    obj=ROOT/'build/arm'
    out=folder/'model.elf'
    subprocess.run([sys.executable,'-m','ziglang','ld.lld','--gc-sections',
                    '-T',str(layout),'-e','motion_step',str(obj/'motion.o'),
                    str(obj/'route.o'),'-o',str(out)],check=True)
    with out.open('rb') as f:
        elf=ELFFile(f)
        code=elf.get_section_by_name('.text')
        assert code['sh_addr']==APP and code.data_size < 2048
        sym={s.name:s['st_value'] for s in elf.get_section_by_name('.symtab').iter_symbols()}
        assert 'bound' not in sym and sym['diag']==0x277000
        compare(sym,code.data(),folder)

if __name__=='__main__':
    if not __debug__:raise SystemExit('Enable assertions to run this test')
    with tempfile.TemporaryDirectory() as d:standalone(Path(d))
