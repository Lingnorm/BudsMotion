/* SPDX-License-Identifier: GPL-3.0-only */
#ifndef BUDS_MOTION_H
#define BUDS_MOTION_H
#include <stdint.h>
enum { MOTION_PREVIOUS = 1, MOTION_NEXT = 2, MOTION_NOD = 4, MOTION_LIKE_INTENT = 6 };
#ifdef GESTURE_TEST
extern uint32_t gesture_test_word;
#endif
typedef struct { int16_t w,x,y,z; } Pose;
typedef struct {
    uint32_t last, began;
    Pose ref, probe;
    uint8_t phase, left;
    uint8_t spare[2];
    uint32_t paused_at;
    uint8_t reserved[2];
    uint8_t valid, padding;
} Motion;
uint8_t motion_step(Motion *,uint32_t,const uint8_t *,unsigned);
#endif
