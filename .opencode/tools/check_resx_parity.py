"""Verifica que dos archivos .resx tengan exactamente las mismas claves.

Uso: python check_resx_parity.py <base.resx> <otro.resx>
Reutilizable en cualquier proyecto con recursos de localización.
"""

import argparse
import sys
import xml.etree.ElementTree as ET


def keys(path: str) -> set[str]:
    root = ET.parse(path).getroot()
    return {element.attrib["name"] for element in root.findall("data")}


def main() -> int:
    parser = argparse.ArgumentParser(description="Compara claves de dos archivos .resx")
    parser.add_argument("base", help="Archivo .resx de referencia")
    parser.add_argument("other", help="Archivo .resx a comparar")
    args = parser.parse_args()

    base_keys = keys(args.base)
    other_keys = keys(args.other)
    missing = sorted(base_keys - other_keys)
    extra = sorted(other_keys - base_keys)

    if missing or extra:
        if missing:
            print(f"Faltan en {args.other}: {', '.join(missing)}")
        if extra:
            print(f"Sobran en {args.other}: {', '.join(extra)}")
        return 1

    print(f"OK: {len(base_keys)} claves coinciden entre ambos archivos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
