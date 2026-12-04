import { lstat, realpath, stat } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"
import { isInside } from "./watch.ts"

const MAX_BODY = 16 * 1024
const BAD_BODY = "open-in-editor needs { file, line?, column? }"
const TEXT = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
const TERMINAL_EDITORS = new Set(["vi", "vim", "nvim", "nano", "emacs", "micro", "hx", "kak", "pico", "ed"])
const FALLBACK_EDITORS = ["code", "cursor", "zed", "webstorm", "subl"]
const GOTO_EDITORS = new Set(["code", "code-insiders", "codium", "cursor", "windsurf"])
const COLON_EDITORS = new Set(["zed", "subl"])
const JETBRAINS_EDITORS = new Set(["webstorm", "idea", "phpstorm", "pycharm", "goland", "rubymine", "rider", "clion"])

export type EditorEnv = Readonly<Record<string, string | undefined>>

/** Splits on whitespace outside single or double quotes, so `"/Applications/My Editor/bin/code" --wait` keeps its path; no shell runs. */
export function splitCommand(text: string): string[] {
  const words: string[] = []
  let word = ""
  let started = false
  let quote: string | undefined
  for (const char of text) {
    if (quote !== undefined) {
      if (char === quote) quote = undefined
      else word += char
    } else if (char === '"' || char === "'") {
      quote = char
      started = true
    } else if (/\s/.test(char)) {
      if (started) words.push(word)
      word = ""
      started = false
    } else {
      word += char
      started = true
    }
  }
  if (started) words.push(word)
  return words
}

const commandName = (command: string): string =>
  basename(command)
    .replace(/\.(?:exe|cmd|bat)$/i, "")
    .toLowerCase()

/** `vim.basic` is vim; `emacsclient` runs in the terminal with `-t`, `-nw` or `--tty`. */
function isTerminalEditor([command, ...args]: readonly string[]): boolean {
  const name = commandName(command!).split(".", 1)[0]!
  return (
    TERMINAL_EDITORS.has(name) ||
    (name === "emacsclient" && args.some((arg) => arg === "-t" || arg === "-nw" || arg === "--tty"))
  )
}

/** `HAMUR_EDITOR` as given, else `VISUAL` or `EDITOR` unless they name a terminal editor, else the first known editor on `PATH`; the command and its leading arguments. */
export function findEditor(
  env: EditorEnv = process.env,
  which: (command: string) => string | null = (command) => Bun.which(command),
): string[] | undefined {
  const given = splitCommand(env.HAMUR_EDITOR ?? "")
  if (given.length) return given
  for (const name of ["VISUAL", "EDITOR"] as const) {
    const words = splitCommand(env[name] ?? "")
    if (words.length && !isTerminalEditor(words)) return words
  }
  const found = FALLBACK_EDITORS.find((command) => which(command) !== null)
  return found === undefined ? undefined : [found]
}

/** The argv that opens `file` (absolute) at `line` and `column` in `editor`, by the command's base name. */
export function editorArgv(editor: readonly string[], file: string, line: number, column: number): string[] {
  const [command, ...leading] = editor
  const name = commandName(command!)
  const at = `${file}:${line}:${column}`
  const args = GOTO_EDITORS.has(name)
    ? ["-g", at]
    : COLON_EDITORS.has(name)
      ? [at]
      : JETBRAINS_EDITORS.has(name)
        ? ["--line", String(line), "--column", String(column), file]
        : [file]
  return [command!, ...leading, ...args]
}

/** The real path, or for a path that does not exist the real path of its nearest existing parent joined with the rest; `undefined` for an entry `realpath` cannot follow (a dangling symlink), which may point anywhere. */
async function realOrNearest(path: string): Promise<{ real: string; exists: boolean } | undefined> {
  const rest: string[] = []
  let current = path
  for (;;) {
    try {
      const real = await realpath(current)
      return { real: join(real, ...rest.reverse()), exists: rest.length === 0 }
    } catch {
      if (
        await lstat(current).then(
          () => true,
          () => false,
        )
      )
        return undefined
      const parent = dirname(current)
      if (parent === current) return { real: path, exists: false }
      rest.push(basename(current))
      current = parent
    }
  }
}

/** `file`, relative to `rootDir` or absolute, as a real path inside one of `roots`; 403 outside them before 404, so the answer says nothing about a path outside. */
export async function locateSource(
  file: string,
  rootDir: string,
  roots: readonly string[],
): Promise<{ path: string } | { status: 403 | 404 }> {
  const joined = resolve(rootDir, file)
  if (!isAbsolute(joined)) return { status: 403 }
  const found = await realOrNearest(joined)
  if (!found) return { status: 403 }
  const { real, exists } = found
  const realRoots = await Promise.all(roots.map((root) => realpath(root).catch(() => resolve(root))))
  if (!realRoots.some((root) => isInside(real, root))) return { status: 403 }
  if (
    !exists ||
    !(await stat(real).then(
      (info) => info.isFile(),
      () => false,
    ))
  )
    return { status: 404 }
  return { path: real }
}

async function readCapped(request: Request): Promise<string | undefined> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return undefined
  if (!request.body) return ""
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY) {
      await reader.cancel()
      return undefined
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

const isPosition = (value: unknown): boolean =>
  value === undefined || (typeof value === "number" && Number.isSafeInteger(value) && value > 0)

/** `{ file, line?, column? }`, or undefined for any other body. */
export async function readOpenRequest(
  request: Request,
): Promise<{ file: string; line: number; column: number } | undefined> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return undefined
  const text = await readCapped(request)
  if (text === undefined) return undefined
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return undefined
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined
  const { file, line, column } = body as Record<string, unknown>
  if (typeof file !== "string" || file === "" || file.includes("\0") || !isPosition(line) || !isPosition(column))
    return undefined
  return { file, line: (line as number | undefined) ?? 1, column: (column as number | undefined) ?? 1 }
}

export interface OpenInEditorOptions {
  rootDir: string
  /** `rootDir` and every layer root. */
  roots: readonly string[]
  env?: EditorEnv
  which?: (command: string) => string | null
}

/** `POST <baseURL>_hamur/open-in-editor`; the runner answers it only past the dev data route rule. */
export async function openInEditorResponse(request: Request, options: OpenInEditorOptions): Promise<Response> {
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers: { allow: "POST", "cache-control": "no-store" } })
  const wanted = await readOpenRequest(request)
  if (!wanted) return new Response(BAD_BODY, { status: 400, headers: TEXT })
  const located = await locateSource(wanted.file, options.rootDir, options.roots)
  if ("status" in located)
    return new Response(
      located.status === 403 ? `${wanted.file} is outside the app` : `${wanted.file} does not exist`,
      { status: located.status, headers: TEXT },
    )
  const editor = findEditor(options.env, options.which)
  if (!editor) return new Response("No editor found; set HAMUR_EDITOR", { status: 501, headers: TEXT })
  try {
    Bun.spawn(editorArgv(editor, located.path, wanted.line, wanted.column), {
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
      detached: true,
    }).unref()
  } catch (error) {
    return new Response(`Could not start ${editor[0]}: ${error instanceof Error ? error.message : String(error)}`, {
      status: 500,
      headers: TEXT,
    })
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
}
