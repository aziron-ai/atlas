# Atlas

Atlas helps you and your coding assistant find definitions, callers and related code in your own repositories.

[Get started](https://atlas.aziro.com/docs/getting-started/) · [Upgrade and recovery](https://atlas.aziro.com/docs/upgrade/) · [All guides](https://atlas.aziro.com/docs/) · [Downloads](https://github.com/aziron-ai/atlas/releases/latest)

## Already using Atlas?

**Keep your index.** Start with the [upgrade checklist](https://atlas.aziro.com/docs/upgrade/#upgrade) to back up your settings and index, update through your existing channel and check a known definition. A routine upgrade does not require a full rebuild.

| What you see | Where to start |
| --- | --- |
| You need to decide whether to refresh, migrate or rebuild | [Check your index](https://atlas.aziro.com/docs/upgrade/#index) |
| The old version runs, a query fails or your assistant cannot connect | [Troubleshoot by symptom](https://atlas.aziro.com/docs/upgrade/#triage) |
| The upgrade failed or you need to go back | [Restore the matching version and index](https://atlas.aziro.com/docs/upgrade/#recover) |

## Install Atlas

Choose one method. The [installation guide](https://atlas.aziro.com/docs/installation/) covers project installs, existing downloads and assistant permissions.

### npm

Use Node.js 18 or later with the [public npm package](https://www.npmjs.com/package/@aziron/atlas).

```sh
npm install -g @aziron/atlas
atlas version
```

### Homebrew

Homebrew can discard settings that disable install analytics. To avoid the install request, use the archive option below. Review the [cask](https://github.com/aziron-ai/homebrew-atlas/blob/main/Casks/atlas.rb) if Homebrew requests trust.

```sh
brew install --cask aziron-ai/atlas/atlas
atlas version
```

### Python (pip)

Use a virtual environment with Python 3.9 or later. The [PyPI package](https://pypi.org/project/aziron-atlas/) includes the native CLI for macOS 26+ and Linux (glibc 2.17+) on x86-64 and ARM64, and Windows x64.

```sh
python -m pip install aziron-atlas
atlas --version
```

For a standalone command, use `pipx install aziron-atlas`. To connect an assistant, run `atlas bootstrap --review`.

### Release archive

Download the [archive for your system](https://github.com/aziron-ai/atlas/releases/latest) and `checksums.txt` from the same release. Compare the SHA-256 checksum before extracting the file. Follow the [installation steps](https://atlas.aziro.com/docs/installation/) to connect your assistant.

## Check your first repository

For a new project, open its root folder in a terminal and run the following commands.

```sh
atlas index .
atlas status
```

Check that the project and saved index match your checkout. Review [assistant setup and permissions](https://atlas.aziro.com/docs/assistants/) and try a [query](https://atlas.aziro.com/docs/mcp/) for a function you know.

## What's new in 0.1.62

When a local Atlas service is running, `atlas index .` and other relative paths now index the folder you run the command from. Earlier versions could index the folder where the service was started. Atlas also stops an update if its release source changes before installation.

Keep your existing indexes. If you indexed a relative path while a local service was running, run `atlas index .` from the intended checkout and confirm the project with `atlas status`. Reconnect your assistant after upgrading. If results disagree with the file, follow the [troubleshooting steps](https://atlas.aziro.com/docs/upgrade/#triage).

[Release history](https://atlas.aziro.com/docs/upgrade/#releases) · [Report a problem](https://github.com/aziron-ai/atlas/issues)

## License

This documentation site is covered by the [Apache License 2.0](LICENSE). See the license included with your Atlas download for the executable's terms.
