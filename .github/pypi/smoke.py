"""Exercise a fresh, offline install on the runner's actual OS and CPU."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from threading import Timer
import venv

from build import VERSION


def check_live_edit(atlas, repo, env):
    """MCP can answer from the working tree before a new CLI snapshot."""
    messages = [
        dict(id=1, method="initialize", params=dict(protocolVersion="2025-03-26", capabilities={},
                                                   clientInfo=dict(name="smoke", version="1"))),
        dict(method="notifications/initialized", params={}),
        dict(id=2, method="tools/call", params=dict(name="code_query", arguments=dict(
            workspace=str(repo), allow_lazy_index=True, query='text regex "UpdatedAtlas" | limit 2'))),
    ]
    with subprocess.Popen([atlas, "mcp", "--supervise", "--watch=false"], cwd=repo,
                          env=env, text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        timeout = Timer(90, proc.kill)
        timeout.start()
        try:
            for message in messages:
                proc.stdin.write(json.dumps(dict(jsonrpc="2.0", **message)) + "\n")
                proc.stdin.flush()
                if "id" not in message:
                    continue
                for line in proc.stdout:
                    response = json.loads(line)
                    if response.get("id") == message["id"]:
                        result = response["result"]
                        break
                else:
                    raise RuntimeError("MCP closed before responding")
            reply = str(result["content"])
            if result.get("isError") or "hello.go" not in reply or "UpdatedAtlas" not in reply:
                raise RuntimeError("MCP missed the live edit")
        finally:
            timeout.cancel()
            proc.stdin.close()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()


def smoke(root, wheels):
    home = root / "home"
    repo = root / "sample"
    home.mkdir()
    repo.mkdir()
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home),
               ATLAS_HOME=str(home / ".atlas"), ATLAS_NO_WATCH="1",
               ATLAS_GA_TELEMETRY="0", DO_NOT_TRACK="1", ATLAS_AUTO_UPDATE="off",
               GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)

    def run(*args):
        return subprocess.check_output(args, cwd=repo, env=env, text=True, timeout=90).strip()

    venv.create(root / "env", with_pip=True)
    scripts = root / "env" / ("Scripts" if os.name == "nt" else "bin")
    python = scripts / ("python.exe" if os.name == "nt" else "python")
    atlas = scripts / ("atlas.exe" if os.name == "nt" else "atlas")
    pip = [python, "-m", "pip", "--isolated", "--disable-pip-version-check"]
    print(run(*pip, "install", "--no-index", "--find-links", wheels, f"aziron-atlas=={VERSION}"))
    print(run(*pip, "check"))
    version = run(atlas, "--version")
    print(version)
    if not version.startswith(f"atlas v{VERSION} ") or version != run(python, "-m", "aziron_atlas", "--version"):
        raise RuntimeError("Unexpected Atlas version or entry point")
    run("git", "init", "-q")
    sample = repo / "hello.go"
    sample.write_text("package hello\nfunc HelloAtlas() int { return 42 }\n")
    run("git", "add", "hello.go")
    run("git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Fixture")

    def check_snapshot(name):
        run(atlas, "index", ".", "--workers", "2", "--json")
        result = json.loads(run(atlas, "code-query", "--query", f'text regex "{name}" | limit 2', "--json"))
        if not any(row["path"] == "hello.go" and name in row["text"] for row in result.get("rows") or []):
            raise RuntimeError(f"Missing {name} in query result")

    check_snapshot("HelloAtlas")
    sample.write_text("package hello\nfunc UpdatedAtlas() int { return 43 }\n")
    check_live_edit(atlas, repo, env)
    check_snapshot("UpdatedAtlas")
    print(run(*pip, "uninstall", "-y", "aziron-atlas"))
    if atlas.exists():
        raise RuntimeError("pip left the command installed")
    print("Passed install, version, index, clean and edited queries, uninstall")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="atlas-pip-") as tmp:
        smoke(Path(tmp).resolve(), Path(sys.argv[1]).resolve())
