import type { OpenAPIUIProvider } from "../shared/openapi-config.ts"

export interface OpenAPIUIPageOptions {
  provider: OpenAPIUIProvider
  title: string
  documentURL: string
  nonce: string
}

const CDN = "https://cdn.jsdelivr.net"
const SCALAR_SCRIPT = {
  src: `${CDN}/npm/@scalar/api-reference@1.78.1/dist/browser/standalone.js`,
  integrity: "sha384-HVpqul+lojb2wwVK554SYr5rD2XqgJZqkYKGl4MyZarBSg+rHR9F0x1LVgzgj7JZ",
}
const SWAGGER_SCRIPT = {
  src: `${CDN}/npm/swagger-ui-dist@5.35.0/swagger-ui-bundle.js`,
  integrity: "sha384-gjRm0bEPMeTmMh5jT2cHccIwCUZSTd8YC+j0d0sXw0MdGEfScduGpSyF3ZSSLkX9",
}
const SWAGGER_STYLE = {
  href: `${CDN}/npm/swagger-ui-dist@5.35.0/swagger-ui.css`,
  integrity: "sha384-WlYgdmXYOOBWL5apwjDEZwN+U3HmXSSu5R6V5aGxEcf7z+KuRNwBhoxKVN1i3D5I",
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
const escapeHTML = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)

/** The policy of the API reference page alone, with the page's nonce. */
export function openAPIUIPolicy(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${CDN}`,
    `style-src 'self' 'unsafe-inline' ${CDN}`,
    `font-src ${CDN} data:`,
    "img-src 'self' data: https:",
    "connect-src 'self'",
    "base-uri 'none'",
    "frame-ancestors 'self'",
  ].join("; ")
}

/** The HTML page that loads the viewer from jsDelivr, pinned by version and `integrity`, and points it at `documentURL`. */
export function openAPIUIPage({ provider, title, documentURL, nonce }: OpenAPIUIPageOptions): string {
  const head = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHTML(title)}</title>\n`
  if (provider === "scalar") {
    return `${head}</head>\n<body>\n<script id="api-reference" data-url="${escapeHTML(documentURL)}" nonce="${escapeHTML(nonce)}"></script>\n<script src="${SCALAR_SCRIPT.src}" integrity="${SCALAR_SCRIPT.integrity}" crossorigin="anonymous" nonce="${escapeHTML(nonce)}"></script>\n</body>\n</html>\n`
  }
  return `${head}<link rel="stylesheet" href="${SWAGGER_STYLE.href}" integrity="${SWAGGER_STYLE.integrity}" crossorigin="anonymous">\n</head>\n<body>\n<div id="swagger-ui" data-url="${escapeHTML(documentURL)}"></div>\n<script src="${SWAGGER_SCRIPT.src}" integrity="${SWAGGER_SCRIPT.integrity}" crossorigin="anonymous" nonce="${escapeHTML(nonce)}"></script>\n<script nonce="${escapeHTML(nonce)}">SwaggerUIBundle({ url: document.getElementById("swagger-ui").dataset.url, dom_id: "#swagger-ui" });</script>\n</body>\n</html>\n`
}
