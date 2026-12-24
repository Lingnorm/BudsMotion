# SPDX-License-Identifier: GPL-3.0-only
"""The offline decoder must never mistake other messages for telemetry."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from firmware.status import Report

zero = b'LQ21' + bytes(20)
valid = zero + bytes([1, 170, 0x46, 2])
assert Report.decode(valid) == Report.decode(zero)
assert '收到成功回执 0 次' in Report.decode(valid).summary()
cases = [b'', valid[:-1], valid + b'!', b'LQ20' + valid[4:], valid[4:]]
for index, value in [(6, 15), (7, 8), (10, 4), (16, 9), (17, 16),
                     (19, 2), (20, 4), (21, 7), (23, 46), (24, 4),
                     (25, 171), (26, 255), (27, 4)]:
    cases.append(valid[:index] + bytes([value]) + valid[index + 1:])
for data in cases:
    try:
        Report.decode(data)
    except ValueError:
        continue
    raise AssertionError('unrecognized report accepted')
print('PASS offline status parser, valid lengths and', len(cases), 'invalid messages.')
