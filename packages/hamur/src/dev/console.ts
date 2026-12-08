import { fileURLToPath } from "node:url"
import type { WireLogRecord } from "../log/wire.ts"
import {
  CONSOLE_METHODS,
  CONSOLE_STACK_MAX,
  CONSOLE_TEXT_MAX,
  consoleForwards,
  type ConsoleMethod,
  type ConsoleMode,
} from "../shared/dev-console.ts"
import { createSourceMapper, throughInlineMap, type OriginalPosition, type RawSourceMap } from "../shared/sourcemap.ts"
import { slashPath } from "../shared/slash-path.ts"
import { appFile, stackFrames, type Loader } from "./overlay.ts"

const FRAMES_READ = 10
const QUEUED = 200
// C0 and C1 controls but tab and newline: an escape sequence would reach the terminal, a carriage return would overwrite a line.
const CONTROLS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g

type Mapper = ((line: number, column: number) => OriginalPosition | undefined) | undefined
export type MapperCache = Map<string, Promise<Mapper>>

/** Control characters out, and each line after the first indented, so a message cannot imitate a line the runner prints. */
export function printable(text: string): string {
  return text.replace(CONTROLS, "").split("\n").join("\n  ")
}

export interface ConsoleMessage {
  method: ConsoleMethod
  text: string
  stack: string
}

/** The message of a page when it has the shape `{ type: "console", level, text, stack }` and `mode` forwards its level; strings are cut at the limits, anything else is dropped. */
export function consoleMessage(message: unknown, mode: ConsoleMode): ConsoleMessage | undefined {
  if (typeof message !== "object" || message === null) return undefined
  const { level, text, stack } = message as Record<string, unknown>
  if (typeof level !== "string" || typeof text !== "string" || typeof stack !== "string") return undefined
  if (!(CONSOLE_METHODS as readonly string[]).includes(level) || !consoleForwards(mode, level)) return undefined
  return {
    method: level as ConsoleMethod,
    text: printable(text.slice(0, CONSOLE_TEXT_MAX)),
    stack: stack.slice(0, CONSOLE_STACK_MAX).replace(CONTROLS, ""),
  }
}

/** `file:line` of the first app frame of a page's stack, the file relative to `root`; reads only what `load` allows and no file from disk. */
export async function firstAppFrame(
  stack: string,
  load: Loader,
  appPath: (file: string) => string,
  root: string,
  mappers: MapperCache = new Map(),
): Promise<string | undefined> {
  const mapperFor = (url: string) => {
    let mapper = mappers.get(url)
    if (!mapper) {
      mapper = (async () => {
        const js = await load(url)
        const reference = js?.match(/\/\/# sourceMappingURL=(\S+)\s*$/)?.[1]
        if (!reference) return undefined
        const text = await load(new URL(reference, url).href)
        return text ? createSourceMapper(JSON.parse(text) as RawSourceMap) : undefined
      })().catch(() => undefined)
      mappers.set(url, mapper)
    }
    return mapper
  }
  const prefix = `${slashPath(root).replace(/\/$/, "")}/`
  for (const frame of stackFrames(stack).slice(0, FRAMES_READ)) {
    if (!/^https?:/.test(frame.location)) continue
    const outer = (await mapperFor(frame.location))?.(frame.line, frame.column)
    if (!outer?.source.startsWith("file:")) continue
    const position = throughInlineMap(outer)
    const file = appPath(fileURLToPath(position.source))
    if (!appFile(file)) continue
    const shown = slashPath(file)
    return `${shown.startsWith(prefix) ? shown.slice(prefix.length) : file}:${position.line}`
  }
  return undefined
}

export interface ConsoleForwarderOptions {
  mode: ConsoleMode
  root: string
  load: Loader
  appPath: (file: string) => string
  write: (record: WireLogRecord) => void
}

export interface ConsoleForwarder {
  (message: unknown): void
  /** Resolves when every queued message has been written. */
  idle(): Promise<void>
  /** Drops the cached bundle maps; the runner calls it after a rebuild. */
  reset(): void
}

/**
 * Turns a page's `console` message into the log record `[browser] <method> <text> (<file>:<line>)`. Messages are
 * written in arrival order from one queue of at most `QUEUED`; a full queue drops the new message and one note counts them.
 */
export function createConsoleForwarder(options: ConsoleForwarderOptions): ConsoleForwarder {
  const queue: ConsoleMessage[] = []
  let mappers: MapperCache = new Map()
  let dropped = 0
  let draining: Promise<void> | undefined

  async function drain(): Promise<void> {
    while (queue.length) {
      const message = queue.shift()!
      try {
        const where = await firstAppFrame(message.stack, options.load, options.appPath, options.root, mappers).catch(
          () => undefined,
        )
        options.write({
          time: Date.now(),
          level: message.method === "debug" ? "debug" : message.method === "log" ? "info" : message.method,
          msg: `${message.method} ${message.text}${where ? ` (${where})` : ""}`,
          bindings: { name: "browser" },
        })
      } catch {}
    }
    if (dropped) {
      try {
        options.write({
          time: Date.now(),
          level: "warn",
          msg: `dropped ${dropped} browser console messages`,
          bindings: { name: "browser" },
        })
      } catch {}
      dropped = 0
    }
  }

  const forward = ((raw: unknown) => {
    const message = consoleMessage(raw, options.mode)
    if (!message) return
    if (queue.length >= QUEUED) {
      dropped++
      return
    }
    queue.push(message)
    draining ??= drain().finally(() => (draining = undefined))
  }) as ConsoleForwarder
  forward.idle = async () => {
    while (draining) await draining
  }
  forward.reset = () => {
    mappers = new Map()
  }
  return forward
}
