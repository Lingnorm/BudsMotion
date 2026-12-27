/* SPDX-License-Identifier: GPL-3.0-only */
/* Isolated Thumb codec for the 45 AVF1 tables. No I/O or device bindings.
   r7 keeps the original count. Plain mode uses r5 as an address.
   Compressed r5 holds remaining rows, resume offset and current
   offset (6,13,13 bits). No additional persistent state or allocation.
   r6 is zero on the plain path and the previous nonzero key otherwise. */
.syntax unified
.thumb
#ifdef EXTRA_VALUES
#define DELTA_BIAS (32+4*(11+EXTRA_VALUES)-10)
#else
#define DELTA_BIAS 70
#endif
.section .text.unpack,"ax",%progbits
.global select_stream,next_row
.thumb_func
select_stream:
    mov r5,r6
    movs r4,#0
    ldr r0,=catalog
    ldr r1,=origin
1:  ldr r2,[r0],#4
    cbz r2,plain
    ubfx r3,r2,#0,#11
    add r3,r1,r3,lsl #2
    cmp r3,r6
    bne 1b
    ubfx r3,r2,#11,#7
    cmp r3,r7
    bne 1b
    lsrs r5,r2,#18
    bx lr
plain:
    movs r6,#0
    bx lr
.thumb_func
next_row:
    cbnz r6,compressed
    ldr r0,[r5]
    cmn r0,#256
    beq 4f
    cmp r0,#0
    blt 5f
4:  ldr r1,[r5,#4]
5:  adds r5,#8
    bx lr
compressed:
    ldr r0,=origin
    lsr.w ip,r5,#13
    ubfx r5,r5,#0,#13
    adds r5,r0
    ldrb r2,[r5]
    adds r5,#1
    lsrs r1,r2,#2
    cmp r1,#17
    bne unpack
    ldrb r3,[r5]
    ldrb r1,[r5,#1]
    adds r5,#2
    orr r3,r3,r1,lsl #8
    bfi r3,r2,#16,#2
    sub ip,r5,r0
    lsrs r1,r3,#13
    adds r1,#2
    orr ip,ip,r1,lsl #13
    ubfx r3,r3,#0,#13
    adds r5,r0,r3
    ldrb r2,[r5]
    adds r5,#1
unpack:
    lsrs r1,r2,#4
    ldr r3,=dict
    cmp r1,#4
    blo full
    beq delay
    /* delta table + 2*(mode - 5) */
    adds r3,#DELTA_BIAS
    ldrsh r1,[r3,r1,lsl #1]
    subs r3,#DELTA_BIAS
    adds r0,r6,r1
    b value
delay:
    mvn r0,#255
    b value
full:
    ldrb r0,[r5]
    ldrb r6,[r5,#1]
    adds r5,#2
    orr r0,r0,r6,lsl #8
    orr r0,r0,r1,lsl #16
    lsrs r1,r0,#14
    ldrh r1,[r3,r1,lsl #1]
    lsls r0,#2
    bfi r0,r1,#16,#16
value:
    mov r6,r0
    and r2,r2,#15
    cmp r2,#12
    bhs variable
#ifdef EXTRA_VALUES
    cmp r2,#11
    bne 7f
    ldrb r2,[r5]
    adds r5,#1
7:
#endif
    adds r3,#32
    ldr r1,[r3,r2,lsl #2]
    b advance
variable:
    subs r2,#11
    movs r1,#0
6:  ldrb r3,[r5]
    adds r5,#1
    orr r1,r3,r1,lsl #8
    subs r2,#1
    bne 6b
advance:
    ldr r3,=origin
    subs r5,r3
    cmp ip,#0
    beq returned
    sub ip,ip,#8192
    cmp ip,#8192
    ite lo
    movlo r5,ip
    orrhs r5,r5,ip,lsl #13
returned:
    bx lr
.ltorg
