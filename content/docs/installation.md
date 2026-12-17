# Installation

Install Atlas through Homebrew, npm, PyPI, or a GitHub release archive. Pick the channel that matches how you manage software on the
target machine.

| Channel | Best for | Platforms |
| --- | --- | --- |
| Homebrew | macOS/Linux workstations; managed upgrades | macOS/Linux amd64 and arm64 |
| npm (public registry) | Node toolchains, workstations, and public CI | macOS/Linux x64 and arm64; Windows x64 |
| PyPI (pip or pipx) | Python environments and standalone CLI installs | macOS 26+ and Linux with glibc 2.17+ on x86-64 and ARM64, Windows x64 |
| npm (GitHub Packages) | Organization CI using an available legacy package | Depends on the version |
| Release archive | Air-gapped hosts, exact-version pinning, Windows | macOS/Linux amd64 and arm64; Windows amd64 |
| Linux package | Distribution-managed fleets, where release assets include native packages | Depends on the version |

## Homebrew (macOS and Linux)

Homebrew can strip `DO_NOT_TRACK` and `ATLAS_NO_ANALYTICS` before the cask
runs. To avoid the install analytics request, use a release archive and verify
it against `checksums.txt`.

Use Homebrew when you want the shortest path and automatic upgrades alongside
your other tooling.

```sh
brew install --cask aziron-ai/atlas/atlas
atlas version
```

If Homebrew reports an untrusted tap, review the [Atlas cask](https://github.com/aziron-ai/homebrew-atlas/blob/main/Casks/atlas.rb)
and its post-install commands. If you approve them, [trust just this cask](https://docs.brew.sh/Manpage)
and retry the install.

```sh
brew trust --cask aziron-ai/atlas/atlas
brew install --cask aziron-ai/atlas/atlas
```

Homebrew names fully qualified casks as `<owner>/<tap>/<cask>`. The repository
`aziron-ai/homebrew-atlas` becomes the tap `aziron-ai/atlas`; the cask and the
installed executable are both named `atlas`. Once you've added the tap, you can
use the short cask name:

```sh
brew tap aziron-ai/atlas
brew install --cask atlas
```

## npm (public registry)

Use Node.js 18 or later. The [public npm package](https://www.npmjs.com/package/@aziron/atlas) works without a GitHub token. For a global install, run these commands.

```sh
npm install -g @aziron/atlas
atlas version
```

To pin a version, check which release npm serves first. If it is behind
the version you need, use the [release archive](https://github.com/aziron-ai/atlas/releases/latest)
or wait for the registry to catch up.

```sh
npm view @aziron/atlas version
```

To pin this release for reproducible installs, specify the version.

```sh
npm install -g @aziron/atlas@0.1.62
```

### Install for one project

Run these commands in the project root. Use the local executable for the rest
of the checks so another version on your path cannot take precedence.

```sh
npm install --save-dev @aziron/atlas@latest
./node_modules/.bin/atlas version
```

On Windows, use `.\node_modules\.bin\atlas.cmd`. For an existing installation,
[check and back up your index first](https://atlas.aziro.com/docs/upgrade/).

### Use an existing download

If you already have a trusted executable, verify its origin and checksum before
you install it. Supply its full path to npm.

```sh
ATLAS_BINARY=/absolute/path/to/atlas npm install -g @aziron/atlas
```

If the install fails, check the file's path, permissions and version. Clear any
`ATLAS_SKIP_DOWNLOAD` setting before retrying this method.

### GitHub Packages alternative

Some organizations use the older `@aziron-ai/atlas` package on GitHub Packages.
For the current release, install `@aziron/atlas` from the public npm registry.

## Python (pip or pipx)

Use Python 3.9 or later. In an active virtual environment, install [aziron-atlas from PyPI](https://pypi.org/project/aziron-atlas/). PyPI currently provides Atlas 0.1.61. For 0.1.62, use Homebrew, npm or a release archive.

```sh
python -m pip install aziron-atlas
atlas --version
python -m aziron_atlas --version
```

Both commands should show the same release. If they differ, your shell found another copy of Atlas. To make a standalone command available outside a project, use `pipx install aziron-atlas` instead.

The wheel includes the native CLI. If pip reports no matching distribution, check your Python version, operating system and CPU against the table above. Use a compatible release archive if one is available.

Installing with pip leaves assistant settings unchanged. For assistant access, choose a persistent environment and run `atlas bootstrap --review` from it. Before deleting that environment, review `atlas uninstall --dry-run` and run `atlas uninstall` to remove any managed integration you set up with this copy. Remove the package with `python -m pip uninstall aziron-atlas` or `pipx uninstall aziron-atlas`.

## Release Archives

Use a release archive when no package manager is available, on air-gapped
hosts, or when you need to pin and checksum exact bytes. Choose the current
version and platform from
[GitHub Releases](https://github.com/aziron-ai/atlas/releases/latest):

```sh
VERSION=0.1.62
OS=darwin       # darwin or linux
ARCH=arm64      # arm64 or amd64
ASSET="atlas_${VERSION}_${OS}_${ARCH}.tar.gz"
BASE="https://github.com/aziron-ai/atlas/releases/download/v${VERSION}"

curl -fLO "$BASE/$ASSET"
curl -fLO "$BASE/checksums.txt"
grep " $ASSET\$" checksums.txt | shasum -a 256 -c -
tar -xzf "$ASSET"
sudo install -m 0755 atlas /usr/local/bin/atlas
atlas version
```

On Linux, replace the checksum command with `sha256sum -c -` when available.

### Windows

The current release also includes a Windows amd64 archive. Download it from the same
release page, extract the `atlas.exe` executable, and add its directory to
`PATH`. Alternatively, the npm channel above supports Windows x64.

## Native Linux Packages

If your fleet uses a distribution package manager, check the assets for your
chosen release for a matching `.deb`, `.rpm`, or `.apk`, and use your
distribution's package manager to install it. For Atlas 0.1.62, use Homebrew,
public npm, or a release archive on Linux.

## Updates

Homebrew and public npm installations enable managed updates by default. Use
`atlas update status` to see your current version, installation channel, and
update policy. Run `atlas update apply` to apply an available update, or
`atlas update apply --yes` to confirm the upgrade in unattended scripts.

For backup, verification and rollback instructions, see
[Upgrade and recovery](upgrade).

## Post-Install: Assistant Bootstrap

Homebrew and npm installations run `atlas bootstrap` after install. Bootstrap
registers Atlas as an MCP server and installs the atlas-first skill and
CLAUDE.md directive for every detected assistant (Claude desktop and CLI,
Codex, Copilot, Cursor, Gemini). It is idempotent — safe to run repeatedly
and from a package post-install hook. Inspect the proposed changes at any
time without writing anything:

```sh
atlas bootstrap --dry-run
```

To prevent the npm post-install bootstrap in managed environments:

```sh
ATLAS_SKIP_BOOTSTRAP=1 npm install -g @aziron/atlas
```

Archive and Linux-package installs do not configure assistants automatically;
run `atlas bootstrap` yourself when you want them connected.

## Review assistant permissions

Run this command in an interactive terminal after installation or when setting
up a new client.

```sh
atlas bootstrap --review
```

In Codex, enter `/hooks` and review the Atlas commands before trusting them.
In Claude Desktop, open **Settings → Plugins → Atlas → Permissions**. Choose
**Always allow** for the read-only tools you trust, such as **Code query**.
Keep write and delete tools on **Needs approval** if you want to review each
change.

Each client saves its own choices. Restart the client or open a fresh session
if it still shows an older tool list.

## PATH Note

Assistants launch Atlas by resolving `atlas` from `PATH`, so the binary must
be reachable from a login shell — not only your current session. Homebrew and
the Linux packages handle this; for archives, `/usr/local/bin` (used above)
is on `PATH` by default on most systems. For npm installs, ensure npm's
global bin directory is on `PATH`.

## Verify the Installation

Verification confirms three distinct things: the binary is on `PATH`, it
runs, and it is the same binary your assistants will launch.

```sh
command -v atlas
atlas version
atlas doctor --verify atlas
```

`atlas doctor` reports upgrade health and schema/index contract state;
`--verify atlas` additionally checks for binary drift — whether the `atlas`
on `PATH` (what assistants launch via `command:"atlas"`) matches the running
binary. Drift typically means an old install shadows the new one earlier on
`PATH`.

Continue with [Getting Started](getting-started), or read
[Core Concepts](concepts) for the model behind the commands.
