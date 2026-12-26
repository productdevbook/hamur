import { issuePath } from "../app/action.ts"
import { createError } from "../app/error.ts"
import type { Head, HeadInput } from "../app/head.ts"
import { parseServerComponentProps, SERVER_COMPONENTS_PATH } from "../app/server-component.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2090 } from "../shared/diagnostics/server/HAMUR_E2090.ts"
import { readBodyBytes, tooLarge } from "../server/body.ts"
import { eventInternals, type HamurEvent } from "../server/event.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"

/** A module of `#hamur/server-components`. */
export interface ServerComponentModule {
  default: unknown
  propsSchema?: unknown
}

/** `#hamur/server-components`, the server-only components of the build by name; nothing else is reachable. */
export type ServerComponentTable = ReadonlyMap<string, () => Promise<ServerComponentModule>>

const PREFIX = `/${SERVER_COMPONENTS_PATH}`

/** The `<Name>` of `/_hamur/components/<Name>`, from the app path below `app.baseURL`. */
export function serverComponentNameOf(path: string | undefined): string | undefined {
  return path?.startsWith(PREFIX) ? path.slice(PREFIX.length) : undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)

const invalid = (name: string, data?: unknown) =>
  createError({
    status: 400,
    message: `Invalid props for server-only component ${name}`,
    ...(data === undefined ? {} : { data }),
  })

/** The query `name` (`props` by default) of a `GET`/`HEAD`; one longer than `limit` answers 413, before a cache sees its URL. */
export function queryProps(event: HamurEvent, limit: number, name = "props"): string | null {
  const text = event.url.searchParams.get(name)
  if (text !== null && text.length > limit) throw tooLarge()
  return text
}

/**
 * The props of a request: the `props` query of a `GET`/`HEAD`, the body of a `POST`, both the serializer's text and bounded by
 * `limit`, the request's body limit (`server.maxBodySize`, or the path's `bodyLimit` rule); no `props` is `{}`. A text
 * `parseServerComponentProps` refuses answers 400 (no back-reference, no tag but the plain ones, no app reviver, since the text
 * is anyone's); with a `propsSchema`, its issues answer 400 too, listed in dev.
 */
export async function serverComponentInput(
  event: HamurEvent,
  name: string,
  module: ServerComponentModule,
  dev: boolean,
  limit = eventInternals(event).maxBodySize,
): Promise<Record<string, unknown>> {
  let text: string | null
  if (event.method === "POST") {
    const bytes = await readBodyBytes(event, { maxBodySize: limit })
    text = bytes ? new TextDecoder().decode(bytes) : null
  } else text = queryProps(event, limit)
  const props = text === null ? {} : parseServerComponentProps(text)
  if (!props) throw invalid(name)
  return validatedProps(module.propsSchema, props, `server-only component ${name}`, (data) => invalid(name, data), dev)
}

/** The props a `propsSchema` (Standard Schema) gives for `props`, or `props` without one; its issues answer `invalid`, listed in dev. */
export async function validatedProps(
  schema: unknown,
  props: Record<string, unknown>,
  owner: string,
  invalid: (data?: unknown) => Error,
  dev: boolean,
): Promise<Record<string, unknown>> {
  if (schema === undefined) return props
  const standard = (schema as StandardSchemaV1 | null)?.["~standard"]
  if (typeof standard?.validate !== "function")
    throw new DiagnosticError(HAMUR_E2090, { what: `propsSchema of ${owner}` })
  const result = await standard.validate(props)
  if (result.issues)
    throw invalid(
      dev ? { issues: result.issues.map(({ path, message }) => ({ path: issuePath(path), message })) } : undefined,
    )
  return isRecord(result.value) ? result.value : props
}

/** A head that keeps what the component pushed, so the answer can carry it beside the HTML. */
export function recordingHead(head: Head): { head: Head; input(): HeadInput | undefined } {
  const pushed: Array<{ input: HeadInput }> = []
  return {
    head: {
      push(input, options) {
        const slot = { input }
        pushed.push(slot)
        const entry = head.push(input, options)
        return {
          patch(next) {
            slot.input = next
            entry.patch(next)
          },
          dispose() {
            const at = pushed.indexOf(slot)
            if (at !== -1) pushed.splice(at, 1)
            entry.dispose()
          },
        }
      },
      render: () => head.render(),
      apply: () => head.apply(),
    },
    input: () => mergeHeadInputs(pushed.map(({ input }) => input)),
  }
}

const LISTS = ["meta", "link", "script", "style", "noscript"] as const
const RECORDS = ["templateParams", "base", "htmlAttrs", "bodyAttrs"] as const

/** One `HeadInput` of several in push order: lists concatenated, attribute records merged, the last title and template kept. */
export function mergeHeadInputs(inputs: readonly HeadInput[]): HeadInput | undefined {
  if (!inputs.length) return undefined
  const merged: Record<string, unknown> = {}
  for (const input of inputs) {
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined) continue
      if ((LISTS as readonly string[]).includes(key))
        merged[key] = [...((merged[key] as unknown[] | undefined) ?? []), ...(value as unknown[])]
      else if (key === "jsonLd")
        merged[key] = [...((merged[key] as unknown[] | undefined) ?? []), ...(Array.isArray(value) ? value : [value])]
      else if ((RECORDS as readonly string[]).includes(key))
        merged[key] = { ...(merged[key] as object | undefined), ...(value as object) }
      else merged[key] = value
    }
  }
  return merged as HeadInput
}

/** The endpoint's answer text, `{ html, css, head? }`, with `<` escaped like every JSON the server writes into reach of HTML. */
export function serverComponentBody(html: string, css: readonly string[], head: HeadInput | undefined): string {
  return JSON.stringify({ html, css, ...(head ? { head } : {}) }).replace(/</g, "\\u003c")
}
