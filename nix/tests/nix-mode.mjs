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

  // The Nix sandbox has no /usr/bin. Use the build tools as the container's
  // default search path for command -p, without changing either generated script.
  const tools = path.join(tmp, "tools");
  fs.mkdirSync(tools);
  fs.symlinkSync(git, path.join(tools, "git"));
  const bashEnv = path.join(tmp, "container-env");
  fs.writeFileSync(bashEnv, 'command() { if [[ $1 == -p ]]; then shift; fi; builtin command "$@"; }\n');
  const env = { ...process.env, PATH: tools + ":" + process.env.PATH, BASH_ENV: bashEnv };
  const container = await entry("buildAgentGitShimInstallCommand");
  const containerBin = path.join(tmp, "container");
  execFileSync("bash", ["-c", container(containerBin, shim)], { env });
  const copied = path.join(containerBin, "git");
  assert.doesNotMatch(fs.readFileSync(copied, "utf8"), /\/nix\/store\//);

  const repo = path.join(tmp, "repo");
  const work = path.join(tmp, "work");
  run("init", "-q", repo);
  fs.writeFileSync(path.join(repo, "sample"), "line\n");
  run("-C", repo, "add", "sample");
  run("-C", repo, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "test");
  run("-C", repo, "worktree", "add", "--quiet", "--detach", work);
  run("-C", repo, "config", "remote.origin.partialclonefilter", "blob:none");
  const args = ["-C", work, "blame", "--", "sample"];
  const expected = run(...args);
  function checkBlame(shell, wrapper, env) {
    const result = spawnSync(shell, ["-x", wrapper, ...args], { encoding: "utf8", env });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, expected);
    // Local blobs can mask a failed lookup. Match execution, not "set -- ...".
    assert.match(result.stderr, /^\++ (?:\w+=\S* )*\/\S+\/timeout -k 1 [1-5] \S+\/git /m);
  }
  checkBlame("/bin/sh", shim);
  checkBlame("bash", copied, env);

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
