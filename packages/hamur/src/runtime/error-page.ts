import type { ErrorPageProps } from "../app/error.ts"
import { escapeHtml } from "../shared/escape.ts"

export function errorDocument({ status, message }: ErrorPageProps, stack?: string): string {
  const title = escapeHtml(`${status} ${message}`)
  const detail = stack ? `<pre>${escapeHtml(stack)}</pre>` : ""
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body><h1>${status}</h1><p>${escapeHtml(message)}</p>${detail}</body></html>`
}
