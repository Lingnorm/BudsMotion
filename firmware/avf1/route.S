/* SPDX-License-Identifier: GPL-3.0-only */
/* Match the sole normal LE link to the currently playing classic link.
   r0 gets a public category code. Categories 1/3 can query status. Neither authorizes a media command.
   No address or controller handle is exported. */
.syntax unified
.thumb
.section .text.bound,"ax",%progbits
.global bound
.type bound,%function
.thumb_func
bound:
    push {r4-r6,lr}
    mov r3,r0
    movs r0,#0
    cmp r3,#0
    beq end
    ldr r4,=0x3c7d8c
    ldrh r1,[r4,#40]
    cmp r1,r3
    beq end
    ldr r2,[r4]
    cbnz r2,first
    adds r4,#16
    ldr r2,[r4]
    b one
first:
    ldr r1,[r4,#16]
    cmp r1,#0
    bne end
one:
    cmp r2,#1
    bne end
    ldrh r1,[r4,#12]
    cmp r1,r3
    bne end
    movs r0,#5
    ldr r2,=ctl+40
    ldr r1,[r2]
    ldrb r2,[r2,#5]
    cmp r2,#0
    bne end
    uxtb r5,r1
    subs r2,r5,#1
    cmp r2,#4
    bhi end
    add r2,r5,r5,lsl #8
    ldr r3,=0x01010000
    adds r2,r3
    cmp r1,r2
    bne end
    movs r0,#6
    ldr r6,=0x27ca24
    ldrb r2,[r6,#0x4b8]
    cmp r2,#1
    bne end
    ldrb r2,[r6,#0x4d8]
    cmp r2,#1
    bne end
    ldr r2,=0x27c75b
    ldrb r2,[r2]
    cmp r2,#0
    bne end
    movs r0,#8
    ldrh r2,[r6,#-80]
    cmp r2,r5
    bne end
    ldrh r2,[r6,#238]
    cmp r2,r5
    bne end
    movs r0,#7
    movs r3,#3
1:  ldrb r1,[r6]
    cbz r1,2f
    ldrb r1,[r6,#21]
    cbnz r1,end
    ldrh r1,[r6,#22]
    cbnz r1,end
2:  adds r6,#32
    subs r3,#1
    bne 1b
    movs r0,#8
    ldr r1,=0x3c7564
    movs r2,#40
    mla r1,r2,r5,r1
    ldrb r2,[r1]
    cmp r2,#2
    bne end
    movs r0,#2
    ldrb r2,[r4,#4]
    cbz r2,end
    cmp r2,#5
    bhi end
    cmp r2,r5
    ite eq
    moveq r6,#1
    movne r6,#3
    orr r6,r6,r5,lsl #8
    orr r6,r6,r2,lsl #16
    ldr r1,=0x3c7564
    movs r3,#40
    mla r1,r2,r3,r1
    movs r0,#4
    ldrb r3,[r1]
    cmp r3,#2
    bne end
    adds r4,#4
    movs r2,#6
3:  ldrb r3,[r4,r2]
    ldrb r5,[r1,r2]
    cmp r3,r5
    bne end
    subs r2,#1
    bne 3b
    mov r0,r6
end:
    pop {r4-r6,pc}
.ltorg
.size bound,.-bound

/* Peak upward tangent in degree units. Approved-angle motion is under
   25 degrees, approximate beyond that and ignore outliers. Preserve r2. */
.section .text.upnote,"ax",%progbits
.global upnote
.type upnote,%function
.thumb_func
upnote:
    cmp r9,#0
    bne 1f
    lsrs r1,r6,#2
    cbz r1,1f
    lsr r0,r10,#2
    movs r3,#114
    muls r0,r3
    udiv r0,r0,r1
    cmp r0,#45
    bhi 1f
    ldr r1,=diag
    ldrb r3,[r1,#19]
    cmp r0,r3
    it hi
    strbhi r0,[r1,#19]
1:  bx lr
.ltorg
.size upnote,.-upnote
