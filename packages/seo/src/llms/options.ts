import type { LlmsConfig } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6404 } from "../diagnostics/HAMUR_E6404.ts"

export interface ResolvedLlms {
  title?: string
  description?: string
  exclude: string[]
}

const KEYS = ["title", "description", "exclude"]

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6404, { text: message })
}

/** `seo.llms`, off by default; `undefined` when it is off. */
export function resolveLlms(input: unknown): ResolvedLlms | undefined {
  if (input === undefined || input === false) return undefined
  if (input === true) return { exclude: [] }
  if (typeof input !== "object" || input === null || Array.isArray(input))
    fail(`seo.llms must be a boolean or an object (got ${show(input)})`)
  for (const key of Object.keys(input)) if (!KEYS.includes(key)) fail(`seo.llms.${key} is not an option`)
  const { title, description, exclude = [] } = input as LlmsConfig
  for (const [key, value] of [
    ["title", title],
    ["description", description],
  ] as const) {
    if (value !== undefined && (typeof value !== "string" || value === ""))
      fail(`seo.llms.${key} must be a non-empty string (got ${show(value)})`)
  }
  if (!Array.isArray(exclude)) fail(`seo.llms.exclude must be an array of route rule patterns (got ${show(exclude)})`)
  exclude.forEach((pattern, index) => {
    if (typeof pattern !== "string" || !pattern.startsWith("/"))
      fail(`seo.llms.exclude[${index}] must be a route rule pattern starting with "/"`)
  })
  return {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    exclude: [...exclude],
  }
}

/** `/llms.txt` and `/llms-full.txt` have one owner. */
export function checkOwner(contentLlms: unknown): void {
  if (contentLlms !== undefined && contentLlms !== false)
    fail("seo.llms and content.llms both serve /llms.txt; set one")
}
