/* SPDX-License-Identifier: GPL-3.0-only */
/* Stream text samples from stdin. This program never opens a Bluetooth device.
 * Columns are timestamp_ms, reporting_ear (0 right, 1 left), w, x, y, z.
 * Values are signed integers, with a quaternion scale of 10000. */
#include "motion.h"
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    Motion state = {0};
    char line[256];
    unsigned row = 0;
    while (fgets(line, sizeof line, stdin)) {
        ++row;
        if (line[0] == '#' || line[0] == '\n') continue;
        long long v[6];
        const char *p = line;
        for (int i = 0; i < 6; ++i) {
            char *end;
            v[i] = strtoll(p, &end, 10);
            if (end == p || v[i] < (i < 2 ? 0 : INT16_MIN) ||
                v[i] > (i == 0 ? (long long)UINT32_MAX : i == 1 ? 1 : INT16_MAX))
                goto invalid;
            p = end;
        }
        if (p[strspn(p, " \t\r\n")]) goto invalid;
        uint8_t frame[9] = {0x33};
        for (int i = 0; i < 4; ++i) {
            uint16_t value = (uint16_t)v[i + 2];
            frame[2 * i + 1] = (uint8_t)value;
            frame[2 * i + 2] = (uint8_t)(value >> 8);
        }
        state.left = (uint8_t)v[1];
        uint32_t t = (uint32_t)v[0];
        const char *name;
        switch (motion_step(&state, t, frame, sizeof frame)) {
        case MOTION_PREVIOUS:    name = "previous"; break;
        case MOTION_NEXT:        name = "next"; break;
        case MOTION_NOD:         name = "nod"; break;
        case MOTION_LIKE_INTENT: name = "like-intent"; break;
        default: continue;
        }
        printf("%" PRIu32 " %s\n", t, name);
        continue;
invalid:
        fprintf(stderr, "Invalid input on line %u\n", row);
        return 2;
    }
    return ferror(stdin) ? 1 : 0;
}
