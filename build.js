// Builds the React UI and embeds it into a single json-tail binary.
// Usage: node build.js
const { execSync } = require("node:child_process");
const { join } = require("node:path");

const run = (command, cwd) =>
  execSync(command, { cwd, stdio: "inherit", windowsHide: true });

const dataDir = join(__dirname, "data");

run("npm ci", dataDir);
run("npm run build:client", dataDir);
run("go build -trimpath -ldflags=-s", __dirname);

console.log("build done");
