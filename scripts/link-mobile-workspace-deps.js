#!/usr/bin/env node
/**
 * npm workspaces hoist `expo` to the repo root. `npx expo` run from apps/mobile
 * only resolves ./node_modules first, so Expo CLI fails with "module expo is not installed".
 * Symlink hoisted packages into apps/mobile/node_modules when missing.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const rootNM = path.join(root, "node_modules");
const mobileNM = path.join(root, "apps", "mobile", "node_modules");

function linkPackage(pkg) {
  const src = path.join(rootNM, pkg);
  const dest = path.join(mobileNM, pkg);
  if (!fs.existsSync(src)) {
    return;
  }
  fs.mkdirSync(mobileNM, { recursive: true });
  if (fs.existsSync(dest)) {
    try {
      const st = fs.lstatSync(dest);
      if (st.isSymbolicLink()) {
        const resolved = fs.realpathSync(dest);
        if (resolved === fs.realpathSync(src)) {
          return;
        }
        fs.unlinkSync(dest);
      } else {
        return;
      }
    } catch {
      return;
    }
  }
  const rel = path.relative(path.dirname(dest), src);
  fs.symlinkSync(rel, dest, "dir");
}

linkPackage("expo");
