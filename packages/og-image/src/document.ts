import { escapeHtml } from "./template.ts"

/** Where Hamur answers the image's own requests from `.output/public` (build and bun). */
export const SERVED_ORIGIN = "https://og.hamur.invalid"

export interface WrapperInput {
  html: string
  width: number
  height: number
  origin: string
  baseURL: string
}

/** The template's HTML in the document every rasteriser opens; no script runs in it. */
export function wrapperDocument({ html, width, height, origin, baseURL }: WrapperInput): string {
  const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src data: ${origin}; font-src data:`
  return [
    `<!doctype html><html><head><meta charset="utf-8">`,
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">`,
    `<base href="${escapeHtml(`${origin}${baseURL}`)}">`,
    `<style>html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden}</style>`,
    `</head><body>${html}</body></html>`,
  ].join("\n")
}
