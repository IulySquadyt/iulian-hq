"""Check exported game assets in a folder against your budgets.

Checks every .glb / .gltf (triangle count, embedded texture sizes) and every
loose texture (.png/.jpg/.jpeg/.tga/.webp: size, power of two), plus file names.
Budgets come from config.json next to this script (section "budget").

Usage:
    python asset_budget_check.py <folder> [--csv report.csv]
"""
import argparse
import base64
import csv
import io
import json
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TEXTURE_EXT = {".png", ".jpg", ".jpeg", ".tga", ".webp", ".bmp"}


def load_budget():
    with open(os.path.join(HERE, "..", "config.json"), encoding="utf-8") as f:
        return json.load(f)["budget"]


def image_size(data):
    try:
        from PIL import Image
    except ImportError:
        sys.exit("Pillow is needed: pip install pillow")
    with Image.open(io.BytesIO(data)) as im:
        return im.size


def read_gltf(path):
    """Return (json, binary_chunk_or_None)."""
    with open(path, "rb") as f:
        data = f.read()
    if data[:4] == b"glTF":
        _, _, length = struct.unpack_from("<III", data, 0)
        offset, js, binchunk = 12, None, None
        while offset < length:
            clen, ctype = struct.unpack_from("<II", data, offset)
            chunk = data[offset + 8 : offset + 8 + clen]
            if ctype == 0x4E4F534A:
                js = json.loads(chunk)
            elif ctype == 0x004E4942:
                binchunk = chunk
            offset += 8 + clen
        return js, binchunk
    return json.loads(data), None


def triangles(gj):
    total = 0
    acc = gj.get("accessors", [])
    for mesh in gj.get("meshes", []):
        for prim in mesh.get("primitives", []):
            mode = prim.get("mode", 4)
            if mode != 4:
                continue
            if "indices" in prim:
                total += acc[prim["indices"]]["count"] // 3
            else:
                total += acc[prim["attributes"]["POSITION"]]["count"] // 3
    return total


def gltf_images(path, gj, binchunk):
    out = []
    for i, img in enumerate(gj.get("images", [])):
        name = img.get("name") or img.get("uri") or f"image{i}"
        data = None
        if "bufferView" in img and binchunk is not None:
            bv = gj["bufferViews"][img["bufferView"]]
            start = bv.get("byteOffset", 0)
            data = binchunk[start : start + bv["byteLength"]]
        elif "uri" in img:
            uri = img["uri"]
            if uri.startswith("data:"):
                data = base64.b64decode(uri.split(",", 1)[1])
            else:
                p = os.path.join(os.path.dirname(path), uri)
                if os.path.exists(p):
                    with open(p, "rb") as f:
                        data = f.read()
        if data:
            out.append((name, image_size(data)))
    return out


def pow2(n):
    return n > 0 and (n & (n - 1)) == 0


def check(folder, budget):
    rows = []
    name_re = re.compile(budget["file_name_pattern"])
    for root, _, files in os.walk(folder):
        for fn in sorted(files):
            path = os.path.join(root, fn)
            ext = os.path.splitext(fn)[1].lower()
            issues, tris, detail = [], "", ""
            if ext in {".glb", ".gltf"}:
                try:
                    gj, binchunk = read_gltf(path)
                except Exception as e:  # noqa: BLE001
                    rows.append([os.path.relpath(path, folder), "model", "", "", f"could not read: {e}"])
                    continue
                tris = triangles(gj)
                if tris > budget["max_tris_per_file"]:
                    issues.append(f"{tris} tris > {budget['max_tris_per_file']}")
                for name, (w, h) in gltf_images(path, gj, binchunk):
                    if max(w, h) > budget["max_texture_px"]:
                        issues.append(f"texture {name} {w}x{h} > {budget['max_texture_px']}")
                    if budget.get("require_power_of_two") and not (pow2(w) and pow2(h)):
                        issues.append(f"texture {name} {w}x{h} not power of two")
                kind = "model"
            elif ext in TEXTURE_EXT:
                with open(path, "rb") as f:
                    w, h = image_size(f.read())
                detail = f"{w}x{h}"
                if max(w, h) > budget["max_texture_px"]:
                    issues.append(f"{w}x{h} > {budget['max_texture_px']}")
                if budget.get("require_power_of_two") and not (pow2(w) and pow2(h)):
                    issues.append("not power of two")
                kind = "texture"
            else:
                continue
            if not name_re.match(os.path.splitext(fn)[0]):
                issues.append("name doesn't match pattern")
            rows.append([os.path.relpath(path, folder), kind, tris, detail, "; ".join(issues) or "OK"])
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder")
    ap.add_argument("--csv", help="also write the report to this CSV file")
    a = ap.parse_args()
    budget = load_budget()
    rows = check(a.folder, budget)
    over = [r for r in rows if r[4] != "OK"]
    for r in rows:
        flag = "  " if r[4] == "OK" else "!!"
        print(f"{flag} {r[0]:<50} {r[1]:<8} {str(r[2]):>7} {r[3]:<10} {r[4]}")
    print(f"\n{len(rows)} file(s) checked, {len(over)} over budget.")
    if a.csv:
        with open(a.csv, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["File", "Kind", "Triangles", "Size", "Result"])
            w.writerows(rows)
        print(f"Report written to {a.csv}")
    sys.exit(1 if over else 0)


if __name__ == "__main__":
    main()
