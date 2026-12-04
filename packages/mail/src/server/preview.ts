import { htmlToText } from "../html.ts"

const BODY_MAX = 1024 * 1024
const HEADERS = { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" }

const answer = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } })

export interface PreviewDeps {
  /** The names of the `app/mail/` templates. */
  templates: readonly string[]
  /** The HTML document of a template, as `sendMail` renders it. */
  render(template: string, props: Record<string, unknown>, request: Request): Promise<string>
}

/** `POST api/mail/render` with `{ template, props? }`: the template's document and its text part; nothing is sent. */
export async function answerPreview(request: Request, deps: PreviewDeps): Promise<Response> {
  if (request.method !== "POST")
    return answer({ error: 'Devtools data route "mail/render" answers POST' }, 405, { allow: "POST" })
  const text = await request.text()
  if (text.length > BODY_MAX) return answer({ error: `The body is over ${BODY_MAX} bytes` }, 413)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return answer({ error: "The body is not JSON" }, 400)
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return answer({ error: "The body must be an object: { template, props? }" }, 400)
  const { template, props = {} } = body as { template?: unknown; props?: unknown }
  if (typeof template !== "string" || !deps.templates.includes(template))
    return answer({ error: `No mail template ${JSON.stringify(template)}` }, 404)
  if (typeof props !== "object" || props === null || Array.isArray(props))
    return answer({ error: "props must be a JSON object" }, 400)
  try {
    const html = await deps.render(template, props as Record<string, unknown>, request)
    return answer({ html, text: htmlToText(html) })
  } catch (error) {
    return answer({ error: error instanceof Error ? error.message : String(error) }, 500)
  }
}
