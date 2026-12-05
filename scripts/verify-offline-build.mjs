import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import vm from "node:vm";

const outputRoot = resolve(".output");
const workerSource = readFileSync(resolve("public/sw.js"), "utf8");
const origin = "https://pocketvault.invalid";

function walkFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walkFiles(path) : [path];
  });
}

const outputFiles = walkFiles(outputRoot);
const manifestPath = outputFiles.find((path) =>
  /[\\/]server[\\/]_tanstack-start-manifest_v-[^\\/]+\\.mjs$/.test(path),
);
const routerPaths = outputFiles.filter((path) =>
  /[\\/]server[\\/]_ssr[\\/]router-[^\\/]+\\.mjs$/.test(path),
);
const assetDirectories = outputFiles
  .filter((path) => path.split(/[\\/]/).includes("assets"))
  .map((path) => path.slice(0, path.lastIndexOf(sep + "assets")))
  .filter((path, index, all) => all.indexOf(path) === index)
  .map((parent) => join(parent, "assets"));

if (!manifestPath) throw new Error("TanStack Start server manifest was not found under .output/server.");
if (routerPaths.length === 0) throw new Error("No .output/server/_ssr/router-*.mjs chunk was found.");

const assetDirectory = assetDirectories
  .map((directory) => ({ directory, files: walkFiles(directory) }))
  .filter(({ files }) => files.some((path) => /[\\/]index-[^\\/]+\\.js$/.test(path)))
  .sort((a, b) => b.files.length - a.files.length)[0];

if (!assetDirectory) {
  throw new Error("Could not locate the client assets directory containing the root index-*.js entry.");
}

const manifestSource = readFileSync(manifestPath, "utf8");
const scriptsEntry = manifestSource.match(/\\bscripts\\s*:\\s*\\[([\\s\\S]*?)\\]/);
if (!scriptsEntry) throw new Error("The TanStack Start manifest has no scripts entry.");
const scriptReferences = [...scriptsEntry[1].matchAll(/["']([^"']+\\.m?js(?:[?#][^"']*)?)["']/g)]
  .map((match) => match[1])
  .filter((value) => /(?:^|\\/)index-[^/]+\\.js(?:[?#]|$)/.test(value));

if (scriptReferences.length === 0) {
  throw new Error("The TanStack Start manifest scripts entry did not identify the root index-*.js script.");
}

const stylesheetReferences = new Set();
for (const routerPath of routerPaths) {
  const routerSource = readFileSync(routerPath, "utf8");
  for (const match of routerSource.matchAll(/["']([^"']+\\.css(?:[?#][^"']*)?)["']/g)) {
    const value = match[1];
    if (value.startsWith("/assets/") || value.startsWith("assets/")) {
      stylesheetReferences.add(value);
    }
  }
}

if (stylesheetReferences.size === 0) {
  throw new Error("The SSR router chunks did not expose a root /assets/ stylesheet reference.");
}

const assetRoot = resolve(assetDirectory.directory, "..");
const diskPaths = new Set(
  assetDirectory.files.map((path) => "/" + relative(assetRoot, path).split(sep).join("/")),
);
const rootReferences = [...scriptReferences, ...stylesheetReferences];
const syntheticRootHtml = rootReferences
  .map((value) => (value.endsWith(".css") ? '<link rel="stylesheet" href="' + value + '">' : '<script type="module" src="' + value + '"></script>'))
  .join("\\n");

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
vm.runInContext(
  workerSource + "\\n;globalThis.__offlineDiscovery = { discoverShellAssets, discoverDependencies };",
  sandbox,
  { filename: "public/sw.js" },
);

const { discoverShellAssets, discoverDependencies } = sandbox.__offlineDiscovery;
const rootAssets = discoverShellAssets(syntheticRootHtml, origin + "/");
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
  const filePath = join(assetRoot, pathname.slice(1));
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
process.stdout.write("Production assets on disk: " + diskPaths.size + "\\n");
process.stdout.write("Assets reached by public/sw.js discovery: " + visited.size + "\\n");
process.stdout.write("Unreached assets: " + (unreached.length ? unreached.join(", ") : "none") + "\\n");
process.stdout.write("Discovery errors: " + (errors.length ? errors.join("\\n") : "none") + "\\n");
process.stdout.write("Discovered references missing on disk: " + (missingReferences.length ? missingReferences.join(", ") : "none") + "\\n");

if (visited.size > 120) errors.push("Discovered asset set exceeds MAX_ASSET_ENTRIES (120).");
if (unreached.length || errors.length || missingReferences.length) {
  throw new Error("Offline asset discovery does not cover the complete production asset directory.");
}
