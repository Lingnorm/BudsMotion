/* SPDX-License-Identifier: GPL-3.0-only */
/* Exact-C reference in reference.c. Cortex-M3, no FPU or unaligned
 * loads. Private scratch is on the current stack. No writes to presets. */
.syntax unified
.thumb
.section .text.motion_step,"ax",%progbits
.balign 4
.global motion_step
.type motion_step,%function
.thumb_func
motion_step:
    push.w {r3-r11,lr}
    sub sp,#8
    mov r4,r0
    mov r5,r1
    cbz r2,bad
    cmp r3,#9
    bne bad
    ldrb r0,[r2]
    cmp r0,#0x33
    bne bad
    movs r0,#8
    mov r3,sp
1:  ldrb r1,[r2,r0]
    subs r0,#1
    strb r1,[r3,r0]
    bne 1b
    mov r0,sp
    bl norm
    mov r11,r1
    ldr r0,=80000000
    cmp r1,r0
    bls bad
    ldr r0,=120000000
    cmp r1,r0
    blo valid
bad:
    movs r0,#0
    strb r0,[r4,#34]
exit:
    add sp,#8
    pop.w {r3-r11,pc}
valid:
    ldr r0,[r4]
    subs r0,r5,r0
    ldrb r1,[r4,#34]
    str r5,[r4]    /* load/store/cbz preserve flags from dt */
    cbz r1,reset
    beq exit
    cmp r0,#180
    bhi reset
    ldrb r2,[r4,#25]
    ldrb r3,[r4,#26]
    cmp r2,r3
    bne reset
    add r0,r4,#8
    mov r1,sp
    bl axes
    ldrb r2,[r4,#24]
    ldr r0,=60000000
    cmp r6,r0
    blo cancel_turn
    /* CAL at startup. REORIENT after a cancelled turn lets normal
       stride movement through but restarts on continued course change. */
    lsls r0,r2,#29             /* only CAL=0 and REORIENT=8 */
    bne active
calibrate:
    ldr r0,=112467677
    movs r3,#240
    cbz r2,cal_limit
    ldr r0,turn
    movw r3,#500
cal_limit:
    bl yaw_limit
    bhi cancel_turn
    ldr r0,[r4,#4]
    subs r0,r5,r0
    cmp r0,r3
    blo zero
    movs r2,#3
anchor:
    strb r2,[r4,#24]
    movs r0,#0
    b rebase
cancel_turn:
    movs r2,#8
    b anchor
reset:
    movs r0,#0
answer:
    movs r1,#0
    strb r1,[r4,#24]
    ldrb r1,[r4,#25]
    strb r1,[r4,#26]
rebase:
    movs r1,#1
    strb r1,[r4,#34]
    ldrd r2,r3,[sp]
    strd r2,r3,[r4,#8]
update:
    strd r2,r3,[r4,#16]
    str r5,[r4,#4]
    b exit
active:
    bl upnote
    /* STEP7424. An excursion above 80 degrees cannot be a key.
     * Cancel before checking the 7-degree home region, even if the
     * very first frame back is the deadline. Both exits enter REORIENT. */
    ldr r0,=3603905474
    bl yaw_limit
    bhi cancel_turn
    ldr r3,[r4,#4]
    subs r3,r5,r3
    cmp r2,#3
    bhi vertical
    beq ready
    cmp.w r3,#800
    bhs cancel_turn
    /* Peak excursion in Q10 tangent units. A 5-degree wobble at the
       near edge of a 12-degree turn is not enough to qualify. */
    lsrs r0,r6,#10
    udiv r0,r7,r0
    ldr r1,[r4,#16]
    cmp.w r1,#592
    blo narrow
    cmp.w r3,#500
    bhi cancel_turn
narrow:
    subs r1,r0
    it lo
    strlo r0,[r4,#16]
    blo zero
    cmp r1,#101
    blo zero
    bl home
    bhi zero
    cmp r3,#80
    blo reset
    mov r0,r2
    b answer
vertical:
    cmp.w r3,#1000
    bhs cancel_turn
    cmp r2,#4
    bne up_test
    ldr r0,turn
    bl yaw_limit
    bhi check_age
    b elapsed
up_test:
    bl center
    bne cancel
    mov r1,r9
    cbz r1,elapsed
    bl not_returned
    bls elapsed
cancel:
    movs r2,#7
    strb r2,[r4,#24]
elapsed:
    bl not_returned
    bhi zero
    bl home
    bhi zero
check_age:
    mov r0,r3
    subs r0,#80
    blo brief
    movw r1,#670
    cmp r0,r1
    bhi reset
    bl home
    bhi reset
    ldrb r0,[r4,#24]
    cmp r0,#7
    bne answer
    b reset
brief:
    /* A short dip can precede a real head turn. Keep its original zero. */
    cmp r2,#4
    bne reset
    movs r0,#3
    b save_phase
zero:
    movs r0,#0
    b exit
ready:
    bl preset
    adr r2,turn
    ldr r1,[r2,r1,lsl #2]
    umull r3,r1,r6,r1
    cmp r7,r1
    bls vertical_test
    mov r10,r7
    bl plane_ok
    bne cancel_turn
    lsrs r0,r6,#10
    udiv r0,r7,r0
    str r0,[r4,#16]
    movs r0,#1
    add r0,r0,r8,lsr #31
    b save_phase
vertical_test:
    cmp r7,r10
    bhs drift
    movs r1,#12
    mov r2,r9
    muls r1,r7
    cmp r1,r6
    bhi drift
    cbz r2,lift_q
    adr r1,nod
    ldr r0,[r1,r0,lsl #2]
    b threshold
lift_q:
    mov r0,r12
    subs r0,#160
    cmp r0,#10
    it hi
    movhi r0,#5
    adr r1,up
    ldr r0,[r1,r0,lsl #2]
threshold:
    umull r1,r0,r6,r0
    cmp r10,r0
    bls drift
    movs r0,#4
    cbnz r2,save_phase
    ldr r1,=diag
    ldrb r0,[r1,#18]
    adds r0,#1
    strb r0,[r1,#18]
    bl center
    ite eq
    moveq r0,#6
    movne r0,#7
save_phase:
    str r5,[r4,#4]                  /* actual first threshold crossing */
    strb r0,[r4,#24]
    b zero
drift:
    ldr r3,[r4,#4]
    subs r3,r5,r3
    cmp r3,#225
    blo zero
    ldr r0,track_gate
    bl yaw_limit
    bhi far
    mov r7,r10
    bl home
    bhi far
    str r5,[r4,#4]
    /* ref = mean(ref,probe), probe = mean(probe,aligned sample).
       Both sums are signed and widened before the arithmetic shift. */
    mov r0,sp
    add r6,r4,#8
    add r7,r4,#16
    ldr r4,[sp,#8]
    movs r5,#6
1:  ldrsh r1,[r6,r5]
    ldrsh r2,[r7,r5]
    adds r1,r2
    asrs r1,#1
    strh r1,[r6,r5]
    ldrsh r3,[r0,r5]
    cmp r4,#0
    it mi
    rsbmi r3,r3,#0
    adds r3,r2
    asrs r3,#1
    strh r3,[r7,r5]
    subs r5,#2
    bpl 1b
    b zero
far:
    cmp.w r3,#800
    bhs cancel_turn
    b zero
.thumb_func
home:
    ldr r0,=262691453
.thumb_func
yaw_limit:
    umull r1,r0,r6,r0
    cmp r7,r0
    bx lr
.thumb_func
not_returned:
    movs r0,#23
    mul r0,r10,r0
    cmp r0,r6
    bx lr
.thumb_func
center:
    movs r0,#12
    muls r0,r7
    cmp r0,r6
    bhi uncentered
    cmp r10,r6
    bhi uncentered
.thumb_func
plane_ok:
    push {r1-r3,lr}
    add r0,r4,#8
    bl norm
    umull r0,r1,r11,r1
    movs r2,#21
    muls r2,r1
    sub r1,r1,r2,lsr #10
    umull r0,r2,r6,r6
    umull r0,r3,r10,r10
    adds r2,r3
    cmp r2,r1
    it hs
    cmphs r0,r0
    pop {r1-r3,pc}
uncentered:
    bx lr
.thumb_func
norm:
    movs r1,#0
    movs r2,#6
1:  ldrsh r3,[r0,r2]
    mla r1,r3,r3,r1
    subs r2,#2
    bpl 1b
    bx lr
/* r0 = reference, r1 = sample, both word aligned. Compute the two
 * antisymmetric pairs only once and keep the scalar product signed
 * until determining the directions. */
.thumb_func
axes:
    push {r4,r5,lr}
    ldrb r5,[r4,#25]
    movs r4,#0
    ldrsh r2,[r0,r4]
    ldrsh r3,[r1,r4]
    mul r6,r2,r3
    ldrsh r4,[r1,#6]
    mul r7,r4,r2
    ldrsh r2,[r0,#6]
    mla r6,r2,r4,r6
    mls r7,r2,r3,r7
    movs r4,#2
    ldrsh r2,[r0,r4]
    ldrsh r3,[r1,r4]
    mla r6,r2,r3,r6
    ldrsh r4,[r1,#4]
    ldrsh r0,[r0,#4]
    mla r6,r0,r4,r6
    muls r0,r3
    mls r0,r2,r4,r0
    adds r2,r7,r0
    subs r7,r0
    str r6,[sp,#20]    /* saved scratch r3 slot, sign of dot */
    eor r8,r7,r6
    eor r9,r2,r6
    eor r9,r5,r9,lsr #31
    cmp r6,#0
    it mi
    rsbmi r6,r6,#0
    cmp r7,#0
    it mi
    rsbmi r7,r7,#0
    cmp r2,#0
    it mi
    rsbmi r2,r2,#0
    mov r10,r2
    pop {r4,r5,pc}
/* Return row, column for the same 121 values as TUNE7412. */
.thumb_func
preset:
    ldr r0,=0x27dc28
    ldr r0,[r0]
    lsr r12,r0,#24
    tst r0,#4096
    bne fallback
    ubfx r1,r0,#16,#3
    ubfx r2,r0,#13,#3
    ubfx r0,r0,#19,#3
    cmp r1,#4
    bhi fallback
    cmp r2,#4
    bhi fallback
    cmp r0,#4
    bhi fallback
    movs r3,#5
    mla r1,r1,r3,r2
    mla r0,r1,r3,r0
    subs r0,#1
    cmp r0,#121
    bhi fallback
    cmp r0,#31
    beq fallback
    it hi
    subhi r0,#1
    movs r1,#11
    udiv r2,r0,r1
    mls r1,r2,r1,r0
    mov r0,r2
    bx lr
fallback:
    movs r0,#5
    movs r1,#5
    mov r12,r0       /* same default up index when outside 160..170 */
    bx lr
.ltorg
.balign 4
#include "angles.inc"
.size motion_step, .-motion_step
