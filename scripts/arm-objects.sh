#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
# Build relocatable Cortex-M3 objects only. No firmware, radio, or signing input.
set -eu
cd "$(dirname "$0")/.."
out=build/arm
mkdir -p "$out"
python3 -B scripts/tables.py --check
for source in firmware/avf1/control.S firmware/avf1/motion.S firmware/avf1/route.S \
              firmware/avf1/shim.S firmware/avf1/preferences.S firmware/avf1/ams.c; do
    name=$(basename "$source")
    # preferences.S includes feedback.S, which lives in the same sections.
    "${CLANG:-clang}" --target=thumbv7m-none-eabi -mcpu=cortex-m3 -mthumb \
        -Oz -ffreestanding -fno-builtin -fno-strict-aliasing -fno-unwind-tables \
        -ffunction-sections -fdata-sections -Wall -Wextra -Werror -c "$source" -o "$out/${name%.*}.o"
done
printf '%s\n' "Built six ARM objects in $out. Platform callbacks remain unresolved."
