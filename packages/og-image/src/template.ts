import type { DefaultProps } from "./templates/Default.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6122 } from "./diagnostics/HAMUR_E6122.ts"

/** Typegen fills it, `OgTemplates[<Name>] = <the props of app/og/<Name>.ts>`; `Default` is the package's own. */
export interface OgTemplates {
  Default: DefaultProps
}

/** What `defineOgImage` takes. */
export interface OgImageInput<N extends keyof OgTemplates = keyof OgTemplates> {
  template?: N
  props?: OgTemplates[N]
  alt?: string
  width?: number
  height?: number
}

/** What a template reads besides its props: the request's site config. */
export interface OgTemplateContext {
  site: { url?: string; name?: string; description?: string }
}

/** A template returns the HTML of the image's `<body>`, with inline CSS. */
export type OgTemplate<P = Record<string, unknown>> = (props: P, context: OgTemplateContext) => string | OgHtml

/** The props parameter of a template, as typegen writes `OgTemplates`. */
export type OgTemplateProps<T> = T extends OgTemplate<infer P> ? P : never

/** The props of a component template: a Vue component's `$props`, the second parameter of a Svelte 5 component, the first of a Qwik `component$`, else the first parameter of a function component. */
export type OgComponentProps<T> = T extends abstract new (...args: never) => { $props: infer P }
  ? P
  : T extends (...args: infer A) => unknown
    ? A extends [infer P, string | null, number, ...unknown[]]
      ? P
      : A extends [unknown, infer P, ...unknown[]]
        ? P
        : A extends [(infer P)?, ...unknown[]]
          ? P
          : never
    : never

export function defineOgTemplate<P>(render: OgTemplate<P>): OgTemplate<P> {
  if (typeof render !== "function") throw new DiagnosticError(HAMUR_E6122, {})
  return render
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

/** Escapes text for HTML content and quoted attribute values. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ENTITIES[char]!)
}

/** HTML that `html` wrote: interpolated into another `html` template, it is kept as is. */
export class OgHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value
  }
}

function part(value: unknown): string {
  if (value instanceof OgHtml) return value.value
  if (Array.isArray(value)) return value.map(part).join("")
  if (value === null || value === undefined || value === false) return ""
  return escapeHtml(value)
}

/** A tagged template whose interpolations are escaped, except the `html` results nested in it; arrays are joined and `null`, `undefined` and `false` write nothing. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): OgHtml {
  let text = strings[0]!
  values.forEach((value, index) => {
    text += part(value) + strings[index + 1]!
  })
  return new OgHtml(text)
}
