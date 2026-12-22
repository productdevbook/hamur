import { cp, rm } from "node:fs/promises"
import { join } from "node:path"
import hamurPackage from "../../package.json" with { type: "json" }
import type { HamurContext } from "../build/context.ts"
import { assetsPath } from "../build/asset-name.ts"

const AMPLIFY_ENTRY = `import { fileURLToPath } from "node:url";
// the node entry listens only when it is the process's main script
process.argv[1] = fileURLToPath(new URL("./server/index.mjs", import.meta.url));
await import("./server/index.mjs");
`

/** The deploy manifest of Amplify Hosting; `routes` holds at most 25 items, so it never lists public files. */
export function amplifyManifest(hamur: HamurContext): Record<string, unknown> {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const compute = { kind: "Compute", src: "default" }
  return {
    version: 1,
    framework: { name: "hamur", version: hamurPackage.version },
    routes: [
      ...(assetsPath(hamur)
        ? [
            {
              path: `${base}/${assetsPath(hamur)}*`,
              target: { kind: "Static", cacheControl: "public, max-age=31536000, immutable" },
              fallback: compute,
            },
          ]
        : []),
      { path: `${base}/*.*`, target: { kind: "Static" }, fallback: compute },
      { path: "/*", target: compute },
    ],
    computeResources: [{ name: "default", runtime: "nodejs24.x", entrypoint: "index.mjs" }],
  }
}

/** `.amplify-hosting/`: `static/` (the public files under the base path), `compute/default/` (the node entry beside `server/` and `public/`) and `deploy-manifest.json`. */
export async function finalizeAwsAmplify(hamur: HamurContext): Promise<void> {
  const { rootDir, outputDir } = hamur.options
  const dir = join(rootDir, ".amplify-hosting")
  await rm(dir, { recursive: true, force: true })
  const base = hamur.options.app.baseURL.replace(/^\/+|\/+$/g, "")
  await cp(join(outputDir, "public"), join(dir, "static", ...base.split("/").filter(Boolean)), { recursive: true })
  const compute = join(dir, "compute/default")
  await cp(join(outputDir, "server"), join(compute, "server"), { recursive: true })
  await cp(join(outputDir, "public"), join(compute, "public"), { recursive: true })
  await Bun.write(join(compute, "index.mjs"), AMPLIFY_ENTRY)
  await Bun.write(join(dir, "deploy-manifest.json"), `${JSON.stringify(amplifyManifest(hamur), null, 2)}\n`)
}
