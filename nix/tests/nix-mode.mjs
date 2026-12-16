import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runtimeModules } from "./runtime-modules.mjs";

const root = process.env.OPENCLAW_PACKAGE_ROOT;
const modules = runtimeModules(root);
async function entry(name) {
  const matches = modules.filter(({ source }) => source.includes(`function ${name}(`));
  assert.equal(matches.length, 1, name);
  const exports = await import(pathToFileURL(path.join(root, "dist", matches[0].name)));
  const fn = Object.values(exports).find((value) => typeof value === "function" && value.name === name);
  assert.ok(fn, name);
  return fn;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-nix-"));
try {
  const install = await entry("installAgentGitShim");
  const bin = path.join(tmp, "wrapper's bin");
  const git = process.env.NATIVE_GIT;
  const run = (...args) => execFileSync(git, args, { encoding: "utf8" });
  fs.writeFileSync(path.join(tmp, "git"), "#!/bin/sh\nexit 99\n", { mode: 0o755 });
  await install(bin, tmp + ":" + path.dirname(git));
  const shim = path.join(bin, "git");
  assert.equal(execFileSync(shim, ["--version"], { env: { PATH: tmp }, encoding: "utf8" }), run("--version"));

  // The container copies line three onward; only the host header may use store tools.
  const container = await entry("buildAgentGitShimInstallCommand");
  assert.match(container("/tmp/bin", shim), /command -p tail -n \+3 /);
  assert.doesNotMatch(fs.readFileSync(shim, "utf8").split("\n").slice(2).join("\n"), /\/nix\/store\//);

  const repo = path.join(tmp, "repo");
  const work = path.join(tmp, "work");
  run("init", "-q", repo);
  fs.writeFileSync(path.join(repo, "sample"), "line\n");
  run("-C", repo, "add", "sample");
  run("-C", repo, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "test");
  run("-C", repo, "worktree", "add", "--quiet", "--detach", work);
  run("-C", repo, "config", "remote.origin.partialclonefilter", "blob:none");
  const args = ["-C", work, "blame", "--", "sample"];
  const result = spawnSync("/bin/sh", ["-x", shim, ...args], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, run(...args));
  // Local blobs can mask a failed deadline calculation.
  assert.match(result.stderr, /\/bin\/timeout -k 1 [1-5] /);


  const resolve = await entry("resolveConfiguredPluginInstallContext");
  const records = { example: { source: "npm", spec: "example", installPath: path.join(tmp, "missing") } };
  for (const mode of ["0", "1"]) {
    const context = await resolve({
      cfg: {}, env: { HOME: tmp, OPENCLAW_NIX_MODE: mode, OPENCLAW_STATE_DIR: tmp },
      configuredPluginIds: new Set(["discord", "example"]),
      configuredChannelIds: new Set(), baselineRecords: records,
    });
    const candidates = context.collectInstallCandidates(records, new Set());
    if (mode === "1") assert.deepEqual(candidates, []);
    else assert.ok(candidates.some(({ pluginId }) => pluginId === "discord"));
    assert.ok(context.collectRecordedRepairs(records, new Set()).some(([id]) => id === "example"));
  }
  console.log("Nix mode: Git wrapper, install candidates and recorded repairs passed");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
