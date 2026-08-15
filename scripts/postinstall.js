#!/usr/bin/env node
/**
 * Apply RN patches and Expo workspace links.
 * Skip on Vercel / production web installs — those only need apps/web.
 */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

if (process.env.VERCEL === "1") {
  process.exit(0);
}

const root = path.resolve(__dirname, "..");
const binName = process.platform === "win32" ? "patch-package.cmd" : "patch-package";
const patchBin = path.join(root, "node_modules", ".bin", binName);

if (fs.existsSync(patchBin)) {
  const result = spawnSync(patchBin, [], { cwd: root, stdio: "inherit" });
  if (result.status) {
    process.exit(result.status);
  }
}

require("./link-mobile-workspace-deps.js");
