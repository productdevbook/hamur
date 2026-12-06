import { readdirSync, readFileSync, statSync } from "node:fs"
import { basename, extname, join, relative, sep } from "node:path"
import { diagnostic, type VirtualModule } from "hamur/kit"

export interface MailTemplateFile {
  name: string
  file: string
}

const TEMPLATE_NAME = /^[A-Z][A-Za-z0-9]*$/
const scanners: Record<string, Bun.Transpiler> = {
  ".ts": new Bun.Transpiler({ loader: "ts" }),
  ".js": new Bun.Transpiler({ loader: "js" }),
  ".tsx": new Bun.Transpiler({ loader: "tsx" }),
  ".jsx": new Bun.Transpiler({ loader: "jsx" }),
}
const COMMENT = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm
const STYLE = /<style[\s>]/i

const slashes = (path: string): string => path.split(sep).join("/")

/** The templates of the app's `mail/` folder, then each layer's in order; the first of a name wins. A script without a default export is a helper. */
export function scanTemplates(srcDirs: string[], extensions: string[]): MailTemplateFile[] {
  const found = new Map<string, MailTemplateFile>()
  for (const srcDir of srcDirs) {
    const dir = join(srcDir, "mail")
    let entries: string[]
    try {
      entries = readdirSync(dir).sort()
    } catch {
      continue
    }
    for (const ext of extensions) {
      for (const entry of entries) {
        const name = basename(entry, ext)
        const file = join(dir, entry)
        if (extname(entry) !== ext || !TEMPLATE_NAME.test(name) || found.has(name) || !statSync(file).isFile()) continue
        const scanner = scanners[ext]
        if (scanner && !scanner.scan(readFileSync(file)).exports.includes("default")) continue
        found.set(name, { name, file })
      }
    }
  }
  return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** The warning of each template with a `<style>` block. */
export function styleWarnings(rootDir: string, templates: MailTemplateFile[]): string[] {
  return templates
    .filter(({ file }) => STYLE.test(readFileSync(file, "utf8").replace(COMMENT, "")))
    .map(({ file }) =>
      diagnostic(
        "HAMUR_W6707",
        `${slashes(relative(rootDir, file))} has a <style> block; mail clients drop it, so write styles inline`,
      ),
    )
}

/** `#hamur/mail/templates`: per name, a lazy import of the server build, and the adapter's `renderComponent` when there is a template. */
export function templatesModule(
  templates: MailTemplateFile[],
  serverEntry: () => string,
  module: Pick<VirtualModule, "importPath">,
): string {
  const entries = templates.map(
    ({ name, file }) => `  ${name}: () => import(${JSON.stringify(module.importPath(file))}),\n`,
  )
  return [
    templates.length
      ? `export { renderComponent } from ${JSON.stringify(module.importPath(serverEntry()))};`
      : "export const renderComponent = undefined;",
    `export const templates = {\n${entries.join("")}};`,
    "",
  ].join("\n")
}

/** A Vue component's `$props`, the second parameter of a Svelte component, else the first parameter of a function component. */
const PROPS = `type MailProps<T> = T extends abstract new (...args: never) => { $props: infer P }
  ? P
  : T extends (...args: infer A) => unknown
    ? A extends [unknown, infer P, ...unknown[]]
      ? P
      : A extends [(infer P)?, ...unknown[]]
        ? P
        : never
    : never;`

/** The inputs of an Angular component; their types do not say which are required. */
const ANGULAR_PROPS = `import type { InputSignalWithTransform } from "@angular/core";

type MailProps<T> = T extends abstract new (...args: never) => infer C
  ? {
      [K in keyof C as C[K] extends InputSignalWithTransform<any, any>
        ? K
        : C[K] extends (...args: never) => unknown
          ? never
          : K]?: C[K] extends InputSignalWithTransform<any, infer W> ? W : C[K];
    }
  : never;`

/** `.hamur/types/mail.d.ts`, each template's props in `MailTemplates`. */
export function templateTypes(templates: MailTemplateFile[], typesDir: string, library: string): string {
  if (!templates.length) return "export {};\n"
  return [
    library === "angular" ? ANGULAR_PROPS : PROPS,
    "",
    `declare module "@hamur/mail" {`,
    "  interface MailTemplates {",
    ...templates.map(
      ({ name, file }) =>
        `    ${name}: MailProps<typeof import(${JSON.stringify(slashes(relative(typesDir, file)))}).default>;`,
    ),
    "  }",
    "}",
    "",
    "export {};",
    "",
  ].join("\n")
}
