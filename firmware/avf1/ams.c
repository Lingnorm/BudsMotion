/* SPDX-License-Identifier: GPL-3.0-only */
/* AVF1 local accessory. One predetermined command, no external command interface.
 * App refresh only queues work after an eligible pose. GATT runs on the BT thread.
 * The six-byte slot names an LE advertiser. It is not a pairing key. */
#include <stdint.h>
#include <stddef.h>
// These two placeholders are replaced together for each locally created image.
#define LE_ID_SLOT 'B','M','L','E','I','D'
typedef uint8_t U;
typedef uint16_t H;
typedef uint32_t W;
typedef unsigned I;
#define P(x) ((volatile U *)(uintptr_t)(x))
#define B(x) (*P(x))
#define S(x) (*(volatile H *)(uintptr_t)(x))
#define D(x) (*(volatile W *)(uintptr_t)(x))
#define FN(x,t) ((t)(uintptr_t)((x)+1u))
extern void change_mode(I,I);
extern W read_tick(void);
extern I submit(void(*)(I,I),I,I),start_timer(I,I,I,void(*)(I)),advertise(I,I,const U*),stock_event(I,const U*);
#define MODE(v) change_mode(v,32)
#define TIME() read_tick()
#define AD P(0x27abb8)
#define SLOT P(0x3c7d8c)
#define GET(p,i) (*(const H *)((p)+(i)))
extern volatile U ctl[];
enum { IDLE, START, OPEN, SERVICE, CHARACTERISTIC, DESCRIPTOR, SUBSCRIBE, READY, LIKE, HALT, WAIT, INFO, UPDATES, PLAYER, VERIFY, CONFIRMED };
typedef union {
 struct {H n,pad;U uuid[16];H first,last;} range;
 struct {H handle,zero,n;U auth,val[2];} put;
 W align;
} Args;
typedef struct {
 W when;
 H link,lo,hi,end,last,value,config;
 U phase,requested,allowed,reason; H gen;
 Args a;
 W origin; H route,update,upper; U play,label;
} Session;
volatile Session t;
/* Retained across a link loss. No IDs, addresses, handles, content, or
 * persistent writes. Only the normal local 0x28 dispatcher reads it. */
typedef struct {
    U windows,joined,stage,problem;
    U status,notices,list,lifts;
    U attempts,acks,drops,props;
    U binding,at_lift,retries,timer;
    U play,verify,raised,peak;
} Trace;
volatile Trace diag;
_Static_assert(sizeof(Trace)==20 && sizeof(Session)==60 && offsetof(Session,phase)==18, "status bytes");

_Static_assert(sizeof(Args)==24 && offsetof(Args,put.val)==7 && offsetof(Args,range.first)==20,"param");
static const U bd[6]={LE_ID_SLOT};
static const U solicit[28] __attribute__((section(".localconst")))={17,0x15,0xdc,0xf8,0x55,0xad,0x02,0xc5,0xf4,0x8e,0x3a,0x43,0x36,0x0f,0x2b,0x50,0xd3,0x89,9,9,'B','M','7','4','X','X','X','X'};
static const U remote[16] __attribute__((section(".bt_extra_const")))={0xc2,0x51,0xca,0xf7,0x56,0x0e,0xdf,0xb8,0x8a,0x4a,0xb1,0x57,0xd8,0x81,0x3c,0x9b};
#define EXTRA __attribute__((section(".bt_extra"),noinline))
static EXTRA int same(const volatile U *a,const volatile U *b,I count){
    do{if(*a++!=*b++)return 0;}while(--count);
    return 1;
}
static EXTRA int owned(void){
    I id=AD[24];
    if(id<2||id>5)return 0;
    volatile U *p=P(0x3c7cc0+(id-2)*48);
    return p[4]==id && p[44]==5 && same(p+6,bd,6);
}
static void stop(void){
    if(AD[4]==3 && owned())MODE(0);
}
static void expire(I id){
    if(id!=100)return;
    diag.timer=0;
    if(t.phase==OPEN)t.phase=WAIT;
    else if(t.phase==START)t.phase=HALT;
    stop();
}
void ad_complete(I mode,I enabled,I failed){
    if(mode!=5||!enabled||!t.phase)return;
    if(!owned()){
        if(!AD[24]||AD[24]==255)AD[4]=AD[24]=0;
        t.phase=HALT;
        return;
    }
    if(!failed && t.phase==START){
        U d[132] __attribute__((aligned(4)))={0};
        d[0]=0x1a;d[100]=28;
        for(I j=0;j<28;j++)d[101+j]=solicit[j];
        if(!advertise(AD[24],0x8002,d)){
            diag.windows++;t.phase=OPEN;return;
        }
    }
    AD[4]=4;t.phase=HALT;
}
/* Both normal slots and both media transports are rechecked. */
extern I bound(I link);

/* Numeric playback only. No track, queue, name, artist, or device identity
 * leaves either endpoint. Drop the timeline on malformed or paused input. */
static const U entity[16] __attribute__((section(".bt_extra_const")))={0x02,0xc1,0x96,0xba,0x92,0xbb,0x0c,0x9a,0x1f,0x41,0x8d,0x80,0xce,0xab,0x7c,0x2f};
static EXTRA void update_time(const U *q,I n){
    t.play=0;
    diag.play=1;
    if(n<8 || q[0]!=0 || q[1]!=1 || q[2]!=0)return;
    diag.play=2;
    if(q[3]!='1'||q[4]!=','||q[5]!='1')return;
    I j=6;
    if(q[j]=='.'){
        if(++j==n||q[j]!='0')return;
        while(j<n && q[j]=='0')j++;
    }
    if(j>=n || q[j++]!=',' || j==n)return;
    W sec=0;
    if((I)(q[j]-'0')>9)return;
    do {
        sec=sec*10+q[j++]-'0';
        if(sec>=86400u)return;
    }while(j<n && (I)(q[j]-'0')<=9);
    W elapsed=sec*1000;
    if(j<n){
        if(q[j++]!='.'||j==n)return;
        W scale=100;
        for(;j<n;j++){
            I digit=q[j]-'0';
            if(digit>9)return;
            elapsed+=scale*digit;
            scale/=10;
        }
    }
    t.origin=TIME()-elapsed;
    t.play=1;
    diag.play=3;
}
extern volatile U* get_controller(I id);
extern volatile U* ticket(volatile U*);
extern I form_status(const W*,W*);
extern void send_status(I,I,I,W),release_ticket(volatile U*,I);
static EXTRA void ask_position(void){
    volatile U *c=get_controller((U)t.route);
    diag.verify=1;
    if(!c || c[0]!=3 || c[3]!=1)goto abort;
    volatile U *b=ticket(c);
    if(!b)goto abort;
    t.label=b[1];
    W buf=0,cmd=0x430;
    if(form_status(&cmd,&buf)!=4||!buf){
        release_ticket(c,t.label);goto abort;
    }
    diag.verify=2;
    send_status(c[1],t.label,1,buf);
    return;
abort:t.phase=HALT;
}
/* The stock handler checked vendor opcode and company code, and processes
 * the same response unmodified after this observer. Only an outstanding
 * GET_PLAY_STATUS on the active handle and transaction label is relevant. */
EXTRA void observe(const U* msg,const U *controller,I label){
    if(t.phase!=VERIFY || t.requested!=2 || label!=t.label ||
       controller[2]!=(U)t.route || !msg || GET(msg,12)!=13)return;
    const U *p=*(const U*const*)(msg+8);
    if(!p||p[0]!=0x30||p[1]||p[2]||p[3]!=9)return;
    W ms=((W)p[8]<<24)|((W)p[9]<<16)|((W)p[10]<<8)|p[11];
    W now=TIME();
    diag.verify=3;
    if(msg[0]==12 && controller[0]==3 && controller[3]==1 && p[12]==1 && t.play &&
       now-t.when<=750 && ms>=3000 && ms<86400000u){
        diag.verify=4;
        if(now-t.origin-ms+1100u<=2200u){
            t.phase=CONFIRMED;diag.verify=5;
        }
    }
    if(t.phase==VERIFY)t.phase=READY;
    t.requested=0;
}
static EXTRA void issue(I phase,I stamp){
    if(t.phase!=phase || t.requested!=1 || t.gen!=(H)stamp)return;
    diag.stage=phase;
    I pair=bound(t.link),gate=(U)pair;
    diag.binding=gate;
    pair>>=8;
    if(phase==SERVICE && pair && !t.route)t.route=pair;
    if((gate!=1 && gate!=3) || pair!=t.route || TIME()-stamp>160 ||
       ((phase==LIKE||phase==VERIFY)&&(!t.allowed||!t.play||TIME()-t.when>800))){
        if(phase==SERVICE && !t.reason){
            t.reason=1;diag.retries++;
            t.gen=(H)TIME();t.requested=0;return;
        }
        diag.problem=1;goto bad;
    }
    I kind,fn;
    t.requested=2;
    if(phase==VERIFY){ask_position();return;}
    if(phase<=DESCRIPTOR || phase==INFO){
        fn=0x1a6e0;kind=phase==SERVICE?2:phase==INFO?5:phase;
        t.a.range.n=phase==SERVICE?16:0;
        t.a.range.first=t.lo;t.a.range.last=t.hi;t.last=0;
        for(I i=0;i<16;i++)t.a.range.uuid[i]=phase==SERVICE?solicit[2+i]:0;
    }else{
        fn=0x1a914;kind=2;
        t.a.put.handle=phase==LIKE?t.value:phase==PLAYER?t.update:t.config;
        t.a.put.n=phase==LIKE?1:2;
        t.a.put.zero=0;t.a.put.auth=1;
        t.a.put.val[0]=phase==LIKE?11:phase==PLAYER?0:1;
        t.a.put.val[1]=phase==PLAYER;
    }
    if(phase==LIKE)diag.attempts++;
    U code=FN(fn,U(*)(H,U,const volatile Args*))(t.link,kind,&t.a);
    if(!code)return;
    diag.status=code;diag.problem=2;
bad:t.phase=HALT;
}
void media_tick(I lift){
    I phase=t.phase;
    if(lift){diag.lifts++;diag.at_lift=phase;}
    if(phase==IDLE || (phase==WAIT && lift)){
        if(diag.timer||B(0x27c750)!=2||B(0x27ab40)||AD[4]||AD[24]||D(SLOT)||D(SLOT+16)||B(0x3c7d8a)!=4)return;
        t.phase=HALT;
        if(start_timer(100,0,15000,expire))return;
        diag.timer=1;
        for(I i=0;i<6;i++)AD[5+i]=bd[i];
        S(0x27abb8+12)=182;
        t.phase=START;
        MODE(1);
        if(AD[4]!=2)t.phase=HALT;
        return;
    }
    if(phase<SERVICE||phase==HALT||phase==WAIT||phase==LIKE)return;
    if(phase==VERIFY){
        if(TIME()-t.when>800){t.phase=HALT;diag.verify=6;}
        return;
    }
    if(t.requested)return;
    if(phase==SERVICE){
        stop();
        if((H)(TIME()-t.gen)<1200)return;
    }
    if(phase==INFO && !t.allowed)return;
    if(phase==READY && (!lift||!t.allowed||!t.play))return;
    W now=TIME();
    if(phase==READY){
        if(now-t.when<5000)return;
        t.when=now;phase=t.phase=VERIFY;
    }else if(phase==CONFIRMED){
        if(now-t.when>800||!t.play||!t.allowed){t.phase=READY;return;}
        phase=t.phase=LIKE;
    }
    t.gen=(H)now;
    t.requested=1;
    if(submit(issue,phase,now)){diag.problem=3;t.phase=HALT;}
}
static EXTRA int match(const U *p,const U *id){
    return GET(p,0)==16 && same(p+4,id,16);
}
static void result(I phase,const U *p){
    if(phase==SERVICE){
        H lo=GET(p,24),hi=GET(p,26);
        if(!match(p+4,solicit+2)||!lo||lo>=hi||t.end)goto bad;
        t.lo=lo;t.hi=t.end=hi;
    }else if(phase==CHARACTERISTIC){
        H d=GET(p,8),v=GET(p,6);
        if(d<=t.last||d>=v||v>t.end||d<=t.lo)goto bad;
        if(t.value&&t.last==t.value)t.hi=d-1;
        if(t.update&&t.last==t.update)t.upper=d-1;
        t.last=v;
        if(match(p+12,remote)){
            diag.props=p[4];
            if(t.value)goto bad;
            t.value=v;
        }else if(match(p+12,entity)){
            if(t.update)goto bad;
            t.update=v;t.upper=t.end;
        }else return;
        if(v>=t.end||(p[4]&24)!=24)goto bad;
    }else{
        H h=GET(p,24);
        if(h<t.lo||h>t.hi||h<=t.last)goto bad;
        t.last=h;
        if(GET(p,4)!=2||GET(p,8)!=0x2902)return;
        if(t.config)goto bad;
        t.config=h;
    }
    return;
bad:diag.problem=4;t.phase=HALT;
}
static void progress(I event,const U *p){
    I phase=t.phase,op=p[2];
    if(event==1 && op==6){
        if(phase<SUBSCRIBE || (phase==SUBSCRIBE && t.requested!=2))return;
        I n=GET(p,6),h=GET(p,4);
        const U *q=*(const U *const *)(p+12);
        if(h!=t.value&&h!=t.update)return;
        if(phase==VERIFY||phase==CONFIRMED||(phase==LIKE&&t.requested==1)){
            t.requested=0;t.phase=READY;
        }
        I valid=p[3]==0x8d && n<=40 && (uintptr_t)q>=0x200000u && (uintptr_t)q<=0x400000u-n;
        if(h==t.update){
            if(phase==PLAYER||phase==READY||phase==VERIFY||phase==CONFIRMED||phase==LIKE)
                update_time(q,valid?n:0);
            return;
        }
        diag.notices++;diag.status=p[3];diag.list=0;
        t.allowed=0;
        if(!valid)return;
        I mask=0;
        for(I i=0;i<n;i++){
            I k=q[i];
            if(k>=14 || (mask&(1u<<k)))return;
            mask|=1u<<k;
        }
        /* A compatibility check only. The list does not identify an app. */
        t.allowed=mask==3711u || mask==15999u;
        diag.list=t.allowed?1:mask&2048?2:3;
        return;
    }
    if(t.requested!=2||phase==VERIFY)return;
    I next=phase+1;
    if(phase<=DESCRIPTOR||phase==INFO){
        if(op!=(phase==SERVICE?2:phase==INFO?5:phase))goto bad;
        if(event==2){result(phase,p);return;}
        if(event!=3||p[3])goto bad;
        if(phase==CHARACTERISTIC){
            if(!t.value||!t.update||t.upper<=t.update)goto bad;
            t.lo=t.value+1;
        }else if(phase==SERVICE?!t.end:!t.config)goto bad;
        if(t.hi<t.lo)goto bad;
    }else{
        if(event!=1||op!=3||p[3]||GET(p,4)!=t.a.put.handle)goto bad;
        if(phase==SUBSCRIBE){
            t.lo=t.update+1;t.hi=t.upper;t.config=0;next=INFO;
        }else if(phase==PLAYER)next=READY;
        else if(phase==LIKE){diag.acks++;next=READY;}
    }
    t.phase=next;
    t.requested=0;
    return;
bad:diag.problem=5;diag.status=p[3];t.phase=HALT;
}
I gatt_event(I event,const U *p){
    if(p && t.phase>=OPEN){
        if(!event){
            if(p[14]==2){
                if(t.phase==OPEN&&p[8]){
                    diag.joined++;diag.problem=0;
                    t.gen=(H)TIME();
                    t.link=GET(p,6);t.lo=1;t.hi=65535;t.phase=SERVICE;
                }else if(!p[8] && GET(p,6)==t.link){
                    diag.drops++;
                    for(I i=0;i<sizeof(t);i++)((volatile U*)&t)[i]=0;
                }else {diag.problem=6;t.phase=HALT;}
            }
        }else if(GET(p,0)==t.link && t.link && t.phase!=HALT){
            if(event==5){diag.problem=7;t.phase=HALT;}
            else if(event<=3)progress(event,p);
        }
    }
    return stock_event(event,p);
}
