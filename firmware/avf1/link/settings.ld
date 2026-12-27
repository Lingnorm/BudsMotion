/* SPDX-License-Identifier: GPL-3.0-only */
ENTRY(build_request)
SECTIONS {
 .primary 0x24762c : { KEEP(*(.primary)) }
 .secondary 0x247e4c : { KEEP(*(.secondary)) }
 .write_primary 0x2678a4 : { KEEP(*(.write_primary)) }
 .write_peer 0x268506 : { KEEP(*(.write_peer)) }
 /DISCARD/ : { *(.debug* .ARM.exidx* .ARM.extab* .comment .note* .eh_frame*) }
}
allocate = 0x3af19d;
response = 0x2471d5;
copy_report = 0x23b9;
release = 0x25bf7d;
exit_query = 0x248095;
pass_reply = 0x247f23;
peer = 0x246f63;
check_relay = 0x264edd;
ambient = 0x266675;
original_tap_sound = 0x25f75d;
exit_setting = 0x2686dd;
/* diag and check_binding come from the main link. */
