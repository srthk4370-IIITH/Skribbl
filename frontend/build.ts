import tailwind from "bun-plugin-tailwind";
import { rm, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

console.log(`bun ${Bun.version}`);

/**
 * HTML entrypoints in Bun.build landed in Bun 1.2. Cloudflare Pages' build
 * image ships an older Bun unless BUN_VERSION is set, and the failure it
 * produces otherwise says nothing about the real cause.
 */
const [major, minor] = Bun.version.split(".").map(Number);
if ((major ?? 0) < 1 || ((major ?? 0) === 1 && (minor ?? 0) < 2)) {
  console.error(
    `This build needs Bun 1.2 or newer for HTML entrypoints; this is ${Bun.version}.\n` +
      "On Cloudflare Pages set the BUN_VERSION environment variable to 1.3.14.",
  );
  process.exit(1);
}

const outdir = path.join(process.cwd(), "dist");
await rm(outdir, { recursive: true, force: true });

const entrypoints = [...new Bun.Glob("src/**/*.html").scanSync()];

/**
 * The API base is baked in at build time. Bun only inlines BUN_PUBLIC_* for the
 * dev server, so without this define a production bundle quietly ships
 * "http://localhost:3000" and the deployed site talks to nobody.
 */
const apiUrl = (process.env.BUN_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
console.log(`api base -> ${apiUrl}`);

/**
 * On a build server, shipping a bundle pointed at localhost is not a warning,
 * it is a broken deploy that looks fine until somebody opens the site.
 */
const onBuildServer = !!(process.env.CF_PAGES || process.env.CI || process.env.RAILWAY_ENVIRONMENT);
if (onBuildServer && !process.env.BUN_PUBLIC_API_URL) {
  console.error(
    "BUN_PUBLIC_API_URL is not set, so this build would point at localhost and\n" +
      "reach nothing. In Cloudflare Pages: Settings -> Environment variables ->\n" +
      "add BUN_PUBLIC_API_URL for BOTH Production and Preview, set to the\n" +
      "backend's public https URL, then retry the deployment.",
  );
  process.exit(1);
}

const result = await Bun.build({
  entrypoints,
  outdir,
  plugins: [tailwind],
  minify: true,
  target: "browser",
  sourcemap: "linked",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env.BUN_PUBLIC_API_URL": JSON.stringify(apiUrl),
  },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

// Entrypoints live in src/, so the shell lands at dist/src/index.html. Static
// hosts want it at the root.
const nested = path.join(outdir, "src", "index.html");
if (await Bun.file(nested).exists()) {
  await rename(nested, path.join(outdir, "index.html"));
}

/**
 * Client-side routing: /room/AB12CD is not a file, so every path has to serve
 * the shell or a refresh mid-game 404s. Cloudflare Pages and Netlify both read
 * this file; other hosts want their own rewrite rule.
 */
await writeFile(path.join(outdir, "_redirects"), "/*    /index.html   200\n");

for (const output of result.outputs) {
  console.log(` ${path.relative(process.cwd(), output.path)}  ${(output.size / 1024).toFixed(1)} KB`);
}
console.log("dist:", (await readdir(outdir)).join(", "));
