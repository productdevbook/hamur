import { readFileSync } from "node:fs"
import { dirname } from "node:path"
import type { BunPlugin } from "bun"
import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import type { ClientComponentSource, ServerComponentSource } from "hamur/adapter"
import { DiagnosticError } from "hamur/kit"
import { compileStep, hydrationStep, linkStep } from "./compile.ts"
import { angularHooks } from "./hmr.ts"
import { angularIslandUses } from "./island-only.ts"
import { markdownComponent } from "./markdown-page.ts"
import { svgComponent } from "./svg.ts"

const ANGULAR = [
  "@angular/core",
  "@angular/common",
  "@angular/compiler",
  "@angular/platform-browser",
  "@angular/platform-server",
  "@angular/compiler-cli",
] as const

interface Manifest {
  version: string
  peerDependencies?: Record<string, string>
}

const manifestOf = (name: string, from: string): { file: string; manifest: Manifest } => {
  const file = Bun.resolveSync(`${name}/package.json`, from)
  return { file, manifest: JSON.parse(readFileSync(file, "utf8")) as Manifest }
}

/** The core's peer check only asks that each peer resolves, so a wrong install would fail late inside the compiler. */
export function assertAngular(rootDir: string): void {
  const core = manifestOf("@angular/core", rootDir).manifest.version
  if (core.split(".")[0] !== "22")
    throw new DiagnosticError(
      "HAMUR_E4601",
      `@hamur/adapter-angular supports Angular 22: @angular/core ${core} is installed in ${rootDir}. Install it with: bun add ${ANGULAR.map((name) => `${name}@^22.3.0`).join(" ")}`,
    )
  for (const name of ANGULAR.slice(1)) {
    const { version } = manifestOf(name, rootDir).manifest
    if (version !== core)
      throw new DiagnosticError(
        "HAMUR_E4602",
        `@hamur/adapter-angular needs every @angular package at one version; found @angular/core ${core} and ${name} ${version} in ${rootDir}`,
      )
  }
  const cli = manifestOf("@angular/compiler-cli", rootDir)
  const range = cli.manifest.peerDependencies?.typescript ?? ">=6.0 <6.1"
  let typescript: string
  try {
    typescript = manifestOf("typescript", dirname(cli.file)).manifest.version
  } catch {
    typescript = manifestOf("typescript", rootDir).manifest.version
  }
  if (!Bun.semver.satisfies(typescript, range))
    throw new DiagnosticError(
      "HAMUR_E4603",
      `@hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is "${range}"); typescript ${typescript} is installed in ${rootDir}. Install it with: bun add -d typescript@~6.0.3`,
    )
}

/** A build drops Angular's dev-mode and JIT branches; `hamur dev` sets none, Bun.serve's dev bundler ignores them. */
export function angularDefines(target: "client" | "server"): BunPlugin {
  return {
    name: "hamur-angular-define",
    setup(build) {
      build.config.define = {
        ngDevMode: "false",
        ngJitMode: "false",
        ngI18nClosureMode: "false",
        ngServerMode: target === "server" ? "true" : "false",
        ...build.config.define,
      }
    },
  }
}

/** The module of a client-only or server-only component is a marker; the compile step writes the wrapper once the program knows the real component. */
const wrapper =
  (kind: "client" | "server") =>
  (component: ClientComponentSource | ServerComponentSource): { contents: string; extension: string } => ({
    contents: `/* hamur-angular-component ${JSON.stringify({ kind, name: component.name, target: component.target, ...(component.file === undefined ? {} : { file: component.file }) })} */\nexport default undefined;\n`,
    extension: ".ts",
  })

export default defineAdapter({
  name: "angular",
  contract: ADAPTER_CONTRACT,
  extensions: [".ts"],
  clientEntry: "@hamur/adapter-angular/runtime/client",
  serverEntry: "@hamur/adapter-angular/runtime/server",
  errorPage: "@hamur/adapter-angular/error-page",
  islandEntry: "@hamur/adapter-angular/runtime/island",
  plugins: (ctx) => {
    assertAngular(ctx.rootDir)
    return ctx.dev ? [] : [angularDefines(ctx.target)]
  },
  transforms: (ctx) => [
    compileStep(ctx),
    linkStep(ctx),
    ...(ctx.dev && ctx.target === "client" ? [hydrationStep()] : []),
  ],
  hooks: angularHooks,
  islandUses: angularIslandUses,
  peers: [...ANGULAR, "rxjs", "typescript"],
  stream: false,
  trustedTypesPolicies: ["angular", "angular#unsafe-bypass"],
  svgComponent,
  markdownComponent,
  clientComponent: { module: wrapper("client") },
  serverComponent: { module: wrapper("server") },
})
