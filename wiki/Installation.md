# Installation

Install the current Atlas release through Homebrew, public npm, or a GitHub
release archive. Pick the channel that matches how you manage software on the
target machine.

| Channel | Best for | Platforms |
| --- | --- | --- |
| Homebrew | macOS/Linux workstations; managed upgrades | macOS/Linux amd64 and arm64 |
| npm (public registry) | Node toolchains, workstations, and public CI | macOS/Linux x64 and arm64; Windows x64 |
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

Use npm when Atlas should install through an existing Node toolchain or CI
pipeline. The public package needs no registry configuration or GitHub token:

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
npm install -g @aziron/atlas@0.1.60
```

### Installing a Binary You Already Have

Offline, behind a TLS-intercepting proxy, or with a binary you built or
verified yourself, point `ATLAS_BINARY` at it:

```sh
ATLAS_BINARY=/absolute/path/to/atlas npm install -g @aziron/atlas
```

**Since 0.1.55** postinstall honours it. It checks that the path exists, is
a file, is executable, and that `atlas version` prints an Atlas version line
within 30 seconds, then copies the binary into the package, replacing any
earlier copy. It makes no request to the release host and never falls back to
a download: an invalid path fails the install with a message that names the
problem. A relative path resolves against the directory you ran `npm` from.
`ATLAS_SKIP_DOWNLOAD=1` makes postinstall do nothing and takes precedence over
`ATLAS_BINARY`. `checksums.txt` covers the release archives, not a binary you
supply, so verify that binary yourself
([#151](https://github.com/aziron-ai/atlas/issues/151)).

### GitHub Packages alternative

If your organization already authenticates to GitHub Packages, choose an
available version of the legacy `@aziron-ai/atlas` package. For Atlas 0.1.60,
use the [public npm package](https://www.npmjs.com/package/@aziron/atlas).

For a version available on GitHub Packages, configure the scope and a token
with `read:packages`:

```sh
npm config set @aziron-ai:registry https://npm.pkg.github.com
npm config set //npm.pkg.github.com/:_authToken YOUR_GITHUB_TOKEN
npm install -g '@aziron-ai/atlas@<available-version>'
atlas version
```

## Release Archives

Use a release archive when no package manager is available, on air-gapped
hosts, or when you need to pin and checksum exact bytes. Choose the current
version and platform from
[GitHub Releases](https://github.com/aziron-ai/atlas/releases/latest):

```sh
VERSION=0.1.60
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
distribution's package manager to install it. For Atlas 0.1.60, use Homebrew,
public npm, or a release archive on Linux.

## Updates

Homebrew and public npm installations enable managed updates by default. Use
`atlas update status` to see your current version, installation channel, and
update policy. Run `atlas update apply` to apply an available update, or
`atlas update apply --yes` to confirm the upgrade in unattended scripts.

For a one-time upgrade from an older installation, see
[Upgrade and Uninstall](Upgrade-and-Uninstall).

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

Continue with [Getting Started](Getting-Started), or read
[Core Concepts](Core-Concepts) for the model behind the commands.

---
*Canonical page with the interactive docs: https://atlas.aziro.com/#docs/installation*
