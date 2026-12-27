/* SPDX-License-Identifier: GPL-3.0-only */
/* Original call sites are represented only by their layout. No input image. */
.syntax unified
.thumb
.section .bm_status,"ax",%progbits
b.w lab_report
.section .bm_reader,"ax",%progbits
bl select_stream
.section .bm_row,"ax",%progbits
bl next_row
.section .bm_value,"ax",%progbits
mov r0,r1
.section .bm_first,"ax",%progbits
nop
.section .bm_second,"ax",%progbits
nop
.section .bm_event,"ax",%progbits
bl lab_event
.section .bm_sample,"ax",%progbits
bl lab_sample
.section .bm_state,"a",%progbits
.word combined
.section .bm_poll1,"ax",%progbits
b.w lab_poll
.section .bm_poll2,"ax",%progbits
b.w lab_poll
.section .bm_poll3,"ax",%progbits
b.w lab_poll
.section .bm_version,"a",%progbits
.ascii "STEP7424"
.section .bm_advertising,"a",%progbits
.word ad_shim
.section .bm_events,"a",%progbits
.word gatt_event
.section .bm_response,"ax",%progbits
bl response_hook
