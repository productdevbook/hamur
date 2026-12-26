import { useColor } from "../log/index.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"
import type { Output } from "./output.ts"
import { CliError } from "./types.ts"

export class PromptCancel extends Error {
  constructor() {
    super("Cancelled")
  }
}

type Listener = (chunk: Uint8Array | string) => void

export interface PromptInput {
  setRawMode?(mode: boolean): unknown
  resume(): unknown
  pause(): unknown
  on(event: string, listener: Listener): unknown
  off(event: string, listener: Listener): unknown
}

export interface PromptOutput {
  write(text: string): unknown
}

export interface PromptIO {
  input: PromptInput
  output: PromptOutput
  /** Read for the colour rule of `useColor`; the process environment when unset. */
  env?: Record<string, string | undefined>
}

export interface Choice {
  value: string
  label?: string
  hint?: string
}

type Key = "up" | "down" | "enter" | "space" | "cancel" | "other" | (string & {})

const decoder = new TextDecoder()

/** The keys of terminal input, which may hold several (a paste, or keys typed faster than the read), and the escape sequence it ends inside of. */
function keysOf(text: string): { keys: Key[]; rest: string } {
  const keys: Key[] = []
  for (let at = 0; at < text.length; at++) {
    const char = text[at]!
    if (char === "\x1b") {
      const next = text[at + 1]
      if (next === undefined) return { keys, rest: char }
      if (next === "[" || next === "O") {
        let end = at + 2
        while (end < text.length && !/[\x40-\x7e]/.test(text[end]!)) end++
        if (end === text.length) return { keys, rest: text.slice(at) }
        const final = text[end]
        keys.push(final === "A" ? "up" : final === "B" ? "down" : "other")
        at = end
      } else keys.push("other")
    } else if (char === "\x03" || char === "\x04") keys.push("cancel")
    else if (char === "\r") {
      keys.push("enter")
      if (text[at + 1] === "\n") at++
    } else if (char === "\n") keys.push("enter")
    else if (char === " ") keys.push("space")
    else keys.push(char)
  }
  return { keys, rest: "" }
}

interface Frame<T> {
  frame(): string[]
  /** Returns the answer once there is one. */
  key(key: Key): { value: T; summary: string } | undefined
}

function palette(io: PromptIO) {
  // A prompt runs only on a terminal, so the TTY part of the rule holds.
  const plain = !useColor(true, io.env ?? process.env)
  const wrap = (code: string) => (text: string) => (plain ? text : "\x1b[" + code + "m" + text + "\x1b[0m")
  return { accent: wrap("36"), dim: wrap("2") }
}

async function ask<T>(io: PromptIO, question: Frame<T>): Promise<T> {
  const { input, output } = io
  let shown = 0
  const draw = (lines: string[]) => {
    output.write((shown ? "\x1b[" + shown + "A\r\x1b[J" : "") + lines.map((line) => line + "\n").join(""))
    shown = lines.length
  }
  const clear = () => {
    if (shown) output.write("\x1b[" + shown + "A\r\x1b[J")
    shown = 0
  }
  let onData: Listener | undefined
  let onEnd: Listener | undefined
  input.setRawMode?.(true)
  input.resume()
  output.write("\x1b[?25l")
  try {
    return await new Promise<T>((resolve, reject) => {
      let settled = false
      let held = ""
      onEnd = () => {
        if (settled) return
        settled = true
        reject(new PromptCancel())
      }
      onData = (chunk) => {
        const { keys, rest } = keysOf(held + (typeof chunk === "string" ? chunk : decoder.decode(chunk)))
        held = rest
        for (const key of keys) {
          if (settled) return
          if (key === "cancel") {
            settled = true
            clear()
            output.write("\n")
            reject(new PromptCancel())
            return
          }
          const answer = question.key(key)
          if (answer) {
            settled = true
            clear()
            output.write(answer.summary + "\n")
            resolve(answer.value)
            return
          }
          draw(question.frame())
        }
      }
      input.on("data", onData)
      input.on("end", onEnd)
      draw(question.frame())
    })
  } finally {
    if (onData) input.off("data", onData)
    if (onEnd) input.off("end", onEnd)
    input.setRawMode?.(false)
    input.pause()
    output.write("\x1b[?25h")
  }
}

const labelOf = (choice: Choice) => choice.label ?? choice.value

export interface Question {
  message: string
  /** The flag that answers it: `--framework`. */
  flag: string
  /** The code thrown when it cannot be asked and has no default; `HAMUR_E0067` when left out. */
  missing?: DiagnosticCode
  /** The text of that error. */
  missingText?: string
}

/** The terminal to ask on, or undefined when the reader is not a person at one. */
const askable = (out: Output): PromptIO | undefined => (out.interactive ? out.prompts : undefined)

function cannotAsk(out: Output, question: Question, values: string[]): never {
  out.next(out.rerun([question.flag, "<id>"]), "one of: " + values.join(", "))
  const code: DiagnosticCode = question.missing ?? "HAMUR_E0067"
  // The code is the caller's literal, which the diagnostics check reads there; `new` would ask for one here.
  throw Reflect.construct(CliError, [code, question.missingText ?? question.flag + " needs a value"]) as CliError
}

/** One of `choices`: Up and Down move, Enter picks. Not interactive, `default` or the error that names the flag. */
export async function select(
  out: Output,
  question: Question & { choices: Choice[]; default?: string },
): Promise<string> {
  const { message, choices } = question
  const io = askable(out)
  if (!io || !choices.length) {
    if (question.default !== undefined) return question.default
    return cannotAsk(
      out,
      question,
      choices.map((choice) => choice.value),
    )
  }
  const { accent, dim } = palette(io)
  let at = Math.max(
    0,
    choices.findIndex((choice) => choice.value === question.default),
  )
  return ask<string>(io, {
    frame: () => [
      "? " + message,
      ...choices.map((choice, index) => {
        const hint = choice.hint ? dim("  " + choice.hint) : ""
        return index === at ? accent("> " + labelOf(choice)) + hint : "  " + labelOf(choice) + hint
      }),
    ],
    key(key) {
      if (key === "up") at = (at + choices.length - 1) % choices.length
      else if (key === "down") at = (at + 1) % choices.length
      else if (key === "enter")
        return { value: choices[at]!.value, summary: "? " + message + " " + accent(labelOf(choices[at]!)) }
      return undefined
    },
  })
}

/** Any number of `choices`, none included: Space toggles, Up and Down move, Enter confirms. Not interactive, none. */
export function multiselect(out: Output, question: Question & { choices: Choice[] }): Promise<string[]> {
  const { message, choices } = question
  const io = askable(out)
  if (!io || !choices.length) return Promise.resolve([])
  const { accent, dim } = palette(io)
  const chosen = new Set<number>()
  let at = 0
  return ask<string[]>(io, {
    frame: () => [
      "? " + message + dim("  (Space selects, Enter confirms)"),
      ...choices.map((choice, index) => {
        const mark = chosen.has(index) ? "[x] " : "[ ] "
        const hint = choice.hint ? dim("  " + choice.hint) : ""
        return index === at ? accent("> " + mark + labelOf(choice)) + hint : "  " + mark + labelOf(choice) + hint
      }),
    ],
    key(key) {
      if (key === "up") at = (at + choices.length - 1) % choices.length
      else if (key === "down") at = (at + 1) % choices.length
      else if (key === "space") {
        if (!chosen.delete(at)) chosen.add(at)
      } else if (key === "enter") {
        const picked = choices.filter((_, index) => chosen.has(index))
        return {
          value: picked.map((choice) => choice.value),
          summary: "? " + message + " " + accent(picked.length ? picked.map(labelOf).join(", ") : "none"),
        }
      }
      return undefined
    },
  })
}

/** Yes or no: `y` and `n` answer, Enter takes `default`. Not interactive, `default`. */
export function confirm(out: Output, question: Question & { default: boolean }): Promise<boolean> {
  const { message } = question
  const io = askable(out)
  if (!io) return Promise.resolve(question.default)
  const { accent } = palette(io)
  const hint = question.default ? "(Y/n)" : "(y/N)"
  const answer = (value: boolean) => ({ value, summary: "? " + message + " " + accent(value ? "yes" : "no") })
  return ask<boolean>(io, {
    frame: () => ["? " + message + " " + hint],
    key(key) {
      const lower = key.toLowerCase()
      if (lower === "y") return answer(true)
      if (lower === "n") return answer(false)
      if (key === "enter") return answer(question.default)
      return undefined
    },
  })
}
