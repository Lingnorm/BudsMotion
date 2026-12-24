/* SPDX-License-Identifier: GPL-3.0-only */
/* STEP7424 - application thread only. These two local routines live in the
 * unused ends of the same AVF1 version responder ranges already used by
 * LIFT7421. All other audio policy remains entirely in the OEM code.
 */
.syntax unified
.thumb
.section .primary,"ax",%progbits
.balign 4
.global tap_feedback
.type tap_feedback,%function
.thumb_func
tap_feedback:
    /* Exactly the single tap, same 10 ms delay and zero third argument.
     * Do not send the touch gesture or change volume, gain or routing.
     */
    movs r2,#0
    movs r1,#10
    movs r0,#1
    b.w original_tap_sound
.size tap_feedback,.-tap_feedback

.section .secondary,"ax",%progbits
.balign 4
.global read_fresh_ack
.type read_fresh_ack,%function
.thumb_func
read_fresh_ack:
    /* The BT worker increments diag.acks only for a successful LikeTrack
     * completion on the expected link and handle. Consume once, including
     * invalidated confirmations. r7 = ctl+16, ctl[27] is reserved.
     * No new task, timer, preference, radio packet or additional heap.
     */
    ldr r0,=diag
    ldrb r1,[r0,#9]
    ldrb r2,[r7,#11]
    cmp r1,r2
    beq quiet
    strb r1,[r7,#11]
    adds r0,#20                   /* t == diag + 20, asserted at build */
    ldrb r1,[r0,#18]
    cmp r1,#7                     /* READY; reject disconnect or busy */
    bne quiet
    ldr r1,[r0]                   /* gesture return, monotonic ms */
    ldr r2,[r7,#20]
    subs r2,r1
    cmp.w r2,#2048
    bhs quiet
    ldrh r0,[r0,#4]
    b.w check_binding             /* live wear, primary, phone, routing */
quiet:
    movs r0,#0
    bx lr
.ltorg
.size read_fresh_ack,.-read_fresh_ack
