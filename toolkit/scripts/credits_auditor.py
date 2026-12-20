"""Match the asset files in a game project against your Asset register and write CREDITS.md.

1. In the tool hub, open the "Asset register" tab and download it as CSV.
2. Run:  python credits_auditor.py <project folder> <asset-register.csv>

It writes CREDITS.md into the project folder (one line per asset that needs credit)
and prints:
  - files in the project that are NOT in the register (licence unknown),
  - register rows with licence "Unknown" or a non-commercial (NC) licence,
  - register rows whose file wasn't found in the project.
Matching is by the register's "File name" column (case-insensitive, with or without extension).
"""
import argparse
import csv
import os
import sys

ASSET_EXT = {
    ".png", ".jpg", ".jpeg", ".tga", ".webp", ".bmp", ".svg",
    ".glb", ".gltf", ".fbx", ".obj", ".blend",
    ".wav", ".ogg", ".mp3", ".flac",
    ".ttf", ".otf", ".woff", ".woff2",
}
SKIP_DIRS = {".git", ".godot", ".import", "addons", "export", "build", "builds"}


def norm(name):
    return os.path.splitext(name.strip().lower())[0]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("register_csv")
    a = ap.parse_args()

    with open(a.register_csv, newline="", encoding="utf-8-sig") as f:
        rows = [r for r in csv.DictReader(f) if (r.get("Asset") or r.get("File name") or "").strip()]
    if not rows:
        sys.exit("The register CSV has no rows. Export the 'Asset register' tab as CSV.")
    by_file = {}
    for r in rows:
        if (r.get("File name") or "").strip():
            by_file.setdefault(norm(r["File name"]), r)

    project_files = []
    for root, dirs, files in os.walk(a.project):
        dirs[:] = [d for d in dirs if d.lower() not in SKIP_DIRS]
        for fn in files:
            if os.path.splitext(fn)[1].lower() in ASSET_EXT:
                project_files.append(os.path.relpath(os.path.join(root, fn), a.project))

    found_keys, unregistered = set(), []
    for p in project_files:
        k = norm(os.path.basename(p))
        if k in by_file:
            found_keys.add(k)
        else:
            unregistered.append(p)

    def truthy(v):
        return str(v).strip().lower() in {"true", "yes", "1", "x"}

    credit_lines = []
    for r in rows:
        if truthy(r.get("Credit required", "")) or "by" in (r.get("Licence") or "").lower():
            line = (r.get("Credit line") or "").strip() or f"{r.get('Asset','')} by {r.get('Author','unknown')} ({r.get('Licence','')})"
            if r.get("Source URL"):
                line += f" - {r['Source URL'].strip()}"
            credit_lines.append(line)

    out = os.path.join(a.project, "CREDITS.md")
    with open(out, "w", encoding="utf-8") as f:
        f.write("# Credits\n\n## Third-party assets\n\n")
        for line in sorted(set(credit_lines)):
            f.write(f"- {line}\n")
        if not credit_lines:
            f.write("- (none require credit)\n")

    risky = [r for r in rows if (r.get("Licence") or "").strip().lower() in {"", "unknown"} or "nc" in (r.get("Licence") or "").lower()]
    missing = [r for r in rows if (r.get("File name") or "").strip() and norm(r["File name"]) not in found_keys]

    print(f"CREDITS.md written with {len(set(credit_lines))} line(s): {out}\n")
    print(f"Files in the project NOT in the register ({len(unregistered)}):")
    for p in sorted(unregistered):
        print(f"  ? {p}")
    print(f"\nRegister rows with Unknown or non-commercial licence ({len(risky)}):")
    for r in risky:
        print(f"  ! {r.get('Asset','')} - {r.get('Licence','') or 'blank'}")
    print(f"\nRegister rows whose file wasn't found in the project ({len(missing)}):")
    for r in missing:
        print(f"  - {r.get('Asset','')} ({r.get('File name','')})")
    sys.exit(1 if (unregistered or risky) else 0)


if __name__ == "__main__":
    main()
