// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { existsSync, writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// `vite preview` (de productiepreview) laadt dist/server/server.js. De prerender-shim
// die de tooling daarvoor schrijft wordt na de build weer verwijderd; deze plugin
// schrijft hem terug zodat de preview de nitro-server kan laden.
function keepPreviewShim() {
  return {
    name: "keep-preview-shim",
    enforce: "post" as const,
    closeBundle() {
      const serverDir = resolve(__dirname, "dist/server");
      const entry = resolve(serverDir, "index.mjs");
      if (!existsSync(entry)) return;
      let vars = {};
      try {
        const wrangler = JSON.parse(readFileSync(resolve(serverDir, "wrangler.json"), "utf8"));
        if (wrangler?.vars && typeof wrangler.vars === "object" && !Array.isArray(wrangler.vars)) vars = wrangler.vars;
      } catch { /* geen wrangler.json: lege env */ }
      const shim = `import server from "./index.mjs";

const env = ${JSON.stringify(vars)};
const ctx = { waitUntil() {}, passThroughOnException() {}, props: {} };

export default {
  fetch(request) {
    Object.defineProperty(request, "ip", { value: undefined, writable: true, configurable: true });
    return server.fetch(request, env, ctx);
  },
};
`;
      mkdirSync(serverDir, { recursive: true });
      writeFileSync(resolve(serverDir, "server.js"), shim);
    },
  };
}

export default defineConfig({
  vite: { plugins: [keepPreviewShim()] },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    // Prerender on build: this is what makes the production preview work —
    // the build then writes the preview server shim (dist/server/server.js)
    // that `vite preview` loads.
    prerender: { enabled: true },
  },
});
