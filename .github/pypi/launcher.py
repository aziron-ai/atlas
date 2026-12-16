"""Run the native Atlas CLI shipped in this wheel."""

import os
from pathlib import Path
import subprocess
import sys


def main():
    binary = Path(__file__).parent / "bin" / ("atlas.exe" if os.name == "nt" else "atlas")
    args = [str(binary), *sys.argv[1:]]
    # Upgrades of this copy belong to pip. Leave the user's other installs alone.
    env = dict(os.environ, ATLAS_AUTO_UPDATE="off")
    if os.name == "nt":
        return subprocess.call(args, env=env)
    os.execve(binary, args, env)
