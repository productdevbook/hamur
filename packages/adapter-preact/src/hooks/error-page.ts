import { createElement } from "preact"
import type { DiagnosticCode } from "hamur/adapter"
import { diagnosticURL } from "hamur/adapter"
import type { ErrorPageProps } from "hamur/app"
import { Link } from "./link.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

export function DefaultErrorPage({ error }: { error: ErrorPageProps }) {
  return createElement(
    "main",
    { style: { fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" } },
    createElement("h1", { style: { fontSize: "4rem", margin: 0 } }, String(error.status)),
    createElement("p", null, error.message),
    isDev && error.code
      ? createElement(
          "p",
          null,
          createElement(
            "a",
            { href: diagnosticURL(error.code as DiagnosticCode), target: "_blank", rel: "noopener" },
            error.code,
          ),
        )
      : null,
    error.stack ? createElement("pre", { style: { textAlign: "left", overflow: "auto" } }, error.stack) : null,
    createElement(Link, { to: "/" }, "Back home"),
  )
}
