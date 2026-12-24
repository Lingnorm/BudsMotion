# SPDX-License-Identifier: GPL-3.0-only
"""Check the actual C decision boundary for every combination and both ears."""
import ctypes as ct
import json
from itertools import product
from pathlib import Path
from tempfile import TemporaryDirectory

from gait import load_reference, pose

TABLE = json.loads((Path(__file__).resolve().parents[1] / 'firmware/core/presets.json').read_text())


def encode(nod, turn, up):
    code = nod * 11 + turn + 1
    code += (code >= 32)
    raw = 0 if up == 5 else 160 + up
    return (raw << 24) | ((code % 5) << 19) | ((code // 25) << 16) | ((code // 5 % 5) << 13)


def attempt(step, side, yaw, pitch, duration=125):
    state = ct.create_string_buffer(36)
    state[25] = side
    home, peak = pose(0, 0, side), pose(yaw, pitch, side)
    for ms in range(0, 300, 100):
        assert step(state, ms, home, 9) == 0
    assert step(state, 250, home, 9) == 0
    for delta in range(0, duration, 100):
        assert step(state, 300 + delta, peak, 9) == 0
    event = step(state, 300 + duration, home, 9)
    for ms in range(400 + duration, 1100 + duration, 100):
        assert step(state, ms, home, 9) == 0, 'repeated or delayed event'
    return event


def run(folder):
    lib = load_reference(folder)
    step = lib.motion_step
    active = ct.c_uint32.in_dll(lib, 'gesture_test_word')
    profiles = set()
    cases = 0
    for n, t, u in product(range(11), repeat=3):
        word = encode(n, t, u)
        active.value = word
        profiles.add(word)
        for side, delta in product((0, 1), (-0.15, 0.15)):
            turn = TABLE['turn'][t] + delta
            nod = TABLE['nod'][n] + delta
            up = TABLE['up'][u] + delta
            for yaw, pitch, expected in [(turn, 0, 1), (-turn, 0, 2), (0, nod, 4), (0, -up, 6)]:
                event = attempt(step, side, yaw, pitch)
                assert event == (expected if delta > 0 else 0), (side, word, yaw, pitch, event)
                cases += 1
    assert len(profiles) == 1331 and cases == 21296
    # Test the actual first-crossing and return timestamps, including one
    # millisecond either side of cutoffs. Check both signed yaw directions.
    active.value = encode(10, 7, 10)
    for side, sign in product((0, 1), (1, -1)):
        for yaw, ms, accepted in [(36, 79, False), (36, 80, True), (36, 799, True),
                                  (36, 800, False), (72, 500, True), (72, 501, False),
                                  (79.5, 500, True), (80.5, 300, False)]:
            event = attempt(step, side, sign * yaw, 0, ms)
            assert event == ((1 if sign > 0 else 2) if accepted else 0)
        for ms, accepted in [(79, False), (80, True), (750, True), (751, False), (1400, False)]:
            event = attempt(step, side, 0, sign * 25, ms)
            assert event == ((4 if sign > 0 else 6) if accepted else 0)
    print('PASS 1,331 profiles, 21,296 threshold cases, both sides and all return time limits.')


if __name__ == '__main__':
    with TemporaryDirectory() as directory:
        run(directory)
