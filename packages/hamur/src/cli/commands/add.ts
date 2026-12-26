import { lstat } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"
import { readDoor } from "../../build/door.ts"
import { shownPath } from "../../build/paths.ts"
import { buildPage, ScanError } from "../../scan/pages.ts"
import { findConfigFile, loadConfig } from "../../config/load.ts"
import { importName } from "../../config/imports.ts"
import { jsxOf } from "../../build/source-scan.ts"
import { addModule } from "../config-edit.ts"
import { findFirstPartyModule } from "../modules.ts"
import {
  camelName,
  componentSource,
  errorSource,
  EXTENSIONS,
  handlerSource,
  isPageName,
  isReserved,
  layerSource,
  layoutSource,
  middlewareSource,
  moduleSource,
  pageSource,
  pluginSource,
  readKey,
  toolSource,
  type Library,
  type PageRead,
} from "../add-templates.ts"
import { insertDoorLine } from "../door-line.ts"
import { inputFields } from "../handler-input.ts"
import { readHandlers, spelled } from "../migrate/reads.ts"
import { suggest } from "../../shared/suggest.ts"
import { CliError, defineCommand, type OptionValues } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const TEMPLATES = ["page", "layout", "middleware", "plugin", "component", "error", "handler", "layer", "module", "tool"]
const NO_NAME = ["error"]
const METHODS = ["get", "post", "put", "patch", "delete", "query"]
const NAME_SEGMENT = /^[A-Za-z0-9_\-.[\]()@]+$/

const posix = (path: string): string => path.split(sep).join("/")

function checkName(name: string): void {
  const segments = name.split("/")
  if (segments.some((segment) => !NAME_SEGMENT.test(segment) || segment.includes(".."))) {
    throw new CliError(
      "HAMUR_E0172",
      diagnostic("HAMUR_E0172", { name, rule: 'use letters, digits and _ - . [ ] ( ) @ separated by "/"' }),
    )
  }
}

const addOptions = {
  force: { type: "boolean" },
  route: { type: "string" },
  method: { type: "string" },
  read: { type: "string" },
  debug: { type: "boolean" },
} as const

function checkFlags(template: string, values: OptionValues<typeof addOptions>): void {
  if (template !== "handler") {
    for (const flag of ["route", "method"] as const)
      if (values[flag] !== undefined) throw new CliError("HAMUR_E0173", diagnostic("HAMUR_E0173", { flag }))
  }
  if (template !== "page" && values.read !== undefined) throw new CliError("HAMUR_E0174", diagnostic("HAMUR_E0174", {}))
  const route = values.route
  if (route !== undefined && (typeof route !== "string" || !route.startsWith("/")))
    throw new CliError("HAMUR_E0175", diagnostic("HAMUR_E0175", { route: JSON.stringify(route) }))
  const method = values.method
  if (method !== undefined && (typeof method !== "string" || !METHODS.includes(method)))
    throw new CliError(
      "HAMUR_E0176",
      diagnostic("HAMUR_E0176", { METHODS: METHODS.join(", "), method: JSON.stringify(method) }),
    )
  if (typeof method === "string" && method !== "get" && method !== "post" && route === undefined)
    throw new CliError("HAMUR_E0177", diagnostic("HAMUR_E0177", { method }))
}

function exportedNames(door: string): Set<string> {
  const names = new Set<string>()
  for (const match of door.matchAll(/^\s*export\s*\{([^}]*)\}/gm)) {
    for (const part of match[1]!.split(",")) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop()
      if (name) names.add(name)
    }
  }
  for (const match of door.matchAll(/^\s*export\s+(?:const|let|var|function|class)\s+([\w$]+)/gm)) names.add(match[1]!)
  return names
}

function followsDoor(root: string, door: string, name: string): boolean {
  try {
    return readDoor(door, {
      owner: "#server",
      shown: (file) => shownPath(root, file),
      foreign: () => undefined,
      file: (specifier, from) => join(dirname(from), specifier),
    }).some((entry) => entry.name === name)
  } catch (error) {
    if (error instanceof ScanError) return false
    throw error
  }
}

interface NewRead extends PageRead {
  /** What is left to write in the input of the read. */
  hint?: string
}

/** The read of `handler` for the page `file` of `pagesDir`; a `CliError` when a page cannot read it. */
async function readOf(
  root: string,
  doorFile: string,
  pagesDir: string,
  file: string,
  handler: string,
): Promise<NewRead> {
  const refuse = (problem: string): CliError =>
    new CliError("HAMUR_E0286", diagnostic("HAMUR_E0286", { handler, problem }))
  const door = posix(relative(root, doorFile))
  const doorText = (await Bun.file(doorFile).exists()) ? await Bun.file(doorFile).text() : undefined
  const handlers = readHandlers(root, door, doorText)
  if (typeof handlers === "string") throw refuse(`${door} cannot be read: ${handlers}`)
  const found = handlers.get(handler)
  if (!found) {
    const near = suggest(handler, [...handlers.keys()])
    throw refuse(`${door} does not export it${near ? `; did you mean ${near}?` : ""}`)
  }
  if (found.problem) throw refuse(`it ${found.problem}`)
  if (isPageName(handler)) throw refuse("the page needs the name for itself; rename the handler")
  const params = spelled(buildPage(file, file.slice(file.lastIndexOf(".")), pagesDir).path)
  const page = posix(relative(root, join(pagesDir, file)))
  const key = readKey(handler)
  const fields = inputFields(await Bun.file(join(root, found.file)).text(), found.exported)
  const paramOf = (name: string) => params.find((each) => each.replace(/^\.{3}|\?$/g, "") === name)
  if (!fields || fields.some(({ name, value }) => value === undefined && paramOf(name)))
    return {
      key,
      handler,
      hint: `${found.file} does not say plainly what ${handler} takes; write its input in read(${handler}, …) of ${page} if it takes one`,
    }
  const given: string[] = []
  const missing: string[] = []
  const unlike: string[] = []
  for (const { name, optional, value } of fields) {
    const param = paramOf(name)
    if (param === undefined) {
      if (!optional) missing.push(name)
      continue
    }
    const list = param.startsWith("...")
    const written = `param(${JSON.stringify(param)})`
    if (value !== (list ? "list" : "text"))
      unlike.push(`${name}, but not as the ${list ? "list of strings" : "string"} ${written} gives`)
    else if (!list && param.endsWith("?") && !optional) unlike.push(`${name}, which the path of ${page} may leave out`)
    else given.push(`${name}: ${written}`)
  }
  const wanted = [
    ...unlike,
    ...(missing.length ? [`${missing.join(", ")}, which the path of ${page} does not give`] : []),
  ]
  return {
    key,
    handler,
    ...(given.length ? { input: `{ ${given.join(", ")} }` } : {}),
    ...(wanted.length
      ? {
          hint: `${handler} ${given.length ? "also takes" : "takes"} ${wanted.join("; ")}; add it to the input of read(${handler}, …) ${missing.length ? "there" : `of ${page}`}`,
        }
      : {}),
  }
}

async function assertNoLinks(root: string, path: string): Promise<void> {
  const parts = relative(root, path).split(sep)
  for (let depth = 1; depth <= parts.length; depth++) {
    const at = join(root, ...parts.slice(0, depth))
    const stats = await lstat(at).catch(() => undefined)
    if (!stats) return
    if (stats.isSymbolicLink())
      throw new CliError("HAMUR_E0159", diagnostic("HAMUR_E0159", { path: posix(relative(root, at)), command: "add" }))
  }
}

interface Plan {
  files: Array<{ path: string; content: string }>
  edits: Array<{ path: string; content: string }>
}

export const add = defineCommand({
  usage: `hamur add <${TEMPLATES.join("|")}> <name> [root] [--force] [--route <path>] [--method <name>] [--read <handler>] [--debug]`,
  positional: "root",
  positionals: 3,
  rootOf: ([template = "", ...rest]) => rest[NO_NAME.includes(template) ? 0 : 1],
  options: addOptions,
  async run({ positionals, values, out }) {
    const [template = "", ...rest] = positionals
    if (!TEMPLATES.includes(template)) {
      if (findFirstPartyModule(template))
        throw new CliError(
          "HAMUR_E0178",
          diagnostic("HAMUR_E0178", { template, hint: `to add a module run hamur module add ${template}` }),
        )
      throw new CliError(
        "HAMUR_E0178",
        diagnostic("HAMUR_E0178", { template, hint: `use one of: ${TEMPLATES.join(", ")}` }),
      )
    }
    const takesName = !NO_NAME.includes(template)
    const name = takesName ? rest.shift() : undefined
    if (takesName && name === undefined) throw new CliError("HAMUR_E0179", diagnostic("HAMUR_E0179", { template }))
    if (rest.length > 1) throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: rest[1]! }))
    if (name !== undefined) checkName(name)
    checkFlags(template, values)

    const root = resolve(rest[0] ?? ".")
    const config = await loadConfig({ rootDir: root })
    if (template === "tool" && !config.experimental.webmcp)
      throw new CliError(
        "HAMUR_E0178",
        diagnostic("HAMUR_E0178", { template: "tool", hint: "set experimental.webmcp to add tools" }),
      )
    const library = config.framework as Library
    const extension = EXTENSIONS[library]
    if (!extension) throw new CliError("HAMUR_E0180", diagnostic("HAMUR_E0180", { config: String(config.framework) }))

    const shown = (path: string) => posix(relative(root, path))
    const force = values.force === true
    const plan: Plan = { files: [], edits: [] }
    const file = (path: string, content: string) => plan.files.push({ path, content })
    const pagesDir = join(config.srcDir, config.dir.pages[0]!)
    const leaf = name?.split("/").pop() ?? ""
    let doorLine: { path: string; exportName: string; specifier: string } | undefined
    let listEdit: { specifier: string; name: string | undefined } | undefined
    let hint: string | undefined

    switch (template) {
      case "page": {
        const path = `${name}.${extension}`
        const read =
          values.read === undefined
            ? undefined
            : await readOf(root, join(config.serverDir, "index.ts"), pagesDir, path, values.read)
        file(join(pagesDir, path), pageSource(library, leaf, read))
        hint = read?.hint
        break
      }
      case "layout":
        file(join(config.srcDir, config.dir.layouts, `${name}.${extension}`), layoutSource(library, leaf))
        break
      case "middleware": {
        const path = join(config.srcDir, config.dir.middleware, `${name}.ts`)
        file(path, middlewareSource())
        const local = camelName(leaf)
        const binding = local === "" || isReserved(local) ? "middleware" : local
        const from = posix(relative(pagesDir, path))
        hint = `Import it where it runs, for every route in ${shown(join(pagesDir, "_meta.ts"))}: import type { PageMeta } from "hamur/app"; import ${binding} from "${from.startsWith(".") ? from : `./${from}`}"; export const meta = { middleware: [${binding}] } satisfies PageMeta`
        break
      }
      case "plugin":
        file(join(config.srcDir, "plugins", `${name}.ts`), pluginSource())
        break
      case "component":
        file(join(config.srcDir, "components", `${name}.${extension}`), componentSource(library, leaf))
        break
      case "error":
        file(join(config.srcDir, `error.${extension}`), errorSource(library))
        break
      case "tool":
        file(join(config.srcDir, "tools", `${name}.ts`), toolSource(leaf))
        break
      case "handler": {
        const exportName = camelName(leaf)
        if (exportName === "" || isReserved(exportName))
          throw new CliError(
            "HAMUR_E0172",
            diagnostic("HAMUR_E0172", {
              name: name!,
              rule: "the last segment must make an export name that starts with a letter and is not a reserved word",
            }),
          )
        const method = values.method
        const path = join(config.serverDir, `${name}.ts`)
        const door = join(config.serverDir, "index.ts")
        if (exportName === "defineHandler" || path === door) {
          const rule =
            path === door
              ? "it is the file that exports the handlers"
              : "the file imports defineHandler, so the handler cannot take that name"
          throw new CliError("HAMUR_E0172", diagnostic("HAMUR_E0172", { name: name!, rule }))
        }
        file(path, handlerSource(exportName, values.route, method?.toUpperCase()))
        doorLine = {
          path: door,
          exportName,
          specifier: `./${name}.ts`,
        }
        break
      }
      case "layer":
        file(join(root, "layers", name!, "hamur.config.ts"), layerSource(name!))
        listEdit = { specifier: `./layers/${name}/hamur.config.ts`, name: camelName(leaf) || undefined }
        break
      case "module":
        file(join(root, "modules", `${name}.ts`), moduleSource(name!))
        listEdit = { specifier: `./modules/${name}.ts`, name: camelName(leaf) || undefined }
        break
    }

    for (const target of plan.files) {
      await assertNoLinks(root, target.path)
      if (!force && (await Bun.file(target.path).exists()))
        throw new CliError("HAMUR_E0182", diagnostic("HAMUR_E0182", { shown: shown(target.path) }))
    }

    if (doorLine) {
      await assertNoLinks(root, doorLine.path)
      const door = (await Bun.file(doorLine.path).exists()) ? await Bun.file(doorLine.path).text() : undefined
      const present =
        door !== undefined &&
        (exportedNames(door).has(doorLine.exportName) || followsDoor(root, doorLine.path, doorLine.exportName))
      if (present && !force)
        throw new CliError(
          "HAMUR_E0183",
          diagnostic("HAMUR_E0183", { shown: shown(doorLine.path), doorLine: doorLine.exportName }),
        )
      if (!present) plan.edits.push({ path: doorLine.path, content: insertDoorLine(door, doorLine.specifier) })
    }

    if (listEdit) {
      const configFile = await findConfigFile(root)
      if (!configFile)
        throw new CliError(
          "HAMUR_E0184",
          diagnostic("HAMUR_E0184", {
            action: `add ${listEdit.name ?? importName(listEdit.specifier)}() to use, with import ${listEdit.name ?? importName(listEdit.specifier)} from ${JSON.stringify(listEdit.specifier)}`,
          }),
        )
      await assertNoLinks(root, configFile)
      const source = await Bun.file(configFile).text()
      const next = addModule(source, listEdit.specifier, jsxOf(configFile), listEdit.name)
      if (next !== source) plan.edits.push({ path: configFile, content: next })
    }

    for (const target of plan.files) {
      await Bun.write(target.path, target.content)
      out.line(`Wrote ${shown(target.path)}`)
    }
    for (const edit of plan.edits) {
      await Bun.write(edit.path, edit.content)
      out.line(`Updated ${shown(edit.path)}`)
    }
    if (hint) out.line(hint)
  },
})
