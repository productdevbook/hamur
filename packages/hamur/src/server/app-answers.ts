import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2432 } from "../shared/diagnostics/texts/server.ts"

let answers: ((path: string) => boolean) | undefined

/** Called by the app handler with its own page table and server routes. */
export function setAppAnswers(value: (path: string) => boolean): void {
  answers = value
}

/**
 * Whether the running app answers a `GET` of `path`, percent-encoded and below `app.baseURL`, with a page whose pattern is no
 * catch-all or with a server route. Files of `public/` are not known here.
 */
export function appAnswers(path: string): boolean {
  if (!answers) throw new DiagnosticError(HAMUR_E2432, { call: "appAnswers", hint: "" })
  return answers(path)
}
