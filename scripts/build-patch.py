#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
"""Build the sparse STEP7424 payload from project sources only. No stock input."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from elftools.elf.elffile import ELFFile

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / 'firmware/avf1'
PATCH = ROOT / 'patcher/STEP7424.bm.json'
CLANG = [os.environ.get('CLANG', 'clang'), '--target=thumbv7m-none-eabi', '-mcpu=cortex-m3',
         '-mthumb', '-Oz', '-ffreestanding', '-fno-builtin', '-fno-strict-aliasing',
         '-fno-unwind-tables', '-ffunction-sections', '-fdata-sections', '-Wall', '-Wextra',
         '-Werror', '-gline-tables-only', '-fomit-frame-pointer', '-DKEEP_ORIGINAL_EXPORT',
         '-DEXTRA_VALUES=35']
TARGET = '687011b78a2667d2e7d386c5968b09273a2876a91edf71893ce138f2137d8157'


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def link(folder, script, sources, extra=()):
    objects = []
    for source in sources:
        obj = Path(source).stem + '.o'
        subprocess.run([*CLANG, '-c', SOURCES/source, '-o', obj], cwd=folder, check=True)
        objects.append(obj)
    executable = script + '.elf'
    subprocess.run([sys.executable, '-m', 'ziglang', 'ld.lld', '--gc-sections',
                    '-T', SOURCES/'link'/(script + '.ld'), *extra, '-o', executable, *objects],
                   cwd=folder, check=True)
    with (folder/executable).open('rb') as file:
        elf = ELFFile(file)
        symbols = {s.name: s['st_value'] for s in elf.get_section_by_name('.symtab').iter_symbols()}
        sections = {}
        for section in elf.iter_sections():
            if section['sh_flags'] & 2 and section.data_size:
                require(section.name.startswith('.bm_') or section.name in (
                    '.helper', '.motion', '.radio', '.primary', '.secondary', '.write_primary',
                    '.write_peer'), 'Unexpected linker section ' + section.name)
                sections[section['sh_addr']] = (section.name[1:], section.data())
        return symbols, sections


def file_offset(address, length):
    # Segment 6 has exactly two loaded regions in the accepted AVF1 file.
    for base, start, size in [(0x23c000, 146504, 262266), (0x3a1250, 84, 146420)]:
        if base <= address < address + length <= base + size:
            return 212245 + start + address - base
    raise ValueError('Section outside known layout')


def build(folder):
    sy, blocks = link(folder, 'step', ['ams.c', 'route.S', 'shim.S', 'control.S',
                                       'motion.S', 'rows.S', 'link/hooks.S'])
    extra = ['--defsym=diag=' + str(sy['diag']), '--defsym=check_binding=' + str(sy['bound'])]
    sy2, settings = link(folder, 'settings', ['preferences.S'], extra)
    require(sy['tap_feedback'] == sy2['tap_feedback'] and
            sy['read_fresh_ack'] == sy2['read_fresh_ack'], 'Feedback locations changed')
    require(sy['bd'] == 0x277d8c and sy['solicit'] == 0x2780ac, 'Personalization slots moved')
    require(len(blocks) == 19 and len(settings) == 4 and not (blocks.keys() & settings.keys()),
            'Unexpected section map')
    writes = []
    for address, (name, data) in {**blocks, **settings}.items():
        writes.append({'name': name, 'offset': file_offset(address, len(data)),
                       'data': base64.b64encode(data).decode('ascii')})
    writes.sort(key=lambda item: item['offset'])
    return {'format': 'BudsMotion/1', 'license': 'GPL-3.0-only', 'model': 'SM-R190',
            'base': 'R190XXU0AVF1', 'baseSha256': TARGET, 'version': 'STEP7424',
            'layout': 'avf1-rows-v1', 'writes': writes}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare without replacing the patch')
    args = parser.parse_args()
    subprocess.run([sys.executable, ROOT/'scripts/tables.py', '--check'], check=True)
    with TemporaryDirectory() as d:
        blob = (json.dumps(build(Path(d)), indent=2) + '\n').encode('ascii')
    if args.check:
        require(PATCH.read_bytes() == blob, 'Different ARM output. Check the compiler and source versions.')
    else:
        PATCH.write_bytes(blob)
    print(hashlib.sha256(blob).hexdigest(), PATCH.name)


if __name__ == '__main__':
    main()
