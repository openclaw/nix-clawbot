# Packaging Invariants

This repo ships a working Nix package for OpenClaw users, not just a pin mirror.

## Product Surface

- The user-facing package is `openclaw`.
- `openclaw-gateway` is the runnable gateway for Linux and macOS. Stable pins
  use upstream's npm package/shrinkwrap by default; source builds remain for
  explicit source overrides.
- `openclaw-app` is the Darwin-only desktop app from upstream's public app artifact.
- Component outputs exist for modules, checks, and debugging. They are not separate product tracks.
- Do not add dogfood package tracks. If maintainers need to test an unreleased
  upstream source, use an explicit source override instead of adding another
  public flake output.
- Do not split the repo into separate desktop and server tracks.

## Nix Ownership

- OpenClaw owns product and runtime behavior.
- `nix-openclaw` owns batteries-included Nix packaging, Home Manager/NixOS/Darwin modules, runtime PATH/env injection, launchd/systemd wiring, and package-contract checks.
- `nix-openclaw-tools` owns packaging OpenClaw-adjacent CLI tools and plugin metadata. Consume it here; do not duplicate its package definitions here.
- Downstream system repos should only choose hosts, secrets, accounts, and enabled plugins. If downstream needs bespoke scripts to make a plugin or harness work, prefer fixing this repo or `nix-openclaw-tools`.
- Nix mode means Nix owns `openclaw.json`.
- The pinned Gateway must supply Nix-aware plugin ownership, Control UI hardlink policy, Doctor install suppression, host Git wrapper installation and MCP OAuth issuer binding upstream. Verify these behaviors on the pinned source and installed package without fingerprinting unrelated chunks. Keep dependency integrity checks and test both read-only and leased OAuth access.
- Bind only the host Git wrapper’s blame deadline to Nix coreutils. Containers copy the wrapper from line three and use their own tools. [OpenClaw 2026.12.18](https://github.com/openclaw/openclaw/pull/225166) uses `/proc/uptime` when available. Keep the host bindings until the fallback clock and `timeout` both work without system tools.
- Runtime config mutation belongs upstream in OpenClaw. Downstream patches here must be small, temporary, and removed after the pinned upstream release contains the fix.
- Generated config options come from the upstream core schema.
- Plugin-owned extension surfaces, such as `channels.<plugin-id>`, must remain accepted by the Home Manager module even when core does not type every plugin key.
- Runtime tool injection belongs here. If a plugin or battery is enabled, the active OpenClaw harness must see its CLI tools and required environment without asking downstream to expose those tools globally on the user PATH.
- OpenClaw runtime plugin roots belong here too. The Home Manager module consumes `runtimePlugins` catalog ids or locked `runtimePluginSources` and writes `plugins.load.paths` plus enabled entries. Tool-plugin flakes expose packages and skills; `openclawPlugin.plugins` is rejected.
- Raw npm/ClawHub plugin names are not batteries-included deployment config. Curated plugins packaged here must be exposed through packages/checks so CI validates them and consumers can build or cache them. Arbitrary user specs need a deterministic lock/hash-backed Nix builder so Nix reuses the user's store/cache and only rebuilds when the spec, lock, or hash changes.

## Build Contract

- OpenClaw uses the private `openclawPackages.nodejs_24` runtime (also `.#nodejs_24` for CI/updaters). It requires Node 24.22.1 or newer in the Node 24 line. When Nixpkgs predates 24.24.0, the package uses checksum-pinned official Node 24.24.0 archives, patches the Linux loader and npm interpreter paths for Nix, and retains the headers needed for offline native builds. Consumer Node attributes remain unchanged.

- Supply the private Node runtime through the OpenClaw package/check scope, not a Nixpkgs-wide override. Unrelated FFmpeg, GTK, and documentation dependencies must retain their upstream derivations so binary caches remain usable.
- The gateway package must include Control UI assets.
- No inline scripts or inline file contents in Nix code. Use repo scripts and explicit file paths.
- Keep runtime tools internal to the `openclaw` wrapper unless they are intentionally part of the public package surface.
- QMD backend integration is legacy-only: the generated `memory.backend` option must accept `"qmd"`. Keep legacy opt-in internal to the OpenClaw runtime PATH. Newer schemas reject retired QMD configuration without translating it; standalone CLI packaging and explicit model prewarming remain supported.
- The gateway npm wrapper lock (`nix/npm/openclaw/package-lock.json`) is resolved from scratch on every pin refresh, never updated in place: npm keeps stale nested transitive packages as targets of new direct dependency edges and drops the hoisted package, which `npm ci` then tries to fetch from the registry. The lock must be consumable without the registry; `nix/scripts/check-openclaw-npm-wrapper-lock.sh` proves that by re-running npm's resolver offline against an empty cache in a scratch copy, which must succeed and leave the lock byte-identical (subtrees upstream pins through `npm-shrinkwrap.json` are accepted), at pin time and before `npm ci` in the gateway build.
- Security lock contracts check all retained copies and dependency edges against the patched floors. OpenClaw 2026.11.6 still requires tar; 2026.12.2 may omit it only with a declared, resolvable fs-safe archive backend, which the installed archive gate exercises. Only the two npm CLI roots explicitly removed by the installer are excluded; their private shrinkwrap is not part of the gateway runtime.
- The npm gateway overrides OpenClaw 2026.12.17's parse5 8.0.1 pin. Keep all retained copies at 8.1.1 or later for [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84). Explicit source overrides use their own upstream locks.
- LinkeDOM 0.18.15 still requests htmlparser2 10, which resolves domutils 3.2.2. Use the gateway's htmlparser2 12 stack for LinkeDOM, check every retained domutils copy against the 4.1.0 floor, and exercise the installed parser and selector together.
- ACPX compatibility files are staged at build time from locked package inputs,
  not installed or repaired by npm at runtime.
- Lockless upstream runtime plugins are materialized from upstream npm package-lock evidence bound to the pinned release SHA and exact package name/version. Preserve the evidence lock bytes and hashes; normalize only build copies. Nothing resolves dependencies from live registry ranges. Local evidence overrides require explicit maintainer validation and cannot pass pure CI.
- Keep files under 400 lines unless a maintainer explicitly accepts the larger file.

## Investigations

### mcporter and QMD

- `mcporter` is an OpenClaw-owned optional MCP/CLI bridge, not a QMD requirement.
- Legacy OpenClaw QMD integration defaults to direct `qmd` CLI execution. Retired schemas do not support a QMD backend, even when the standalone CLI is installed.
- Package `mcporter` in `nix-openclaw-tools` as an optional tool when needed, but do not add it to the default `openclaw` runtime PATH just because QMD is bundled.
- On a legacy schema accepting `memory.qmd.mcporter.enabled = true`, nix-openclaw should make `mcporter` visible to that instance and require the matching mcporter server config for `qmd mcp`.

## Source overrides

Source builds fetch the locked workspace before building offline. An empty
`NIX_NPM_REGISTRY` defaults to `https://registry.npmjs.org/`; a non-empty operator
override is preserved. pnpm 11+ stores toolchain and workspace locks in separate
YAML documents. Completeness checks read the final workspace document, including
any actual workspace dependency named `pnpm`; Nix supplies the package manager.
The build restores fetcher-v4 SQLite indexes and reuses the fixed-output fetch's
supply-chain verification. Installs stay frozen and all package-manager commands
use the verified offline store.

The build invokes upstream's `build:package` script. Older source checkouts with
separate public `build` and `ui:build` scripts use those entry points. Upstream
owns compiler grouping, runtime staging, SDK declarations, and package assets.
Native rebuilds select the gateway's workspace dependency closure, including the
root, so unrelated extension installers cannot download dependencies during the
build.

Production deployment uses pnpm's package-file and workspace-dependency rules.
It preserves declared launchers and runtime helpers while excluding development
files, and package symlinks must remain valid after the build store is removed.
Both package routes share the Nix runtime layout: extension manifests, a canonical
`dist-runtime` alias, and the pinned ACPX bundle. The source wrapper invokes the
manifest's `openclaw` executable in Nix mode.

Build timestamps come from `SOURCE_DATE_EPOCH`. For the pinned source archive,
provenance records its full Git SHA; arbitrary source overrides are not stamped
with the default pin's identity.

Use upstream build resource controls or `NODE_OPTIONS`. The Nix TSDOWN override
forwards to `OPENCLAW_TSDOWN_MAX_OLD_SPACE_MB`; the separate Nix TSC override is
retired because the current upstream build has no independent tsc stage.
