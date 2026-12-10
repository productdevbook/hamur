import { readFileSync } from "node:fs"
import { join } from "node:path"
import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import type { ClientComponentSource } from "hamur/adapter"
import { serverComponentModule } from "hamur/adapter/build"
import { DiagnosticError } from "hamur/kit"
import { markdownComponent } from "./markdown-page.ts"
import { mdx } from "./mdx-page.ts"
import { optimizeStep } from "./optimize.ts"
import { qwikHooks, renderImports, segmentsPlugin } from "./segments.ts"
import { svgComponent } from "./svg.ts"

/** The one Qwik 2 release candidate the adapter is tested on; `^2.0.0` once 2.0.0 is released. */
export const QWIK_RANGE = "2.0.0-rc.6"

const readJson = (file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>

/** The core's peer check only asks that `@qwik.dev/core` resolves; a missing one is left to it. */
export function assertQwik(rootDir: string): void {
  let manifest: string
  try {
    manifest = Bun.resolveSync("@qwik.dev/core/package.json", rootDir)
  } catch {
    return
  }
  const version = String(readJson(manifest).version)
  if (!Bun.semver.satisfies(version, QWIK_RANGE))
    throw new DiagnosticError(
      "HAMUR_E4701",
      `@hamur/adapter-qwik supports @qwik.dev/core ${QWIK_RANGE}: ${version} is installed in ${rootDir}. Install it with: bun add @qwik.dev/core@${QWIK_RANGE}`,
    )
  let app: Record<string, unknown> = {}
  try {
    app = readJson(join(rootDir, "package.json"))
  } catch {}
  const listed = [app.dependencies, app.devDependencies].some(
    (deps) => typeof deps === "object" && deps !== null && "@builder.io/qwik" in deps,
  )
  if (listed)
    throw new DiagnosticError(
      "HAMUR_E4702",
      `@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@${QWIK_RANGE} migrate-v2 and remove @builder.io/qwik`,
    )
}

const RUNTIME = "@hamur/adapter-qwik/component"

/** The server's module gives the component's name, never its file, so the server build holds none of its code; the client's loads the file. */
function clientComponentModule({ name, target, file }: ClientComponentSource): { contents: string; extension: string } {
  const from = `import { clientComponent } from ${JSON.stringify(`${RUNTIME}/${target}`)};\n`
  const contents =
    target === "client" && file !== undefined
      ? `${from}export default clientComponent(() => import(${JSON.stringify(file)}));\n`
      : `${from}export default clientComponent(${JSON.stringify(name)});\n`
  return { contents, extension: ".js" }
}

export default defineAdapter({
  name: "qwik",
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx", ".jsx"],
  jsx: { runtime: "automatic", importSource: "@qwik.dev/core" },
  clientEntry: "@hamur/adapter-qwik/client",
  serverEntry: "@hamur/adapter-qwik/server",
  plugins: (ctx) => {
    assertQwik(ctx.rootDir)
    return [segmentsPlugin(ctx)]
  },
  transforms: (ctx) => [optimizeStep(ctx)],
  hooks: qwikHooks,
  peers: ["@qwik.dev/core"],
  resumes: true,
  svgComponent,
  markdownComponent,
  mdx,
  serverComponent: { module: (component) => serverComponentModule(component, "@hamur/adapter-qwik/component") },
  clientComponent: { module: clientComponentModule },
  renderImports,
})
