# Max Win (standalone workspace)

This repository contains the **Max Win** SvelteKit game under `apps/maxwin`, plus the **shared workspace packages** from the Stake `web-sdk` monorepo that the game imports (`state-shared`, `pixi-svelte`, `rgs-requests`, UI packages, etc.). It is a **snapshot** you can move or publish independently; it is not wired as a submodule of `web-sdk`.

## Prerequisites

- **Node.js** ≥ 22.16 (matches parent monorepo `engines`)
- **pnpm** 10.x (`package.json` declares `"packageManager": "pnpm@10.5.0"` — enable via [Corepack](https://nodejs.org/api/corepack.html): `corepack enable`)

## First-time setup

From the **repository root** (the folder that contains `pnpm-workspace.yaml`):

```bash
pnpm install
```

### `pixi-svelte` build output

The `pixi-svelte` package is consumed from its **`dist/`** folder. This snapshot includes `dist/` if it was present when the copy was made. If `packages/pixi-svelte/dist` is missing or you change library sources, rebuild:

```bash
pnpm build:pixi-svelte
```

### Environment variables

```bash
cp apps/maxwin/.env.example apps/maxwin/.env
```

Edit `apps/maxwin/.env` if you use optional `PUBLIC_*` variables (see `packages/envs`). Session URLs (e.g. `sessionID`, `rgs_url`) normally come from the **launcher / query string**, not from `.env`.

## Dev server

```bash
pnpm dev
```

Default dev script runs `vite dev` for the **maxwin** app (see `apps/maxwin/package.json`; host/port flags may apply).

## Production build

```bash
pnpm build
```

This runs `apps/maxwin`’s production script (`node ./scripts/build-production.mjs`), which builds with Vite and copies output under **`deploy/build_stake_<timestamp>/`** at **this repo root** (see `apps/maxwin/scripts/build-production.mjs`).

Preview static output:

```bash
pnpm preview
```

## Lint & format

```bash
pnpm lint
pnpm format
```

Formatting uses Prettier with `--ignore-path` pointing at the repo-root `.prettierignore`.

## Storybook

```bash
pnpm storybook
```

Uses the configuration wired in `apps/maxwin` / shared storybook packages (`components-storybook`, `config-storybook`).

## Layout

| Path | Purpose |
|------|---------|
| `apps/maxwin/` | Game: routes, `src/`, `static/` assets, `assets/` (bundled art/audio), Vite/SvelteKit config |
| `packages/*` | Shared libraries copied from `web-sdk` (same `workspace:*` names as in the monorepo) |

## Updating from upstream `web-sdk`

There is no automated sync. To refresh:

1. In `web-sdk`, make your changes.
2. Re-copy `apps/maxwin` and the transitive workspace packages (everything `maxwin` depends on via `workspace:*`), or cherry-pick folders.
3. Run `pnpm install` and verify `pnpm dev` / `pnpm build`.

## License

MIT (aligned with package metadata in the source tree).
