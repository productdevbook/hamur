import type { LlmsConfig } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6404 } from "../diagnostics/HAMUR_E6404.ts"
import { HAMUR_E6422 } from "../diagnostics/HAMUR_E6422.ts"
import { HAMUR_E6423 } from "../diagnostics/HAMUR_E6423.ts"
import { HAMUR_E6424 } from "../diagnostics/HAMUR_E6424.ts"

export interface ResolvedLlms {
  title?: string
  description?: string
  exclude: string[]
}

const KEYS = ["title", "description", "exclude"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

/** `seo.llms`, off by default; `undefined` when it is off. */
export function resolveLlms(input: unknown): ResolvedLlms | undefined {
  if (input === undefined || input === false) return undefined
  if (input === true) return { exclude: [] }
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new DiagnosticError(HAMUR_E6404, {
      subject: "seo.llms",
      expected: "a boolean or an object",
      shown: show(input),
    })
  for (const key of Object.keys(input))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6422, { subject: `seo.llms.${key}` })
  const { title, description, exclude = [] } = input as LlmsConfig
  for (const [key, value] of [
    ["title", title],
    ["description", description],
  ] as const) {
    if (value !== undefined && (typeof value !== "string" || value === ""))
      throw new DiagnosticError(HAMUR_E6404, {
        subject: `seo.llms.${key}`,
        expected: "a non-empty string",
        shown: show(value),
      })
  }
  if (!Array.isArray(exclude))
    throw new DiagnosticError(HAMUR_E6404, {
      subject: "seo.llms.exclude",
      expected: "an array of route rule patterns",
      shown: show(exclude),
    })
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      throw new DiagnosticError(HAMUR_E6423, {
        subject: `seo.llms.exclude[${index}]`,
        expected: 'a route rule pattern starting with "/"',
      })
  })
  return {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    exclude: [...exclude],
  }
}

/** `/llms.txt` and `/llms-full.txt` have one owner. */
export function checkOwner(contentLlms: unknown): void {
  if (contentLlms !== undefined && contentLlms !== false) throw new DiagnosticError(HAMUR_E6424, {})
}
