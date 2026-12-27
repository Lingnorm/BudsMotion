/* SPDX-License-Identifier: GPL-3.0-only */
/* Sparse modules only. Empty address ranges are never part of the patch. */
ENTRY(lab_poll)
SECTIONS {
  .bm_status 0x23e692 : { KEEP(*(.bm_status)) }
  .bm_reader 0x24106a : { KEEP(*(.bm_reader)) }
  .bm_row 0x241076 : { KEEP(*(.bm_row)) }
  .bm_value 0x241080 : { KEEP(*(.bm_value)) }
  .bm_first 0x2410a4 : { KEEP(*(.bm_first)) }
  .bm_second 0x2410ac : { KEEP(*(.bm_second)) }
  .bm_event 0x252770 : { KEEP(*(.bm_event)) }
  .bm_sample 0x254298 : { KEEP(*(.bm_sample)) }
  .bm_state 0x26b074 : { KEEP(*(.bm_state)) }
  .bm_poll1 0x26b0a8 : { KEEP(*(.bm_poll1)) }
  .bm_poll2 0x26b0e0 : { KEEP(*(.bm_poll2)) }
  .bm_poll3 0x26b33e : { KEEP(*(.bm_poll3)) }
  .bm_version 0x277644 : { KEEP(*(.bm_version)) }
  .helper 0x27775c : {
    KEEP(*ams.o(.text.gatt_event .text.ad_complete))
    *ams.o(.text .text.* .rodata .rodata.*)
    *route.o(.text.bound .text.upnote)
    . = ALIGN(4);
    *ams.o(.data .data.* .bss .bss.*)
  }
  .motion 0x278088 : {
    KEEP(*shim.o(.text.*))
    KEEP(*ams.o(.localconst))
    *(.text.controller) *(.text.motion_step) *(.text.unpack)
    *(.text .text.*) *(.rodata .rodata.*)
    . = ALIGN(4);
    *(.data .data.*) *(.bss .bss.*) *(COMMON)
    . = 0x278940;
  }
  .bm_advertising 0x27abcc : { KEEP(*(.bm_advertising)) }
  .bm_response 0x3b6a74 : { KEEP(*(.bm_response)) }
  .bm_events 0x3bfab0 : { KEEP(*(.bm_events)) }
  .radio 0x3c3878 : {
    KEEP(*(.bt_extra*))
    . = 0x3c3cf8;
  }
  /DISCARD/ : { *(.debug* .ARM.exidx* .ARM.extab* .comment .note* .eh_frame*) }
  ASSERT(SIZEOF(.helper) == 1964, "unexpected AMS code size")
  ASSERT(SIZEOF(.motion) == 2232, "unexpected motion code size")
  ASSERT(SIZEOF(.radio) == 1152, "unexpected callback size")
}
dict = 0x2793fc;
catalog = 0x2794ec;
origin = 2586344;
tap_feedback = 0x2476fd;
read_fresh_ack = 0x247eed;
change_mode = 0x24c591;
read_tick = 0x24b175;
submit = 0x7c1b1;
start_timer = 0x3af41d;
advertise = 0x3a55f5;
stock_event = 0x3bfbf9;
stock_date = 0x2753d5;
allocate = 0x3af19d;
response = 0x2471d5;
copy_report = 0x23b9;
release = 0x25bf7d;
exit_query = 0x248095;
stock_parse = 0x3b189;
get_controller = 0x3b65b5;
ticket = 0x3b61b5;
release_ticket = 0x3b6141;
form_status = 0x39efd;
send_status = 0x389e5;
guest_23cf14 = 0x23cf15;
guest_23f920 = 0x23f921;
guest_24b174 = 0x24b175;
guest_24ca18 = 0x24ca19;
guest_24ca24 = 0x24ca25;
guest_24dfcc = 0x24dfcd;
guest_25bff4 = 0x25bff5;
guest_26b01c = 0x26b01d;
guest_26b28c = 0x26b28d;
guest_26b37c = 0x26b37d;
guest_3b65b4 = 0x3b65b5;
