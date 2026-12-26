import { diagnostic } from "../shared/diagnostics/index.ts"
import { CliError } from "./types.ts"

/** The libraries whose styled components a theme is for. */
export const THEME_LIBRARIES = ["react", "vue", "svelte", "solid", "angular"]

const SITE = "https://hamur.dev"
const CODE = /^a[0-9a-z]{11,32}(?:-[0-9a-f]{6})?$/
const MAX_BYTES = 1024 * 1024
const TIMEOUT_MS = 30_000

/** A theme of `/ui/create`: the site that serves it and its code. */
export interface Theme {
  origin: string
  code: string
}

/** What a theme adds to a new app: files by path, and packages with their ranges. */
export interface ThemeApp {
  files: Record<string, string>
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}

/** `text` as a theme: a code of hamur.dev, or the address of a theme with the code in `c`. */
export function parseTheme(text: string): Theme {
  let theme: Theme = { origin: SITE, code: text }
  if (/^https?:/.test(text)) {
    const url = URL.parse(text)
    theme = { origin: url?.origin ?? "", code: url?.searchParams.get("c") ?? "" }
  }
  if (!CODE.test(theme.code))
    throw new CliError("HAMUR_E0267", diagnostic("HAMUR_E0267", { theme: JSON.stringify(text) }))
  return theme
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isTexts = (value: unknown): value is Record<string, string> =>
  isObject(value) && Object.values(value).every((text) => typeof text === "string")

const isThemeApp = (value: unknown): value is ThemeApp =>
  isObject(value) && isTexts(value.files) && isTexts(value.dependencies) && isTexts(value.devDependencies)

/** The text of `response`, or undefined past `MAX_BYTES`, where the rest is not read. */
async function boundedText(response: Response): Promise<string | undefined> {
  const decoder = new TextDecoder()
  let size = 0
  let text = ""
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength
    if (size > MAX_BYTES) return undefined
    text += decoder.decode(chunk, { stream: true })
  }
  return text + decoder.decode()
}

/** The files and packages of `theme` for an app of `framework`. */
export async function fetchTheme(theme: Theme, framework: string): Promise<ThemeApp> {
  const url = `${theme.origin}/r/${framework}/app/${theme.code}.json`
  const failed = (detail: string) => new CliError("HAMUR_E0269", diagnostic("HAMUR_E0269", { url, detail }))
  let response: Response
  let text: string | undefined
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    text = await boundedText(response)
  } catch (error) {
    throw failed(error instanceof Error ? error.message : String(error))
  }
  if (!response.ok) throw failed(`${response.status} ${response.statusText}`.trim())
  if (text === undefined) throw failed("the answer is larger than 1 MB")
  let app: unknown
  try {
    app = JSON.parse(text)
  } catch {
    throw failed("the answer is not JSON")
  }
  if (!isThemeApp(app)) throw failed("the answer is not a theme")
  return app
}
