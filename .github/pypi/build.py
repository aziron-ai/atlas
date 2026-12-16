"""Build platform wheels from the reviewed Atlas release archives."""

import argparse
import base64
import hashlib
from pathlib import Path
import tarfile
import zipfile

HERE = Path(__file__).resolve().parent
VERSION = "0.1.61"
CHECKSUMS_SHA256 = "caf6c628c5599152c47a6fac5fd86cfa9ac28db1b147250407384929540057f1"
PLATFORMS = {
    "darwin_amd64": "macosx_26_0_x86_64",
    "darwin_arm64": "macosx_26_0_arm64",
    "linux_amd64": "manylinux_2_17_x86_64",
    "linux_arm64": "manylinux_2_17_aarch64",
    "windows_amd64": "win_amd64",
}
DIST = f"aziron_atlas-{VERSION}"
INFO = f"{DIST}.dist-info"


def verified_archives(directory):
    manifest = (directory / "checksums.txt").read_bytes()
    if hashlib.sha256(manifest).hexdigest() != CHECKSUMS_SHA256:
        raise ValueError("Unrecognized release checksum manifest")
    expected = {name: sha for sha, name in (line.split() for line in manifest.decode().splitlines())}
    archives = {}
    for target in PLATFORMS:
        archive = directory / f"atlas_{VERSION}_{target}.tar.gz"
        if hashlib.sha256(archive.read_bytes()).hexdigest() != expected[archive.name]:
            raise ValueError(f"Checksum mismatch for {archive.name}")
        archives[target] = archive
    return archives


def contents(archive, executable, tag):
    yield "aziron_atlas/__init__.py", (HERE / "launcher.py").read_bytes()
    yield "aziron_atlas/__main__.py", b"from . import main\n\nraise SystemExit(main())\n"
    with tarfile.open(archive, "r:gz") as source:
        for name in (executable, "LICENSE", "THIRD_PARTY_NOTICES"):
            member = source.getmember(name)
            if not member.isfile():
                raise ValueError(f"Expected a regular file for {name}")
            directory = "aziron_atlas/bin" if name == executable else f"{INFO}/licenses"
            yield f"{directory}/{name}", source.extractfile(member).read()
    yield f"aziron_atlas/bin/{executable}.install-channel", b"unknown-managed\n"
    yield f"{INFO}/entry_points.txt", b"[console_scripts]\natlas = aziron_atlas:main\n"
    yield f"{INFO}/WHEEL", (
        f"Wheel-Version: 1.0\nGenerator: Atlas\nRoot-Is-Purelib: false\nTag: {tag}\n"
    ).encode()
    yield f"{INFO}/METADATA", f"""Metadata-Version: 2.4
Name: aziron-atlas
Version: {VERSION}
Summary: Native Atlas CLI for code search and navigation
Author: MSys Technologies LLC dba Aziro
License-Expression: LicenseRef-Proprietary
License-File: LICENSE
License-File: THIRD_PARTY_NOTICES
Project-URL: Homepage, https://atlas.aziro.com/
Project-URL: Documentation, https://atlas.aziro.com/docs/
Project-URL: Releases, https://github.com/aziron-ai/atlas/releases
Requires-Python: >=3.9
Description-Content-Type: text/markdown

{(HERE / "README.md").read_text(encoding="utf-8")}""".encode()


def build_wheel(directory, target, archive):
    tag = f"py3-none-{PLATFORMS[target]}"
    path = directory / f"{DIST}-{tag}.whl"
    binary = "atlas.exe" if target == "windows_amd64" else "atlas"
    with zipfile.ZipFile(path, "w") as wheel:
        def write(name, data):
            entry = zipfile.ZipInfo(name)  # Fixed timestamp for repeatable builds.
            entry.create_system = 3
            entry.external_attr = (0o100755 if name == f"aziron_atlas/bin/{binary}" else 0o100644) << 16
            wheel.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED)

        records = []
        for name, data in contents(archive, binary, tag):
            write(name, data)
            digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=")
            records.append(f"{name},sha256={digest.decode()},{len(data)}\n")
        records.append(f"{INFO}/RECORD,,\n")
        write(f"{INFO}/RECORD", "".join(records).encode())
    print(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archives", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    archives = verified_archives(args.archives)
    args.out.mkdir(parents=True, exist_ok=True)
    if any(args.out.iterdir()):
        parser.error("use an empty output directory")
    for target, archive in archives.items():
        build_wheel(args.out, target, archive)
