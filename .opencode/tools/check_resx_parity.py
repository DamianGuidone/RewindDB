"""Verifica que dos archivos .resx tengan exactamente las mismas claves.

Opcionalmente genera JSON plano (clave -> texto) para consumir desde JS/TS.
Uso: python check_resx_parity.py <base.resx> <otro.resx> [--json-out DIR]
     [--es-name messages.es.json] [--en-name messages.en.json]

Reutilizable en cualquier proyecto con recursos de localizacion: la logica no
contiene nombres de proyecto.
"""

import argparse
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def entries(path: str) -> dict[str, str]:
    root = ET.parse(path).getroot()
    return {
        element.attrib["name"]: element.findtext("value") or ""
        for element in root.findall("data")
    }


def keys(path: str) -> set[str]:
    """Compatible con la version anterior del script."""
    return set(entries(path))


def main() -> int:
    parser = argparse.ArgumentParser(description="Compara claves de dos archivos .resx")
    parser.add_argument("base", help="Archivo .resx de referencia")
    parser.add_argument("other", help="Archivo .resx a comparar")
    parser.add_argument("--json-out", type=Path, help="Directorio donde escribir los JSON")
    parser.add_argument("--es-name", default="messages.es.json", help="Nombre del JSON base")
    parser.add_argument("--en-name", default="messages.en.json", help="Nombre del JSON alterno")
    args = parser.parse_args()

    base = entries(args.base)
    other = entries(args.other)
    missing = sorted(set(base) - set(other))
    extra = sorted(set(other) - set(base))

    if missing or extra:
        if missing:
            print(f"Faltan en {args.other}: {', '.join(missing)}")
        if extra:
            print(f"Sobran en {args.other}: {', '.join(extra)}")
        return 1

    if args.json_out:
        args.json_out.mkdir(parents=True, exist_ok=True)
        for name, data in ((args.es_name, base), (args.en_name, other)):
            target = args.json_out / name
            target.write_text(
                json.dumps(dict(sorted(data.items())), ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
        print(f"OK: {len(base)} claves coinciden; JSON generados en {args.json_out}")
    else:
        print(f"OK: {len(base)} claves coinciden entre ambos archivos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
