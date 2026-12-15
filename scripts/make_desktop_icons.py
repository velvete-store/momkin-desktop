"""OC_11285 P1.1 - generate the Tauri icon set from the ONE source PNG.

The bundler needs a platform-specific icon per target (.ico on Windows, .icns
on macOS, PNGs on Linux). Hand-copying three binaries is how icon sets drift;
this script derives all of them from `desktop/src-tauri/icons/icon.png`, so the
one mark stays the one mark (Favicon-Is-The-Mark).

Run: python scripts/make_desktop_icons.py
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "src-tauri" / "icons"
SOURCE = ICONS / "icon.png"

PNG_SIZES = (32, 128, 256, 512)
ICO_SIZES = (16, 24, 32, 48, 64, 128, 256)
# (OSType, pixel size) - the subset macOS actually asks for.
ICNS_TYPES = (
    (b"ic07", 128),
    (b"ic08", 256),
    (b"ic11", 32),
    (b"ic12", 64),
    (b"ic13", 256),
    (b"ic09", 512),
)


def main() -> int:
    if not SOURCE.is_file():
        print(f"missing source icon: {SOURCE}")
        return 1
    base = Image.open(SOURCE).convert("RGBA")
    print(f"source: {SOURCE.name} {base.size[0]}x{base.size[1]}")

    for size in PNG_SIZES:
        name = f"{size}x{size}.png"
        base.resize((size, size), Image.LANCZOS).save(ICONS / name, "PNG")
        print(f"wrote {name}")
    base.resize((256, 256), Image.LANCZOS).save(ICONS / "128x128@2x.png", "PNG")
    print("wrote 128x128@2x.png")

    # .ico is written by hand: Pillow's multi-size writer embeds only the
    # frame it is given (measured: a 762-byte file with one 16x16 entry), and
    # an installer icon that is blank at 256 reads as a broken app.
    ico = ICONS / "icon.ico"
    payloads = []
    for size in ICO_SIZES:
        buf = ICONS / f".tmp-ico-{size}.png"
        base.resize((size, size), Image.LANCZOS).save(buf, "PNG")
        payloads.append((size, buf.read_bytes()))
        buf.unlink()
    header = struct.pack("<HHH", 0, 1, len(payloads))
    offset = len(header) + 16 * len(payloads)
    directory = b""
    blob = b""
    for size, data in payloads:
        dim = 0 if size >= 256 else size
        directory += struct.pack(
            "<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset + len(blob)
        )
        blob += data
    ico.write_bytes(header + directory + blob)
    print(f"wrote {ico.name} ({len(payloads)} sizes, {ico.stat().st_size} bytes)")

    # .icns: 'icns' + total length + [OSType + length + PNG bytes]...
    entries = []
    for ostype, size in ICNS_TYPES:
        buf = ICONS / f".tmp-{size}.png"
        base.resize((size, size), Image.LANCZOS).save(buf, "PNG")
        data = buf.read_bytes()
        buf.unlink()
        entries.append(ostype + struct.pack(">I", len(data) + 8) + data)
    body = b"".join(entries)
    icns = b"icns" + struct.pack(">I", len(body) + 8) + body
    (ICONS / "icon.icns").write_bytes(icns)
    print(f"wrote icon.icns ({len(icns)} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
