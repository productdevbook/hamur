import { eventInternals, type HamurEvent } from "./event.ts"

/** The steps of the answer half in order, by segment; a step's place in its segment is its bit. */
export const ANSWER_ORDER = {
  settle: ["sessions", "principal", "head", "pretty json"],
  dress: [
    "cdn cache control",
    "bypass status",
    "build id",
    "negotiated vary",
    "security headers",
    "mcp challenge",
    "file csp",
    "rule headers",
    "robots",
    "session header use",
    "nonce",
    "shell",
    "cdn tags",
    "etag",
  ],
  hook: ["before response hook", "kept after the hook"],
  finish: [
    "request log",
    "server timing",
    "metrics",
    "request span",
    "request id",
    "log flush",
    "after response hook",
    "deadline body",
    "after work",
    "network mark",
  ],
} as const

export type Segment = keyof typeof ANSWER_ORDER
export type AnswerStepName = (typeof ANSWER_ORDER)[Segment][number]

/** The steps to run, a bit each, by segment. */
export type AnswerMasks = Record<Segment, number>

export const SEGMENTS: readonly Segment[] = ["settle", "dress", "hook", "finish"]

export const ANSWER_PLACES: Readonly<Record<AnswerStepName, { segment: Segment; bit: number }>> =
  /* @__PURE__ */ Object.fromEntries(
    /* @__PURE__ */ SEGMENTS.flatMap((segment) =>
      ANSWER_ORDER[segment].map((name, index) => [name, { segment, bit: 1 << index }]),
    ),
  ) as Record<AnswerStepName, { segment: Segment; bit: number }>

export const noAnswerSteps = (): AnswerMasks => ({ settle: 0, dress: 0, hook: 0, finish: 0 })

/**
 * Called where the state an answer step reads is written: the app handler runs only the steps asked for. A segment's steps are
 * looked up as it begins, so one asked for from then on does not run. On an event the app handler did not make it does nothing.
 */
export function ask(event: HamurEvent, step: AnswerStepName): void {
  const { masks } = eventInternals(event)
  if (!masks) return
  const { segment, bit } = ANSWER_PLACES[step]
  masks[segment] |= bit
}
