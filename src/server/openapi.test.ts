import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { BACKEND_ORIGIN } from "./config.ts";
import { createRouter } from "./router.ts";
import type { CacheStore } from "./cache.ts";

// The OpenAPI description is written by hand (ADR-0005); these tests keep it and the router in step.

interface OpenApiDocument {
  openapi: string;
  paths: Record<string, Record<string, unknown>>;
}

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

async function readSpec(): Promise<OpenApiDocument> {
  return parse(await readFile(new URL("./openapi.yaml", import.meta.url), "utf8")) as OpenApiDocument;
}

/** Each operation of the description as "METHOD /path". */
function specOperations(spec: OpenApiDocument): string[] {
  return Object.entries(spec.paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((key) => HTTP_METHODS.includes(key))
      .map((method) => `${method.toUpperCase()} ${path}`),
  );
}

/** Each versioned route of the router, read from its source: `path === "/api/v1/…" && method === "…"`. */
async function routerOperations(): Promise<string[]> {
  const source = await readFile(new URL("./router.ts", import.meta.url), "utf8");
  const routes = source.matchAll(/path === "(\/api\/v1\/[^"]+)" && method === "([A-Z]+)"/g);
  return [...routes].map(([, path, method]) => `${method} ${path}`);
}

const emptyCache: CacheStore = {
  get: () => Promise.resolve(null),
  set: () => Promise.resolve(),
  has: () => Promise.resolve(false),
  delete: () => Promise.resolve(),
};

it("the description is OpenAPI 3.x", async () => {
  const spec = await readSpec();

  expect(spec.openapi).toMatch(/^3\./);
});

it("the description and the router name the same operations", async () => {
  const spec = await readSpec();

  expect(specOperations(spec).sort()).toEqual((await routerOperations()).sort());
});

it("the router answers each operation of the description, not with 404", async () => {
  // Without parameters or body the terrain endpoints stop at validation, so Overpass is never called.
  const handler = createRouter({ allowedOrigins: [], cacheStore: emptyCache });

  for (const operation of specOperations(await readSpec())) {
    const [method, path] = operation.split(" ");
    const response = await handler(new Request(`${BACKEND_ORIGIN}${path}`, { method }));
    await response.text();

    expect(response.status, operation).not.toBe(404);
  }
});
