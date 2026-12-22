import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const patch = path.join(import.meta.dirname, "patch-openclaw-agent-git.mjs");
const date = "$(command -p date +%s)";
const fallback = `read_blame_clock() { blame_now=${date}; }`;

function runPatch(t, clock) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "git-shim-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ["date", "timeout"]) fs.symlinkSync(process.execPath, path.join(dir, name));
  const file = path.join(dir, "agent-git-shim-install-fixture.mjs");
  const source = [
    clock, "blame_timeout=$(command -p -v timeout)",
    '\\n${AGENT_GIT_SHIM}', String.raw`printf '"\\n'`, "command -p tail -n +3",
  ].join("\n");
  fs.writeFileSync(file, source);
  const result = spawnSync(process.execPath, [patch, dir, dir], { encoding: "utf8" });
  return { result, dir, source, patched: fs.readFileSync(file, "utf8") };
}

for (const [name, clock] of [
  ["direct reads", `blame_deadline=$((${date} + 5))\nremaining=$((blame_deadline - ${date}))`],
  ["uptime with date fallback", `read_blame_clock() { IFS=. read -r blame_now fraction < /proc/uptime; }\n${fallback}`],
]) {
  test(`Git blame clock: ${name}`, (t) => {
    const { result, dir, patched } = runPatch(t, clock);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(patched.startsWith(clock.replaceAll(date, "$(blame_date)")));
    assert.ok(patched.includes(`blame_date() { ${dir}/date +%s; }; blame_timeout_bin=${dir}/timeout`));
    const container = patched.slice(patched.indexOf("printf"));
    assert.ok(container.includes("command -p date +%s"));
    assert.ok(container.includes("command -p -v timeout"));
    assert.ok(!container.includes(dir));
  });
}

test("a lone date call outside the supported fallback fails without rewriting the installer", (t) => {
  const { result, source, patched } = runPatch(t, `blame_deadline=$((${date} + 5))`);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /unexpected Git shim/);
  assert.equal(patched, source);
});
