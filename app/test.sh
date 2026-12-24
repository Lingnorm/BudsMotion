#!/bin/zsh
# SPDX-License-Identifier: GPL-3.0-only
set -eu
cd "$(dirname "$0")"
export MACOSX_DEPLOYMENT_TARGET=13.0
tempdir=$(mktemp -d)
trap 'rm -f "$tempdir/check"; rmdir "$tempdir"' EXIT
swiftc -swift-version 5 BudsSensor.swift Preset.swift tests/sensor.swift tests/main.swift -framework IOBluetooth -o "$tempdir/check"
"$tempdir/check"
node tests/angles.cjs
node tests/look-up.cjs
node tests/walking.cjs
node tests/stride.cjs
