/* SPDX-License-Identifier: GPL-3.0-only */
/* STEP7424, derived from WALK7423. No command dispatch, no Bluetooth calls.
   WXYZ, scaled by 10,000. Preserve the controller timestamp and valid offsets. */
#include "motion.h"
#include <stddef.h>
typedef char layout[(sizeof(Motion)==36 && offsetof(Motion,last)==0 && offsetof(Motion,left)==25 && offsetof(Motion,paused_at)==28 &&
                     offsetof(Motion,valid)==34) ? 1 : -1];
enum { CAL, LEFT, RIGHT, READY, NOD, UP=MOTION_LIKE_INTENT, CANCEL_UP, REORIENT };
/* tan(angle/2) in Q32. Shared with the three control sliders. */
#include "presets.h"
/* One aligned snapshot of the stock AVF1 ambient preference word, accessed
   only when testing for the start of a gesture. No writes to stock settings.
   The normal settings handler owns synchronization and persistence. */
static unsigned profile(void){
#if defined(GESTURE_TEST)
    const uint32_t v=gesture_test_word;
#elif defined(__thumb__) && !__STDC_HOSTED__
    const uint32_t v=*(const volatile uint32_t *)(uintptr_t)0x27dc28u;
#else
    const uint32_t v=0x124000u; /* [off,2,2,2] */
#endif
    unsigned l=(v>>16)&7u, r=(v>>13)&7u, tone=(v>>19)&7u;
    unsigned n=25*l+5*r+tone;
    /* Preserve default when enabled, malformed, blank, or initialized by
       the factory (1,1,2). The midpoint 2,2,2 maps to index 60. */
    if ((v&4096u)||l>4||r>4||tone>4||!n||n==32||n>122) return 60;
    unsigned up=(v>>24)-160u;
    return (n-1-(n>32)) | ((up<=10 ? up : 5u)+1u)<<8;
}
#define HOME 262691453u /* 7 degrees */
#define CORNER 3603905474u /* 80 degrees */
#ifndef NEWCAL
#define NEWCAL 451419253u
#endif
#ifndef RETURN_DELTA
#define RETURN_DELTA 101u
#endif
#ifndef REARM_MS
#define REARM_MS 500
#endif
#define ABS __builtin_abs
static unsigned limit(unsigned d,unsigned k){ return ((uint64_t)d*k)>>32; }
/* Scalar and vertical components of q * conjugate(c). The same fixed
   mounting rotation cancels on both the left and the right earpiece. */
static int dot(Pose q,Pose c){
    return q.w*c.w+q.x*c.x+q.y*c.y+q.z*c.z;
}
static int heading(Pose q,Pose c){
    return q.z*c.w-q.w*c.z-q.x*c.y+q.y*c.x;
}
/* Two successive half-sums. Limit updates to neutral poses; the most
   recent input cannot immediately drag the centre through a gesture.
   Align the quaternion hemisphere first (q and -q are the same pose).
   ref and probe share a hemisphere from reset until a turn consumes probe. */
static void smooth(Motion *m,Pose q,int d){
    int16_t sample[4],ref[4],prior[4];
    __builtin_memcpy(sample,&q,8);
    __builtin_memcpy(prior,&m->probe,8);
    __builtin_memcpy(ref,&m->ref,8);
    for(int i=0;i<4;i++){
        int v=d<0?-(int)sample[i]:sample[i];
        ref[i]=((int)ref[i]+prior[i])>>1;
        prior[i]=(v+prior[i])>>1;
    }
    __builtin_memcpy(&m->ref,ref,8);
    __builtin_memcpy(&m->probe,prior,8);
}
uint8_t motion_step(Motion *m,uint32_t now,const uint8_t *p,unsigned len)
{
    unsigned result=0;
    if (!p || len!=9 || p[0]!=0x33) goto malformed;
    #define HALF(i) ((int16_t)(p[i] | (p[(i)+1]<<8)))
    Pose q={HALF(1),HALF(3),HALF(5),HALF(7)};
    #undef HALF
    unsigned n=(unsigned)(q.w*q.w)+(unsigned)(q.x*q.x)+
               (unsigned)(q.y*q.y)+(unsigned)(q.z*q.z);
    if(n<=80000000 || n>=120000000) goto malformed;
    uint32_t dt=now-m->last;
    if (m->valid && !dt) return 0;
    m->last=now;
    if (!m->valid || dt>180 || m->spare[0]!=m->left) goto reset;
    int d=dot(q,m->ref), h=heading(q,m->ref);
    unsigned D=ABS(d), H=ABS(h);
    if (m->phase==REORIENT){
        if (D<60000000 || H>limit(D,NEWCAL)) goto cancel_turn;
        if (now-m->began<REARM_MS) return 0;
        m->phase=READY;
        goto rebase;
    }
    if (m->phase==CAL){
        if (D<60000000 || H>limit(D,112467677u)) goto cancel_turn; /* 3 degrees */
        if (now-m->began<240) return 0;
        m->phase=READY;
        goto rebase;
    }
    /* Body Z in conjugate(ref)*q is the across-head axis. Positive
       pitch is down on the physical left ear, negative on the right.
       Both sides use the same threshold. */
    int pitch=q.z*m->ref.w-q.w*m->ref.z+q.x*m->ref.y-q.y*m->ref.x;
    unsigned P=ABS(pitch);
    /* For conjugate(ref)*q, D² + P² accounts for all but the transverse
       components. sin²(16.46°/2) ~= 21/1024. Use high products throughout. */
    unsigned total=limit(n,dot(m->ref,m->ref));
    int centered=H*12u<=D && P<=D &&
        limit(D,D)+limit(P,P)>=total-((total*21)>>10);
    int down=((pitch^d)>=0)==m->left;
    /* Cancel major reorientation before reading the per-gesture gates.
       Returning a canceled turn never queues a delayed key. The existing
       calibration phase restarts on movement and adopts the new direction. */
    if(D<60000000 || H>limit(D,CORNER)) goto cancel_turn;
    unsigned projected=H/(D>=60000000 ? (D>>10) : 1u);
    if(m->phase==READY){
        unsigned both=profile();
        unsigned preset=both&255u, up=both>>8;
        if(H>limit(D,turn_q[preset%11])){
            /* Avoid a skip from shoulder tilt carrying a little yaw. */
            if(limit(D,D)+limit(H,H)<total-((total*21)>>10)) goto cancel_turn;
            /* The drift probe is dormant until the next rebase. Use its
               first word only while turning for the maximum yaw tangent. */
            m->began=now;
            m->phase=(h^d)<0?RIGHT:LEFT;
            __builtin_memcpy(&m->probe,&projected,4);
        } else if (H<P && H*12u<=D && P>limit(D,down?nod_q[preset/11]:up_q[up?up-1:5])){
            m->phase=down?NOD:centered?UP:CANCEL_UP;
            m->began=now;
        } else if(H<=limit(D,turn_q[3]) && P<=limit(D,HOME)) {
            /* Idle updates only. A held change beyond this region restarts
               calibration, including a different standing pitch. */
            if(now-m->began>=225){
                smooth(m,q,d);
                m->began=now;
            }
        } else if(now-m->began>=800) goto cancel_turn;
        return 0;
    }
    if(m->phase>=NOD){
        unsigned elapsed=now-m->began;
        if(elapsed>=1000) goto cancel_turn;
        /* Wait for both axes, but cancel if the user holds a new pitch. */
        if(m->phase==NOD){
            if(H>limit(D,451419253u)) goto check_age;
        } else if(!centered || (down && P*23u>D)){
            m->phase=CANCEL_UP;
        }
        if(P*23u>D || H>limit(D,HOME)) return 0;
check_age:
        if(elapsed<80 && m->phase==NOD) {
            /* A short dip before yaw must not reset the heading. */
            m->phase=READY; m->began=now;
            return 0;
        }
        if(elapsed>=80 && elapsed<=750 && H<=limit(D,HOME) &&
           (m->phase==UP || m->phase==NOD))
            result=m->phase;
        goto reset;
    }
    /* [80,800) ms for ordinary turns. Check time before home. */
    if(now-m->began>=800) goto cancel_turn;
    unsigned peak;
    __builtin_memcpy(&peak,&m->probe,4);
    /* tan(30 degrees)*1024 is 591.2. A wide excursion needs a
       return within half a second, even after passing below 60 degrees. */
    if(peak>591 && now-m->began>500) goto cancel_turn;
    if(projected>peak) {__builtin_memcpy(&m->probe,&projected,4);return 0;}
    if(peak-projected<RETURN_DELTA) return 0;
    if(H>limit(D,HOME)) return 0;
    if(now-m->began<80) goto reset;
    result=m->phase;
    goto reset;
cancel_turn:
    m->phase=REORIENT;
    goto rebase;
reset:
    m->phase=CAL;
    m->spare[0]=m->left;
rebase:
    m->valid=1;
    m->began=now;
    m->ref=m->probe=q;
    return result;
malformed:
    m->valid=0;
    return 0;
}
