"""Create a runtime-only OpenChamber extension ZIP from the built bundles."""
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "package.json").read_text())
output = root / "dist" / f"{manifest['name']}-{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)


def notices(bundles):
    # Bun marks the start of each bundled module with its source path.
    packages = set()
    for bundle in bundles:
        packages.update(re.findall(r"^ *// node_modules/((?:@[^/]+/)?[^/]+)/", bundle, re.M))
    if not set(manifest["dependencies"]).issubset(packages):
        raise ValueError("Missing dependency markers; check the Bun bundle format")
    for name in sorted(packages):
        folder = root / "node_modules" / name
        info = json.loads((folder / "package.json").read_text())
        yield f"{name} {info['version']} ({info['license']})\n"
        if name == "redis" or name.startswith("@redis/"):
            license_file = root / "scripts/licenses/node-redis-6.4.0.txt"
        elif name == "postgres":
            license_file = root / "scripts/licenses/postgres-3.4.11.txt"
        else:
            license_file = next((p for p in folder.iterdir() if p.name.lower().startswith("license")), None)
        if not license_file or (license_file.parent != folder and info["version"] not in license_file.name):
            raise ValueError(f"Check the license for {name} {info['version']}")
        yield license_file.read_text().strip() + "\n\n"


files = {name: (root / name).read_bytes() for name in (
    "LICENSE", "icon.svg", "icon.png", "panel/index.html", "panel/main.js", "service/main.js",
)}
files["README.md"] = (root / "docs/INSTALL.md").read_bytes()
files["package.json"] = (json.dumps({k: v for k, v in manifest.items()
                                    if k not in ("dependencies", "scripts")}, indent=2) + "\n").encode()
files["THIRD_PARTY_NOTICES.txt"] = "".join(notices(
    [files["panel/main.js"].decode(), files["service/main.js"].decode()]
)).rstrip().encode() + b"\n"
(root / "THIRD_PARTY_NOTICES.txt").write_bytes(files["THIRD_PARTY_NOTICES.txt"])

with ZipFile(output, "w") as archive:
    for name, data in files.items():
        entry = ZipInfo(name)
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, compress_type=ZIP_DEFLATED)

digest = hashlib.sha256(output.read_bytes()).hexdigest()
output.with_suffix(".zip.sha256").write_text(f"{digest}  {output.name}\n")
print(output)
