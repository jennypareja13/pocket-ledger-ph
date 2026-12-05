import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://pocket-vault-bnpl.lovable.app";
const WORKER_SOURCE = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");

function loadDiscovery() {
  const context = vm.createContext({
    self: {
      location: { origin: ORIGIN },
      addEventListener() {},
    },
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
    Error,
    console,
  });

  vm.runInContext(
    WORKER_SOURCE + "\n;globalThis.__discoveryTest = { discoverDependencies };",
    context,
    { filename: "public/sw.js" },
  );

  return context as vm.Context & {
    __discoveryTest: {
      discoverDependencies: (assetUrl: string, source: string) => Promise<string[]>;
    };
  };
}

describe("public/sw.js asset discovery", () => {
  it("discovers template-literal dynamic imports", async () => {
    const worker = loadDiscovery();
    const dependencies = await worker.__discoveryTest.discoverDependencies(
      ORIGIN + "/assets/index.js",
      "import(`./auth-1.js`);",
    );

    expect(dependencies).toContain(ORIGIN + "/assets/auth-1.js");
  });

  it("discovers side-effect imports and from imports", async () => {
    const worker = loadDiscovery();
    const dependencies = await worker.__discoveryTest.discoverDependencies(
      ORIGIN + "/assets/index.js",
      'import"./side.js";\nexport { value } from"./dist.js";',
    );

    expect(dependencies).toContain(ORIGIN + "/assets/side.js");
    expect(dependencies).toContain(ORIGIN + "/assets/dist.js");
  });

  it("resolves bare Vite preload-map paths from the site root (SYNTHETIC fixture)", async () => {
    const worker = loadDiscovery();
    const dependencies = await worker.__discoveryTest.discoverDependencies(
      ORIGIN + "/assets/index.js",
      'const preload = ["assets/styles-7.css"];',
    );

    expect(dependencies).toContain(ORIGIN + "/assets/styles-7.css");
    expect(dependencies).not.toContain(ORIGIN + "/assets/assets/styles-7.css");
  });

  it("does not create a bogus asset reference from a regex-literal excerpt", async () => {
    const worker = loadDiscovery();
    const regexLiteralExcerpt =
      'var g=/^(?:\\s|[\\"[{\\d-]|fa)/,v="x";\\n' + 'const logo = "/logo.svg";';
const logo = "/logo.svg";`;
    const dependencies = await worker.__discoveryTest.discoverDependencies(
      ORIGIN + "/assets/index.js",
      regexLiteralExcerpt,
    );

    expect(dependencies).toEqual([]);
  });

  it("keeps the failure when dynamic imports exist but none can be parsed", async () => {
    const worker = loadDiscovery();

    await expect(
      worker.__discoveryTest.discoverDependencies(
        ORIGIN + "/assets/index.js",
        'import("./chunk-without-an-extension");',
      ),
    ).rejects.toThrow("Dynamic imports were present but could not be discovered.");
  });
});
