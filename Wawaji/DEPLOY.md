# Deploying Wawaji

Wawaji is deployed automatically to GitHub Pages by [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml).

## How it works

- A push to `main` (or a manual `workflow_dispatch` run) starts the workflow.
- The workflow checks out the repository, configures Pages, uploads the `Wawaji/` folder as the Pages artifact, and deploys it to the `github-pages` environment.
- The published site is <https://chenxin199305.github.io/Wawaji/>.

Pushes that touch only the workflow or docs still redeploy the current site; pushes to other branches do not deploy.

## One-time repository setup

Pages must be enabled with `build_type: workflow` (Settings → Pages → Source: GitHub Actions), which has been done for this repository. Verify the configuration with:

```sh
gh api repos/chenxin199305/Wawaji/pages
```

The `build_type` field should read `workflow`. If Pages was never enabled, create it with:

```sh
gh api -X POST repos/chenxin199305/Wawaji/pages -f build_type=workflow
```

If the site already exists and the call conflicts (HTTP 409), update it instead:

```sh
gh api -X PUT repos/chenxin199305/Wawaji/pages --input - <<'JSON'
{"build_type": "workflow"}
JSON
```

## Permissions

The workflow requests `contents: read`, `pages: write`, and `id-token: write`; the deploy job is bound to the `github-pages` environment, which lets `actions/deploy-pages` obtain a short-lived OIDC token. The `pages` concurrency group cancels superseded runs so only the newest commit goes live.

## Notes

- GitHub Pages for a private repository requires a paid GitHub plan (Pro, Team, or Enterprise).
- The deployed artifact is the `Wawaji/` folder only, so nothing outside the game directory is published.
- To roll back, revert the offending commit on `main` and push; the workflow redeploys the previous content.
