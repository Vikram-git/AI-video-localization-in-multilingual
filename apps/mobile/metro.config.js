const fs = require("fs");
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// npm workspaces hoist `expo` to the repo root — Metro must resolve and watch it.
config.watchFolders = [...new Set([...(config.watchFolders ?? []), workspaceRoot])];
const localNM = path.resolve(projectRoot, "node_modules");
const rootNM = path.resolve(workspaceRoot, "node_modules");
config.resolver.nodeModulesPaths = [
  localNM,
  rootNM,
  ...(config.resolver.nodeModulesPaths ?? []).filter((p) => p !== localNM && p !== rootNM),
];

// Hard-pin hoisted `expo` so @expo/metro-runtime's `import "expo"` always resolves.
const hoistedExpo = path.join(rootNM, "expo");
if (fs.existsSync(hoistedExpo)) {
  config.resolver.extraNodeModules = {
    ...(config.resolver.extraNodeModules ?? {}),
    expo: hoistedExpo,
  };
}

module.exports = withNativeWind(config, { input: "./global.css" });
