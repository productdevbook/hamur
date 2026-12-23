import { createComponent } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { DiagnosticCode } from "hamur/adapter"
import { diagnosticURL } from "hamur/adapter"
import type { ErrorPageProps } from "hamur/app"
import { element, Anchor } from "./shared.ts"
import { Link } from "./link.ts"

const Main = element("main")

const H1 = element("h1")

const P = element("p")

const Pre = element("pre")

export function DefaultErrorPage(props: { error: ErrorPageProps }): JSX.Element {
  return createComponent(Main, {
    style: "font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem",
    get children() {
      return [
        createComponent(H1, { style: "font-size:4rem;margin:0", children: String(props.error.status) }),
        createComponent(P, { children: props.error.message }),
        (import.meta as { dev?: boolean }).dev === true && props.error.code
          ? createComponent(P, {
              get children() {
                return createComponent(Anchor, {
                  href: diagnosticURL(props.error.code as DiagnosticCode),
                  target: "_blank",
                  rel: "noopener",
                  children: props.error.code,
                })
              },
            })
          : null,
        props.error.stack ? createComponent(Pre, { children: props.error.stack }) : null,
        createComponent(Link, { to: "/", children: "Back home" }),
      ]
    },
  })
}
