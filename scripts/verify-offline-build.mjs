import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import vm from "node:vm";

const outputRoot = resolve(".output");
const workerPath = resolve("public/sw.js");
const workerSource = readFileSync(workerPath, "utf8");

function findAssetDirectory(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const candidate = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "assets") return candidate;
      const nested = findAssetDirectory(candidate);
      if (nested) return nested;
    }
  }
  return null;
}

function findRootHtml(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const candidate = join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = findRootHtml(candidate);
      if (nested) return nested;
    } else if (entry.isFile() && entry.name === "index.html") {
      return candidate;
    }
  }
  return null;
}

function walkFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walkFiles(path) : [path];
  });
}

const assetDirectory = findAssetDirectory(outputRoot);
const htmlPath = findRootHtml(outputRoot);
if (!assetDirectory || !htmlPath) {
  throw new Error("Could not locate the production client assets directory and root index.html under .output.");
}

const origin = "https://pocketvault.invalid";
const assetFiles = walkFiles(assetDirectory);
const diskPaths = new Set(assetFiles.map((path) => "/" + relative(resolve(assetDirectory, ".."), path).split(sep).join("/")));
const html = readFileSync(htmlPath, "utf8");

const sandbox = {
  self: { location: { origin }, addEventListener() {} },
  URL,
  Request,
  Response,
  AbortController,
  setTimeout,
  clearTimeout,
  Date,
  Promise,
  Set,
  Map,
  Array,
  console,
};
vm.createContext(sandbox);
vm.runInContext(workerSource + "\n;globalThis.__offlineDiscovery = { discoverShellAssets, discoverDependencies };", sandbox, {
  filename: "public/sw.js",
});

const { discoverShellAssets, discoverDependencies } = sandbox.__offlineDiscovery;
const rootAssets = discoverShellAssets(html, origin + "/");
const queue = [...rootAssets];
const visited = new Set();
const errors = [];
const missingReferences = [];

while (queue.length > 0) {
  const href = queue.shift();
  if (visited.has(href)) continue;
  visited.add(href);
  const pathname = new URL(href).pathname;
  if (!diskPaths.has(pathname)) {
    missingReferences.push(pathname);
    continue;
  }
  const filePath = join(resolve(assetDirectory, ".."), pathname.slice(1));
  try {
    const dependencies = await discoverDependencies(href, readFileSync(filePath, "utf8"));
    for (const dependency of dependencies) {
      if (!visited.has(dependency)) queue.push(dependency);
    }
  } catch (error) {
    errors.push(pathname + ": " + (error instanceof Error ? error.message : String(error)));
  }
}

const unreached = [...diskPaths].filter((path) => !visited.has(origin + path)).sort();
process.stdout.write("Production assets on disk: " + diskPaths.size + "\n");
process.stdout.write("Assets reached by public/sw.js discovery: " + visited.size + "\n");
process.stdout.write("Unreached assets: " + (unreached.length ? unreached.join(", ") : "none") + "\n");
process.stdout.write("Discovery errors: " + (errors.length ? errors.join("\n") : "none") + "\n");
process.stdout.write("Discovered references missing on disk: " + (missingReferences.length ? missingReferences.join(", ") : "none") + "\n");

if (unreached.length || errors.length || missingReferences.length) {
  throw new Error("Offline asset discovery does not cover the complete production asset directory.");
}
