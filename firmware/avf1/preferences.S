/* SPDX-License-Identifier: GPL-3.0-only */
/* SM-R190 AVF1. Two version responders share the same immutable build text.
 * Only the exact LQ21 request additionally reads the local gesture settings.
 * Each side replies separately. Ordinary queries retain their 30-byte layout.
 * No incoming field is interpreted as an address or callable target.
 */
.syntax unified
.thumb
.section .primary,"ax",%progbits
.balign 4
.global build_request
.type build_request,%function
.thumb_func
build_request:
    movs r5,#0
    ldrb r0,[r4,#1]
    cbnz r0,allocate_reply
    ldrh r1,[r4,#2]
    cmp r1,#4
    bne allocate_reply
    ldr r2,[r4,#4]
    cbz r2,allocate_reply
    movs r3,#0
1:  subs r1,#1
    ldrb r0,[r2,r1]
    orr.w r3,r0,r3,lsl #8
    bne 1b
    ldr r1,=0x3132514c
    cmp r3,r1
    it eq
    moveq r5,#4
allocate_reply:
    movs r0,#32
    bl allocate
    movs r6,r0
    beq relay
    cbnz r5,stats
    cmp r9,#0
    ite eq
    moveq r1,#82
    movne r1,#76
    strh r1,[r6]
    adds r0,#2
    ldr r1,=0x277630
    movs r2,#28
    bl copy_report
    movs r1,#47
    strb r1,[r6,#12]
    strb r1,[r6,#21]
    movs r1,#0
    strb r1,[r6,#30]
    movs r2,#30
    b send
stats:
    ldr r1,=0x3132514c
    str r1,[r6]
    adds r0,#4
    ldr r1,=diag
    movs r2,#20
    bl copy_report
    add r0,r9,r7,lsl #1
    strb r0,[r6,#24]
    ldr r0,=0x27dc28
    ldr r0,[r0]
    ubfx r1,r0,#12,#10
    strh r1,[r6,#26]
    lsrs r0,#24
    beq code
    sub r1,r0,#160
    cmp r1,#10
    it hi
    movhi r0,#255
code:
    strb r0,[r6,#25]
    movs r2,#28
send:
    cbnz r7,to_primary
    movs r0,#40
    movs r1,#1
    mov r3,r6
    bl response
    b dispose
to_primary:
    movs r0,#39
    mov r1,r2
    mov r2,r6
    bl peer
dispose:
    mov r0,r6
    bl release
relay:
    cbnz r7,finish
    cmp r8,#1
    bne finish
    movs r0,#39
    mov r1,r5
    movs r2,#0
    cmp r5,#4
    it eq
    ldreq r2,[r4,#4]
    bl peer
finish:
    b.w exit_query
.ltorg
.size build_request,.-build_request

.section .secondary,"ax",%progbits
.balign 4
.global secondary
.type secondary,%function
.thumb_func
secondary:
    /* r6 was compared with 1 by the original preceding instruction. */
    bne.w pass_reply
    b.w build_request
.size secondary,.-secondary

/* Original 4-byte packets keep the stock receive and send paths.
 * Extension {0,L,R,T,'U','!',expected,0xa0+index} is for the paired
 * management channel and the existing 0x6f ear-to-ear message only.
 * Neither cache nor physical audio functions receive an extended value. */
.global adjust
.type adjust,%function
.thumb_func
adjust:
    ldrh r1,[r4,#2]
    ldr r5,[r4,#4]
    cmp r5,#0
    beq exit
    cmp r1,#4
    beq ordinary
    cmp r1,#8
    bne exit
    ldrb r0,[r4,#1]
    cbnz r0,exit
    ldrb r0,[r5]
    cbnz r0,exit
    ldrb r0,[r5,#4]
    cmp r0,#85
    bne exit
    ldrb r0,[r5,#5]
    cmp r0,#33
    bne exit
    ldrb r6,[r5,#7]
    subs r0,r6,#160
    cmp r0,#10
    bhi exit
    cmp r0,#5
    it eq
    moveq r6,#0
    movs r2,#3
1:  ldrb r0,[r5,r2]
    cmp r0,#4
    bhi exit
    subs r2,#1
    bne 1b
    ldr r7,=0x27dc28
    ldr r0,[r7]
    tst r0,#4096
    bne exit
    lsrs r0,#24
    ldrb r2,[r5,#6]
    cmp r2,r0
    bne exit
    cbz r0,ordinary
    subs r0,#160
    cmp r0,#10
    bhi exit
ordinary:
    ldrb r0,[r4]
    cmp r0,#0x82
    bne local
    mov r2,r5
    movs r0,#0x6f
    bl peer
    uxtb r0,r0
    mov r3,r0
    push {r2,r3}
    bl check_relay
    pop {r2,r3}
    ldrh r1,[r4,#2]
    cmp r1,#4
    beq apply
    cbnz r3,exit
local:
    cmp r1,#8
    bne apply
    strb r6,[r7,#3]
apply:
    ldrb r3,[r5,#3]
    ldrb r2,[r5,#2]
    ldrb r1,[r5,#1]
    ldrb r0,[r5]
    bl ambient
exit:
    b.w exit_setting
.ltorg
.size adjust,.-adjust

.section .write_primary,"ax",%progbits
    b.w adjust
.section .write_peer,"ax",%progbits
    b.w adjust

#include "feedback.S"
