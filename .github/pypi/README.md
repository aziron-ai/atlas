# Atlas

Atlas is a command-line code search and navigation tool for developers and AI assistants. Find definitions, explore callers, and search across repositories.

## Install

Use Python 3.9 or later in a virtual environment, or run `pipx install aziron-atlas` for a standalone command.

```sh
python -m pip install aziron-atlas
atlas --version
```

Each wheel includes the native Atlas CLI for one platform. This release supports macOS 26 or later on Apple silicon and Intel, Linux with glibc 2.17 or later on x86-64 and ARM64, and Windows x64.

## Get started

From a repository, run `atlas index .` and then `atlas status`. For optional assistant setup, run `atlas bootstrap --review`. Installing the package alone leaves your assistant settings unchanged.

If another Atlas installation is on your PATH, use `python -m aziron_atlas --version` to check the copy in your current Python environment.

## Upgrade or remove

Upgrade with `python -m pip install --upgrade aziron-atlas`. Keep your existing indexes. Restart connected assistants after an upgrade.

If you configured assistants with this installation, review `atlas uninstall --dry-run` and use `atlas uninstall` to remove the managed integration before removing the package. Run `python -m pip uninstall aziron-atlas` to remove the CLI.

[Documentation](https://atlas.aziro.com/docs/) · [Upgrade and recovery](https://atlas.aziro.com/docs/upgrade/) · [Releases](https://github.com/aziron-ai/atlas/releases)
