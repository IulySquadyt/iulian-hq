"""Sort and rename a messy folder of project files. Never deletes anything.

Don't run it inside a Godot project or on a folder a .blend file links textures
from: moved files break their references there. Use it on download, asset-dump
and work-in-progress folders. (Inside Godot, move files in Godot's FileSystem dock.)

By default it only PREVIEWS what it would do. Add --apply to actually move files.

What it does (rules in config.json, section "cleanup"):
  - moves files into sub-folders by type (Models, Textures, Audio, ...),
  - cleans file names (spaces and odd characters -> _, optional lowercase),
  - moves exact duplicates (same content) into _duplicates/,
  - writes an undo log (_cleanup_undo_<time>.csv) so every move can be reversed.

Usage:
    python folder_cleanup.py <folder>              # preview
    python folder_cleanup.py <folder> --apply      # do it
    python folder_cleanup.py --undo <folder>/_cleanup_undo_XXXX.csv
"""
import argparse
import csv
import hashlib
import json
import os
import re
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def load_rules():
    with open(os.path.join(HERE, "..", "config.json"), encoding="utf-8") as f:
        return json.load(f)["cleanup"]


def clean_name(name, lowercase):
    stem, ext = os.path.splitext(name)
    stem = re.sub(r"[^\w\-]+", "_", stem, flags=re.UNICODE)
    stem = re.sub(r"_+", "_", stem).strip("_") or "file"
    if lowercase:
        stem = stem.lower()
    return stem + ext.lower()


def file_hash(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def unique(path):
    if not os.path.exists(path):
        return path
    stem, ext = os.path.splitext(path)
    i = 2
    while os.path.exists(f"{stem}_{i}{ext}"):
        i += 1
    return f"{stem}_{i}{ext}"


def plan(folder, rules):
    ext_to_dir = {e.lower(): d for d, exts in rules["folders"].items() for e in exts}
    managed = set(rules["folders"]) | {"_duplicates"}
    moves, seen, planned_targets = [], {}, set()
    for root, dirs, files in os.walk(folder):
        rel_root = os.path.relpath(root, folder)
        top = rel_root.split(os.sep)[0]
        if rel_root != "." and (top in managed or top in rules["skip_folders"]):
            dirs[:] = []
            continue
        dirs[:] = [d for d in dirs if d not in rules["skip_folders"] and not d.startswith(".")]
        if rel_root != "." and not rules.get("include_subfolders", True):
            continue
        for fn in sorted(files):
            if fn.startswith("_cleanup_undo_") or fn.startswith("."):
                continue
            src = os.path.join(root, fn)
            ext = os.path.splitext(fn)[1].lower()
            target_dir = ext_to_dir.get(ext, rules.get("other_folder", "Other"))
            digest = file_hash(src)
            if digest in seen:
                target_dir = "_duplicates"
            else:
                seen[digest] = src
            dst = os.path.join(folder, target_dir, clean_name(fn, rules.get("lowercase", False)))
            base, n = dst, 2
            while dst in planned_targets or (os.path.exists(dst) and os.path.abspath(dst) != os.path.abspath(src)):
                stem, e = os.path.splitext(base)
                dst = f"{stem}_{n}{e}"
                n += 1
            planned_targets.add(dst)
            if os.path.abspath(dst) != os.path.abspath(src):
                moves.append((src, dst))
    return moves


def apply(folder, moves):
    log = os.path.join(folder, f"_cleanup_undo_{time.strftime('%Y%m%d_%H%M%S')}.csv")
    with open(log, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["moved_to", "original"])
        for src, dst in moves:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.move(src, dst)
            w.writerow([dst, src])
    return log


def undo(log):
    with open(log, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for r in reversed(rows):
        if os.path.exists(r["moved_to"]):
            os.makedirs(os.path.dirname(r["original"]), exist_ok=True)
            shutil.move(r["moved_to"], unique(r["original"]))
    print(f"Restored {len(rows)} file(s). Empty folders left behind can be removed by hand.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", nargs="?")
    ap.add_argument("--apply", action="store_true", help="actually move files (default: preview only)")
    ap.add_argument("--undo", metavar="LOG", help="reverse a previous run using its undo log")
    a = ap.parse_args()
    if a.undo:
        return undo(a.undo)
    if not a.folder or not os.path.isdir(a.folder):
        sys.exit("Give a folder to clean.")
    moves = plan(a.folder, load_rules())
    for src, dst in moves:
        print(f"{os.path.relpath(src, a.folder)}  ->  {os.path.relpath(dst, a.folder)}")
    print(f"\n{len(moves)} file(s) would be moved." if not a.apply else "")
    if a.apply and moves:
        log = apply(a.folder, moves)
        print(f"Moved {len(moves)} file(s). Undo with:\n  python {os.path.basename(__file__)} --undo \"{log}\"")
    elif not a.apply:
        print("Preview only. Run again with --apply to move them.")


if __name__ == "__main__":
    main()
