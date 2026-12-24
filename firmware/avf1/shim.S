/* SPDX-License-Identifier: GPL-3.0-only */
.syntax unified
.thumb
/* The two AVF1 mode completion calls keep their 8-byte event in r4.
 * Consume status only from the verified enable call. The normal disable
 * call needs no extra argument. Unrelated callers retain the empty path. */
.section .text.ad_shim,"ax",%progbits
.global ad_shim
.thumb_func
ad_shim:
    ldr r3,=0x24f25f
    cmp r3,lr
    bne 1f
    ldr r2,[r4]
    b.w ad_complete
1:  ldr r3,=0x24f2bd
    cmp r3,lr
    bne 2f
    movs r2,#0
    b.w ad_complete
2:  bx lr
.ltorg

/* Only called on one complete, word-aligned 132-byte AD descriptor. */
.section .bt_extra_zero,"ax",%progbits
.global __aeabi_memclr4
.thumb_func
__aeabi_memclr4:
    movs r2,#0
1:  str r2,[r0],#4
    subs r1,#4
    bne 1b
    bx lr

/* AVF1 dispatch has validated the opcode, company and response direction.
 * Observe only this outstanding play status before the unmodified parser. */
.section .bt_extra_hook,"ax",%progbits
.global response_hook
.type response_hook,%function
.thumb_func
response_hook:
    push {r0-r4,lr}
    mov r1,r4
    mov r2,r6
    bl observe
    pop {r0-r4,lr}
    b.w stock_parse
.size response_hook,.-response_hook
