# Atlas documentation website

The public Atlas website and user guides, published with GitHub Pages.

- [Website](https://atlas.aziro.com/)
- [Documentation](https://atlas.aziro.com/docs/)
- [Getting started](https://atlas.aziro.com/docs/getting-started/)
- [GitHub Pages address](https://aziron-ai.github.io/atlas/) (redirects to the custom domain)

The previous repository is retained privately as `aziron-ai/atlas-arch`. This fresh public repository hosts the website and documentation.

## Install Atlas

Homebrew can strip `DO_NOT_TRACK` and `ATLAS_NO_ANALYTICS` before the cask
runs. To avoid the install analytics request, use a release archive and verify
it against `checksums.txt`.

```sh
brew install --cask aziron-ai/atlas/atlas
```

If Homebrew asks for trust, review the [cask](https://github.com/aziron-ai/homebrew-atlas/blob/main/Casks/atlas.rb) and follow the [installation guide](https://atlas.aziro.com/docs/installation/).

```sh
npm install -g @aziron/atlas
```

Check `npm view @aziron/atlas version` for the npm release. You can also download the [0.1.60 archives and checksums](https://github.com/aziron-ai/atlas/releases/tag/v0.1.60).

## What changed in 0.1.60

Atlas 0.1.60 refreshes the managed Claude and Codex skills together, including
recognized older copies. If the assistant opens a folder with several
repositories, Atlas uses a clear checkout hint or lists the possible
workspaces.

Run `atlas bootstrap --review` after upgrading to refresh your integration and
review permissions. Reconnect Atlas or restart the client to load the new
server in open chats.

After an edit, a definition may still reflect the previous version. Repeated
edits in a linked worktree can also leave definitions stale. Check the current
line with a text query or refresh the index in the intended checkout.

From your checkout, run `atlas index .` and then `atlas status`.
See the [installation guide](https://atlas.aziro.com/docs/installation/),
[upgrade guide](https://atlas.aziro.com/docs/upgrade/) and
[MCP query examples](https://atlas.aziro.com/docs/mcp/).

## Publishing

GitHub Pages serves the root of the `main` branch. The `CNAME` file connects the site to `atlas.aziro.com`, and `.nojekyll` keeps the committed site assets intact.

## Editing

The website source is in `src/`; the Markdown guides are in `content/docs/`. Install the locked dependencies with `npm ci`, then run `npm run build` after changing website or guide content. Commit the generated `index.html`, `docs/`, and `assets/` files along with the source changes.

## License

Apache License 2.0. See [LICENSE](LICENSE).
