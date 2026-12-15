import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

// The libraries a module has an entry for: angular and qwik have none yet.
export const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html"] as const

const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

export interface NewModuleOptions {
  serverOnly?: boolean
}

function write(root: string, path: string, text: string): void {
  const file = join(root, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

function manifest(name: string, version: string, serverOnly: boolean): string {
  const exports: Record<string, string> = { ".": "./src/index.ts", "./server": "./src/server/index.ts" }
  if (!serverOnly) for (const library of LIBRARIES) exports[`./${library}`] = `./src/adapters/${library}.ts`
  const peerDependencies: Record<string, string> = { hamur: "workspace:*" }
  const peerDependenciesMeta: Record<string, { optional: true }> = {}
  if (!serverOnly) {
    for (const library of LIBRARIES) {
      peerDependencies[`@hamur/adapter-${library}`] = "workspace:*"
      peerDependenciesMeta[`@hamur/adapter-${library}`] = { optional: true }
    }
    peerDependencies.vue = "^3.5.44"
    peerDependencies["solid-js"] = "^2.0.4"
    peerDependenciesMeta.vue = { optional: true }
    peerDependenciesMeta["solid-js"] = { optional: true }
  }
  const body: Record<string, unknown> = {
    name: `@hamur/${name}`,
    version,
    type: "module",
    license: "MIT",
    exports,
    peerDependencies,
  }
  if (!serverOnly) body.peerDependenciesMeta = peerDependenciesMeta
  return `${JSON.stringify(body, null, 2)}\n`
}

function docsPage(name: string, serverOnly: boolean): string {
  const lines = [
    `# \`@hamur/${name}\``,
    "",
    `The first-party ${name} module. Add it to \`modules\` and set its options under the \`${name}\` config key.`,
    "",
    "### `default`",
    "",
    `The module, as \`defineModule({ meta: { name: "${name}", configKey: "${name}" } })\`.`,
    "",
    `## \`@hamur/${name}/server\``,
    "",
  ]
  if (!serverOnly) {
    lines.push(`## ${LIBRARIES.map((library) => `\`@hamur/${name}/${library}\``).join(", ")}`, "")
  }
  return lines.join("\n")
}

function readme(name: string): string {
  return [
    `# @hamur/${name}`,
    "",
    `The first-party ${name} module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It has no dependency.`,
    "",
    "## Install",
    "",
    "```sh",
    `bun add @hamur/${name}`,
    "```",
    "",
    `Add it to \`modules\` in \`hamur.config.ts\` and set the \`${name}\` key.`,
    "",
    "## Docs",
    "",
    `[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/${name}). MIT license.`,
    "",
  ].join("\n")
}

function insertAfter(text: string, anchor: RegExp, entries: string[]): string {
  const match = anchor.exec(text)
  if (!match) throw new Error(`no ${anchor} in tsconfig`)
  const end = match.index + match[0].length
  const next = /^[ \t]*/.exec(text.slice(end).replace(/^\n/, ""))![0]
  const indent = next || "    "
  const body = entries.map((entry) => `${indent}${entry}`).join(",\n")
  return `${text.slice(0, end)}\n${body},${text.slice(end)}`
}

function addPaths(text: string, paths: Record<string, string>): string {
  const wildcard = /^([ \t]*)"@hamur\/adapter-\*":/m.exec(text)
  if (!wildcard) throw new Error('no "@hamur/adapter-*" path in tsconfig')
  const indent = wildcard[1]!
  const inline = /^[ \t]*"@hamur\/adapter-\*":\s*\["/m.test(text)
  const lines = Object.entries(paths).map(([specifier, target]) =>
    inline
      ? `${indent}"${specifier}": ["${target}"],\n`
      : `${indent}"${specifier}": [\n${indent}  "${target}"\n${indent}],\n`,
  )
  return text.slice(0, wildcard.index) + lines.join("") + text.slice(wildcard.index)
}

function edit(root: string, file: string, change: (text: string) => string): void {
  const path = join(root, file)
  writeFileSync(path, change(readFileSync(path, "utf8")))
}

export function newModule(root: string, name: string, options: NewModuleOptions = {}): void {
  const serverOnly = options.serverOnly ?? false
  if (!NAME.test(name) || name === "hamur" || name.startsWith("adapter-")) {
    throw new Error(
      `"${name}" is not a module name: use lowercase letters, digits and hyphens, not "hamur" or "adapter-*"`,
    )
  }
  const dir = `packages/${name}`
  if (existsSync(join(root, dir))) throw new Error(`${dir} already exists`)

  const { version } = JSON.parse(readFileSync(join(root, "packages/hamur/package.json"), "utf8")) as { version: string }
  write(root, `${dir}/package.json`, manifest(name, version, serverOnly))
  write(root, `${dir}/README.md`, readme(name))
  write(root, `${dir}/src/index.ts`, `export { default } from "./module.ts"\n`)
  write(
    root,
    `${dir}/src/module.ts`,
    `import { defineModule } from "hamur/kit"\n\nexport default defineModule({\n  meta: { name: "${name}", configKey: "${name}" },\n  setup() {},\n})\n`,
  )
  write(root, `${dir}/src/server/index.ts`, "export {}\n")
  write(
    root,
    `${dir}/src/module.test.ts`,
    `import { expect, test } from "bun:test"\nimport module from "./index.ts"\n\ntest("the module is named ${name}", () => {\n  expect(module.meta).toEqual({ name: "${name}", configKey: "${name}" })\n})\n`,
  )
  if (!serverOnly) for (const library of LIBRARIES) write(root, `${dir}/src/adapters/${library}.ts`, "export {}\n")
  write(root, `apps/web/content/14-api-reference/${name}.md`, docsPage(name, serverOnly))

  edit(root, "tsconfig/core.json", (text) => {
    let out = addPaths(text, {
      [`@hamur/${name}`]: `../${dir}/src/index.ts`,
      [`@hamur/${name}/server`]: `../${dir}/src/server/index.ts`,
    })
    out = insertAfter(out, /"include":\s*\[/, [`"../${dir}/src"`])
    if (!serverOnly) out = insertAfter(out, /"exclude":\s*\[/, [`"../${dir}/src/adapters"`])
    return out
  })
  if (serverOnly) return
  for (const library of LIBRARIES) {
    edit(root, `tsconfig/${library}.json`, (text) => {
      const out = addPaths(text, {
        [`@hamur/${name}`]: `../${dir}/src/index.ts`,
        [`@hamur/${name}/server`]: `../${dir}/src/server/index.ts`,
        [`@hamur/${name}/${library}`]: `../${dir}/src/adapters/${library}.ts`,
      })
      return insertAfter(out, /"include":\s*\[/, [`"../${dir}/src/adapters/${library}.ts"`])
    })
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const serverOnly = args.includes("--server-only")
  const names = args.filter((arg) => !arg.startsWith("--"))
  if (names.length !== 1 || args.some((arg) => arg.startsWith("--") && arg !== "--server-only")) {
    console.error("usage: bun scripts/new-module.ts <name> [--server-only]")
    process.exit(1)
  }
  try {
    newModule(join(import.meta.dir, ".."), names[0]!, { serverOnly })
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
  console.log(`wrote packages/${names[0]}; run bun install to link it`)
}
