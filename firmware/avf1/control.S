/* SPDX-License-Identifier: GPL-3.0-only */
/* SM-R190 AVF1 STEP7424 control and aggregation. */
.syntax unified
.thumb
.equ AUDIO, 0x27cab0
.equ REMOTE, 0x27c974
.equ PHONE, 0x27ca24
.equ anchor, 16
.equ stamp, 36-anchor
.equ target, 40-anchor
.equ reported, 41-anchor
.equ status, 42-anchor
.equ lease, 43-anchor
.equ aggregate, 44-anchor
.equ permit, 45-anchor  /* 0 ordinary, 1 pause pending, 2 nod-paused */
.equ since, 28-anchor  /* reserved bytes inside Motion */
.section .bss.controller,"aw",%nobits
.balign 4
.global ctl, combined
ctl: .space 44
combined: .space 2

.section .text.controller,"ax",%progbits
.macro subroutine name
.global \name
.type \name,%function
.thumb_func
\name:
.endm
.macro callguest addr
    ldr r3, =(\addr + 1)
    blx r3
.endm

/* Accept only the status byte of one of three live records on the
 * corresponding link. Forward all notifications with intact arguments. */
subroutine lab_report
    push {r4,r5}
    ldr r3, =0xff030016
    cmp r0,r3
    bne 1f
    cmp r1,#1
    bne 1f
    ldr r3, =0x27c080
    ldr r4,[r3,#8]
    ldr r3, =REMOTE
    cmp r4,r3
    bne 1f
    subs r4,r2,r3
    subs r4,#14
    cmp r4,#64
    bhi 1f
    tst r4,#31
    bne 1f
    adds r4,r3
    ldrb r5,[r4]
    cbz r5,1f
    ldrh r4,[r4,#2]
    subs r5,r4,#1
    cmp r5,#4
    bhi 1f
    ldrh r3,[r3,#96]
    cmp r4,r3
    bne 1f
    ldr r3, =ctl+anchor
    strb r4,[r3,#reported]
    ldrb r4,[r2]
    strb r4,[r3,#status]
1:  pop {r4,r5}
guest_forward_b:
    b.w guest_25bff4

/* r0 = available controller link, or zero. */
.thumb_func
route:
    push {r4,lr}
    ldr r1, =0x27c080
    ldr r0,[r1]
    ldr r3, =AUDIO
    cmp r0,r3
    bne 2f
    ldr r0,[r1,#8]
    ldr r1, =REMOTE
    cmp r0,r1
    bne 2f
    ldrh r4,[r1,#96]
    subs r2,r4,#1
    cmp r2,#4
    bhi 2f
    movs r0,#40
    muls r0,r2
    ldr r2, =0x3c758c
    ldrb r0,[r2,r0]
    cmp r0,#2
    bne 2f
    mov r0,r4
guest_bl_0:
    bl guest_23cf14
    cmp r0,#3
    bhs 2f
    mov r0,r4
    pop {r4,pc}
2:  movs r0,#0
    pop {r4,pc}

/* r7 points at ctl+16 throughout refresh. Keep the first matching remote,
 * check audio routing and reject all phone states except known idle. */
.thumb_func
eligible:
    push {r4,lr}
    ldrb r4,[r7,#target]
    cmp r4,#0
    beq denied
    ldrb r0,[r7,#reported]
    cmp r0,r4
    bne denied
    /* Use the stock controller lookup used by the media key sender. */
    mov r0,r4
guest_bl_1:
    bl guest_3b65b4
    cmp r0,#0
    beq denied
    ldrb r1,[r0]
    cmp r1,#3
    bne denied
    ldrb r1,[r0,#3]
    ldrb r2,[r7,#status]
    ldrb r3,[r7,#permit]
    cbz r3,strict_ccb
    /* While our PAUSE is pending, the BT stack may suspend before the
       application handles its notification. Pending cannot emit a key. */
    cmp r2,r3
    bne denied
    cmp r1,#2
    beq ccb_ok
strict_ccb:
    cmp r1,#1
    bne denied
    cmp r2,#1
    bne denied
ccb_ok:
    ldr r1, =AUDIO
    ldrh r0,[r1,#98]
    cbz r3,normal_play
    /* A2DP can be suspended for the same AVRCP link. */
    cbz r0,remote_status
normal_play:
    cmp r0,r4
    bne denied
    cbnz r3,remote_status
    mov r0,r4
guest_bl_2:
    bl guest_23cf14
    cmp r0,#3
    bhs denied
    ldr r0, =0x301da8
    ldr r0,[r0]
    cmp r0,#0
    beq denied
    ldrb r2,[r0,#37]
    cmp r2,#5
    bhi denied
    ldr r0, =0x3c7bd0
4:  subs r2,#1
    bmi denied
    ldrb r1,[r0,#1]
    adds r0,#32
    cmp r1,r4
    bne 4b
    ldrb r1,[r0,#-30]
    cmp r1,#2
    bne denied
remote_status:
    mov r0,r4
    ldr r1, =REMOTE
guest_bl_3:
    bl guest_23cf14
    cmp r0,#3
    bhs denied
    lsls r0,#5
    ldr r1, =REMOTE
    adds r0,r1
    ldrb r0,[r0,#14]
    ldrb r1,[r7,#status]
    cmp r0,r1
    bne denied
    /* Read the live role. A handoff can leave the spatial cache stale. */
guest_bl_4:
    bl guest_24dfcc
    cbz r0,denied
guest_bl_5:
    bl guest_24ca24
    cbnz r0,denied
guest_bl_6:
    bl guest_24ca18
    cbz r0,denied
    ldr r4, =PHONE
    ldrb r1,[r4,#0x4b8]
    cmp r1,#1
    bne denied
    ldrb r1,[r4,#0x4d8]
    cmp r1,#1
    bne denied
    ldr r0, =0x27c080
    ldr r0,[r0,#208]
    cmp r0,r4
    bne denied
    ldrb r0,[r4,#-4]
    cmp r0,#1
    bne denied
    ldr r0, =0x27d9a5
    ldrb r0,[r0]
    cmp r0,#1
    bne denied
    ldrh r0,[r4,#120]
    cbnz r0,denied
    ldrb r0,[r4,#134]
    cmp r0,#2
    beq denied
guest_bl_7:
    bl guest_23f920
    cbnz r0,denied
    movs r2,#3
6:  ldrb r1,[r4]
    cbz r1,7f
    ldrh r1,[r4,#2]
    cbz r1,denied
    ldrb r1,[r4,#21]
    cbnz r1,denied
    ldrh r1,[r4,#22]
    cbnz r1,denied
    movs r0,#1
7:  adds r4,#32
    subs r2,#1
    bne 6b
    pop {r4,pc}
denied:
    movs r0,#0
    pop {r4,pc}

subroutine lab_event
    push {r4,lr}
    mov r4,r0
guest_event_bl:
    bl guest_26b28c
    mov r0,r4
    pop {r4,lr}
    b noframe
subroutine lab_sample
#ifdef KEEP_ORIGINAL_EXPORT
    push {r4,lr}
    mov r4,r0
#endif
    mov r2,r7
    subs r1,r0,#1
    movs r0,#0
#ifdef KEEP_ORIGINAL_EXPORT
    bl refresh
    cmp r7,#9
    bne 1f
    ldr r0, =0x27e225
    ldrb r0,[r0]
    cbz r0,1f
    mov r0,r4
guest_bl_8:
    bl guest_26b37c
1:  pop {r4,pc}
#else
    b refresh
#endif
subroutine lab_poll
    movs r0,#0
noframe:
    movs r1,#0

/* r4 = pose record, r5 = size, r6 = timestamp then media action.
 * Local pause remains latched until stopped or paused is acknowledged. */
.thumb_func
refresh:
    push {r0,r4-r7,lr}
    mov r4,r1
    mov r5,r2
    ldr r7, =ctl+anchor
guest_bl_9:
    bl guest_24b174
    mov r6,r0
    bl route
    ldr r1,[r7,#stamp]
    str r6,[r7,#stamp]
    ldrb r2,[r7,#target]
    movs r3,#0
    cbz r2,1f
    subs r1,r6,r1
    bmi 2f
1:  cmp r0,r2
    beq 4f
    cbz r0,2f
    ldrb r1,[r7,#reported]
    cmp r0,r1
    beq 3f
2:  strb r3,[r7,#reported]
3:  strb r0,[r7,#target]
    strb r3,[r7,#lease]
    strb r3,[r7,#permit]
4:  ldrb r1,[r7,#permit]
    cbz r1,ordinary
    ldrb r2,[r7,#status]
    cmp r1,#2
    beq confirmed
    ldr r1,[r7,#since]
    subs r1,r6,r1
    cmp r1,#2048
    bhs release
    cmp r2,#2
    bne 6f
    strb r2,[r7,#permit]
    strb r3,[r7,#34-anchor]
confirmed:
    cmp r2,#2
    beq 6f
release:
    strb r3,[r7,#permit]
    strb r3,[r7,#lease]
ordinary:
    ldr r1,[sp]
    ldr r2, =0xff03000e
    cmp r1,r2
    bne 5f
    movs r0,#4
    strb r0,[r7,#lease]
    b no_action
5:  ldrb r2,[r7,#lease]
    cmp r2,#4
    bne 6f
    ldrb r1,[r7,#reported]
    cmp r1,r0
    bne no_action
    ldrb r1,[r7,#status]
    bics r1,r1,#2
    bne no_action
    strb r3,[r7,#lease]
6:  bl eligible
    cbz r0,set_lease
    ldrb r1,[r7,#lease]
    /* Lease 0 off, 1 active, 2 delayed retry, 4 local pause,
       5 one retry in progress, 6 no more attempts this session.
       Only odd states request frames. Flush unfinished turns on restart. */
    cbnz r1,7f
start_turn:
    lsls r5,r1,#1
    /* valid=0 forces a full reference reset on the next valid pose. */
    movs r1,#0
    strb r1,[r7,#34-anchor]
    str r6,[r7,#-anchor]
    /* At the start of a local lease refresh the sender cache only when
       the application has confirmed this is the active primary (0). */
    ldr r0, =0x27c00e
    strb r1,[r0]
    ldrb r0,[r0,#236]  /* physical left flag at 0x27c0fa */
    strb r0,[r7,#25-anchor]
    adds r0,r5,#1
    b set_lease
7:  ldr r0,[r7,#-anchor]
    subs r2,r6,r0
    cmp r1,#6
    beq no_action
    cmp r1,#2
    bne 8f
    cmp r2,#500
    bhs start_turn
    b no_action
8:  movw r3,#1500
    cmp r2,r3
    blo frame_ready
    str r6,[r7,#-anchor]
    adds r0,r1,#1
set_lease:
    cbnz r0,lease_ready
    strb r0,[r7,#permit]
lease_ready:
    strb r0,[r7,#lease]
    b no_action
frame_ready:
    cbz r4,no_action
    str r0,[sp]
    sub r0,r7,#anchor
    mov r1,r6
    mov r2,r4
    mov r3,r5
    bl motion_step
    mov r6,r0
    ldrb r0,[r7,#34-anchor]
    cbz r0,invalid_pose
    strb r0,[r7,#lease]
    cbnz r6,publish
    ldrb r0,[r7,#permit]
    cbnz r0,publish
    bl media_tick
    b publish
invalid_pose:
    ldr r1,[sp]
    str r1,[r7,#-anchor]
    b publish
no_action:
    movs r6,#0
publish:
    ldrb r0,[r7,#lease]
    ands r0,r0,#1
    bne 9f
    ldr r0, =0x27e225
    ldrb r0,[r0]
    cbz r0,9f
    movs r0,#1
9:  strb r0,[r7,#aggregate]
guest_bl_10:
    bl guest_26b01c
    cbnz r6,dispatch
    bl read_fresh_ack
    lsrs r0,r0,#8
    beq done
    ldr r1,=t
    ldrh r1,[r1,#52]
    cmp r0,r1
    beq feedback
    b done
dispatch:
    bl route
    ldrb r1,[r7,#target]
    cmp r1,r0
    bne done
    bl eligible
    cbz r0,done
    /* Only pause by nod grants resume. Block turns while paused. */
    ldrb r1,[r7,#permit]
    cmp r6,#4
    beq nod
    cbnz r1,done
    cmp r6,#6
    bne send_key
    movs r0,#1
    bl media_tick
    b done
nod:
    cmp r1,#1
    beq done
    bhi resume
    ldr r2,[r7,#stamp]
    str r2,[r7,#since]
    movs r1,#1
    b save
resume:
    movs r1,#0
    adds r6,#1
save:
    strb r1,[r7,#permit]
send_key:
    ldr r0, =0xff03000e
    adds r0,#4
    subs r0,r6
    movs r1,#0
    movs r2,#0
guest_bl_11:
    bl guest_25bff4
    cbz r0,feedback
    cmp r0,#27
    bne done
feedback:
    bl tap_feedback
done:
    pop {r3-r7,pc}
.ltorg
