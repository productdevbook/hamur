import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { isAbsolute, resolve } from "node:path"
import {
  devEventMessage,
  devEventNameProblem,
  type DevChannelTarget,
  type DevClient,
  type DevEventData,
} from "../shared/dev-channel.ts"
import { assertNotAfterRead, kitState, runningAdapter, useHamur } from "./context.ts"

const PROCESS_NAME = /^[a-z][a-z0-9-]*$/

/** Answers a request in `hamur dev`; `undefined` passes it on to the app. */
export type DevHandler = (request: Request) => Response | undefined | Promise<Response | undefined>

/** A dev handler for `route`, a path prefix below `app.baseURL` (starts with `/`); run by `hamur dev` only, never built. */
export function addDevServerHandler({ route, handler }: { route: string; handler: DevHandler }): void {
  assertNotAfterRead("addDevServerHandler")
  const hamur = useHamur()
  if (typeof route !== "string" || !route.startsWith("/"))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addDevServerHandler",
        subject: `route ${JSON.stringify(route)}`,
        problem: 'must start with "/"',
      }),
    )
  if (typeof handler !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addDevServerHandler",
        subject: `handler for route ${JSON.stringify(route)}`,
        problem: "must be a function",
      }),
    )
  const adapter = runningAdapter()
  const module = kitState(hamur).currentModule
  kitState(hamur).devHandlers.push({ route, handler, ...(adapter ? { adapter } : module ? { module } : {}) })
}

/** `hamur dev` restarts when `path` (absolute, or relative to `rootDir`) changes; a build ignores it. */
export function addWatchFile(path: string): void {
  const hamur = useHamur()
  if (typeof path !== "string" || path === "")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addWatchFile",
        subject: "path",
        problem: `must be a non-empty string (got ${JSON.stringify(path)})`,
      }),
    )
  kitState(hamur).watchFiles.push(isAbsolute(path) ? path : resolve(hamur.options.rootDir, path))
}

/**
 * A file added, changed or removed below `dir` (absolute, or relative to `rootDir`) calls `dev:change` in `hamur dev` with no restart, builds again
 * under `hamur build --watch` and is an input of `build.cache`. With `files`, globs from `dir`, only the files one of them matches count; a glob that starts with `!` leaves files out.
 */
export function addWatchDir(dir: string, { files }: { files?: string[] } = {}): void {
  assertNotAfterRead("addWatchDir")
  const hamur = useHamur()
  if (typeof dir !== "string" || dir === "")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addWatchDir",
        subject: "dir",
        problem: `must be a non-empty string (got ${JSON.stringify(dir)})`,
      }),
    )
  if (files !== undefined && !(Array.isArray(files) && files.every((glob) => typeof glob === "string" && glob !== "")))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addWatchDir",
        subject: `${JSON.stringify(dir)} files`,
        problem: "must be an array of non-empty strings",
      }),
    )
  const { watchDirs } = kitState(hamur)
  const entry = { dir: resolve(hamur.options.rootDir, dir), ...(files?.length ? { files: [...files] } : {}) }
  if (!watchDirs.some((other) => Bun.deepEquals(other, entry))) watchDirs.push(entry)
}

export type DevEventHandler = (data: unknown, client: DevClient) => void

/** The module-to-page message path of `hamur dev`. */
export interface DevChannel {
  /** Sends `data` to every page that loaded the dev client, or with `"devtools"` to every devtools socket instead. */
  send<K extends string>(event: K, data: DevEventData<K>, to?: DevChannelTarget): void
  /** Calls `handler` for each `event` a page sends with `sendDevEvent`; `client.send` answers that page. Returns the function that stops it. */
  on<K extends string>(event: K, handler: (data: DevEventData<K>, client: DevClient) => void): () => void
}

const INERT: DevChannel = { send: () => {}, on: () => () => {} }

function assertEvent(event: string): void {
  const problem = devEventNameProblem(event)
  if (problem)
    throw new DiagnosticError(
      "HAMUR_E1288",
      diagnostic("HAMUR_E1288", {
        subject: `dev event ${JSON.stringify(event)}`,
        problem: problem.slice(`dev event ${JSON.stringify(event)} `.length),
      }),
    )
}

/** The dev channel; under `hamur dev` it is live, elsewhere `send` does nothing and `on` never calls. */
export function useDevChannel(): DevChannel {
  const hamur = useHamur()
  if (!hamur.options.dev) return INERT
  const channel = kitState(hamur).devChannel
  return {
    send(event, data, to = "pages") {
      assertEvent(event)
      if (to !== "pages" && to !== "devtools")
        throw new DiagnosticError(
          "HAMUR_E1279",
          diagnostic("HAMUR_E1279", {
            fn: `useDevChannel().send(${JSON.stringify(event)}):`,
            subject: "to",
            problem: `must be "pages" or "devtools" (got ${JSON.stringify(to)})`,
          }),
        )
      const message = devEventMessage(event, data)
      if ("problem" in message)
        throw new DiagnosticError(
          "HAMUR_E1288",
          diagnostic("HAMUR_E1288", {
            subject: `useDevChannel().send(${JSON.stringify(event)}):`,
            problem: `data is not JSON (${message.problem})`,
          }),
        )
      channel.broadcast?.(message.text, to)
    },
    on(event, handler) {
      assertEvent(event)
      const set = channel.handlers.get(event) ?? new Set()
      channel.handlers.set(event, set)
      set.add(handler as DevEventHandler)
      return () => void set.delete(handler as DevEventHandler)
    },
  }
}

/** A program `hamur dev` runs after `dev:ready` and stops with the runner; its output prints as `[<name>] <line>` and its last 1000 lines show in the devtools Terminals tab. A build records nothing. */
export function startDevProcess(spec: {
  name: string
  command: string
  args?: string[]
  cwd?: string
  env?: Record<string, string>
}): void {
  assertNotAfterRead("startDevProcess")
  const hamur = useHamur()
  const state = kitState(hamur)
  const { name, command, args = [], cwd, env = {} } = spec
  if (typeof name !== "string" || !PROCESS_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "startDevProcess",
        name: JSON.stringify(name),
        rule: `must match ${PROCESS_NAME}`,
      }),
    )
  const other = state.devProcesses.find((entry) => entry.name === name)
  if (other)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", { fn: "startDevProcess", subject: `name ${JSON.stringify(name)}`, by: other.module }),
    )
  const shown = JSON.stringify(name)
  if (typeof command !== "string" || command.trim() === "")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", { fn: "startDevProcess", subject: shown, problem: "needs a command" }),
    )
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string"))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "startDevProcess",
        subject: `${shown} args`,
        problem: "must be an array of strings",
      }),
    )
  if (cwd !== undefined && (typeof cwd !== "string" || cwd === ""))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "startDevProcess",
        subject: `${shown} cwd`,
        problem: "must be a non-empty string",
      }),
    )
  if (
    env === null ||
    typeof env !== "object" ||
    Array.isArray(env) ||
    !Object.values(env).every((value) => typeof value === "string")
  )
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "startDevProcess",
        subject: `${shown} env`,
        problem: "must be an object of strings",
      }),
    )
  if (!hamur.options.dev) return
  const { rootDir } = hamur.options
  state.devProcesses.push(
    Object.freeze({
      name,
      command,
      args: Object.freeze([...args]),
      cwd: cwd === undefined ? rootDir : resolve(rootDir, cwd),
      env: Object.freeze({ ...env }),
      module: state.currentModule ?? "hamur.config.ts",
    }),
  )
}
