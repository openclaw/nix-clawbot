import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// The container copies the host wrapper starting at line three. Keep host
// paths on line two so containers can resolve their own tools.
const [, , dist, bin] = process.argv;
assert.match(bin, /^\/[\w./+-]+$/);
for (const tool of ["date", "timeout"]) fs.accessSync(path.join(bin, tool), fs.constants.X_OK);
const files = fs.readdirSync(dist).filter((name) => /^agent-git-shim-install-.*\.m?js$/.test(name));
assert.equal(files.length, 1, "expected one Git shim installer");
const file = path.join(dist, files[0]);
let source = fs.readFileSync(file, "utf8");

function replace(before, after, count = 1) {
  assert.equal(source.split(before).length - 1, count, `unexpected Git shim: ${before}`);
  source = source.replaceAll(before, () => after);
}

// The uptime clock shares one date fallback between the two deadline reads.
const date = "command -p date +%s";
const sharedFallback = source.includes(`read_blame_clock() { blame_now=$(${date}); }`);
replace(date, "blame_date", sharedFallback ? 1 : 2);
replace("$(command -p -v timeout)", "$blame_timeout_bin");
const body = '\\n${AGENT_GIT_SHIM}';
replace(body, `; blame_date() { ${bin}/date +%s; }; blame_timeout_bin=${bin}/timeout${body}`);
const container = String.raw`printf '"\\n'`;
replace(container, String.raw`printf '%s\\n' '"; blame_date() { command -p date +%s; }; blame_timeout_bin=$(command -p -v timeout || :)'`);
assert.ok(source.includes("command -p tail -n +3"), "expected container to skip the host header");
fs.writeFileSync(file, source);
