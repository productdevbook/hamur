/** What a mail's document may load in the `mail` tab's frame. */
export const MAIL_CSP = "default-src 'none'; img-src * data:; style-src 'unsafe-inline'"

/** The mail's document inside one that starts with the policy, so no markup in the mail comes before it. */
export function framedDocument(html: string): string {
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${MAIL_CSP}"></head><body style="margin:0">${html}</body></html>`
}

/** The props box's text as an object, or why it is not one. */
export function parseProps(text: string): { props: Record<string, unknown> } | { error: string } {
  if (text.trim() === "") return { props: {} }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    return { error: `Props are not JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return { error: "Props must be a JSON object" }
  return { props: value as Record<string, unknown> }
}

/** The file name a download of the outbox message `name` gets. */
export const emlFileName = (name: string): string => `${name.replace(/[^\w.@-]+/g, "_")}.eml`
