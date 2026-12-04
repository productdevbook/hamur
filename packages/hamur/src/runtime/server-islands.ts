import { createError } from "../app/error.ts"
import { parseServerComponentProps } from "../app/server-component.ts"
import { SERVER_ISLANDS_PATH } from "../app/server-island.ts"
import { readBodyBytes } from "../server/body.ts"
import { sealFor, unsealFor, type HamurPurpose } from "../server/crypto/seal.ts"
import type { HamurEvent } from "../server/event.ts"
import { queryProps, validatedProps, type ServerComponentModule } from "./server-components.ts"

/** `#hamur/server-islands`, the server islands of the build by name; nothing else is reachable. */
export type ServerIslandTable = ReadonlyMap<string, () => Promise<ServerComponentModule>>

const PREFIX = `/${SERVER_ISLANDS_PATH}`

/** The `<Name>` of `/_hamur/islands/<Name>`, from the app path below `app.baseURL`. */
export function serverIslandNameOf(path: string | undefined): string | undefined {
  return path?.startsWith(PREFIX) ? path.slice(PREFIX.length) : undefined
}

const purposeOf = (name: string): HamurPurpose => `hamur-island:${name}`

/** The props text of island `name`, sealed with the app key for that island and `buildId`, so no other island or build opens it. */
export function sealServerIslandProps(name: string, buildId: string, text: string): Promise<string> {
  return sealFor([buildId, text], { purpose: purposeOf(name) })
}

/** The props text `sealServerIslandProps` sealed for island `name` in build `buildId`; `undefined` for anything else. */
export async function openServerIslandProps(
  name: string,
  buildId: string,
  sealed: string,
): Promise<string | undefined> {
  const opened = await unsealFor<unknown>(sealed, { purpose: purposeOf(name) })
  return Array.isArray(opened) && opened.length === 2 && opened[0] === buildId && typeof opened[1] === "string"
    ? opened[1]
    : undefined
}

/**
 * What a cached island answer is kept by besides its name: the opened props text, so every seal of the same props shares one
 * entry; a `p` that does not open answers 400 before an entry exists.
 */
export async function serverIslandCacheText(event: HamurEvent, name: string, buildId: string): Promise<string> {
  const p = event.url.searchParams.get("p")
  const props = event.url.searchParams.get("props")
  if (p !== null && props !== null) throw tampered()
  if (p === null) return props === null ? "" : `props:${props}`
  const text = await openServerIslandProps(name, buildId, p)
  if (text === undefined) throw tampered()
  return `p:${text}`
}

const tampered = () => createError({ status: 400, message: "Invalid server island props" })
const invalid = (name: string, data?: unknown) =>
  createError({
    status: 400,
    message: `Invalid props for server island ${name}`,
    ...(data === undefined ? {} : { data }),
  })

/** The `p` and `props` of a request: the queries of a `GET`/`HEAD` (each longer than `limit` answers 413), or the JSON body of a `POST`. */
async function inputOf(event: HamurEvent, limit: number): Promise<{ p: string | null; props: string | null }> {
  if (event.method !== "POST") return { p: queryProps(event, limit, "p"), props: queryProps(event, limit) }
  const bytes = await readBodyBytes(event, { maxBodySize: limit })
  let body: unknown = {}
  try {
    if (bytes?.length) body = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw tampered()
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw tampered()
  const field = (value: unknown): string | null => {
    if (value === undefined) return null
    if (typeof value !== "string") throw tampered()
    return value
  }
  const fields = body as { p?: unknown; props?: unknown }
  return { p: field(fields.p), props: field(fields.props) }
}

/** Whether the sealed props (`p`) of a request to island `name` open for `buildId`; `true` for a request without them. */
export async function sealedPropsOpen(
  event: HamurEvent,
  name: string,
  buildId: string,
  limit: number,
): Promise<boolean> {
  const { p } = await inputOf(event, limit)
  return p === null || (await openServerIslandProps(name, buildId, p)) !== undefined
}

/**
 * The props of a request to island `name`. Sealed props (`p`) open only for this island and build, else 400 `Invalid server
 * island props`; props a browser sends (`props`) are taken only when the island exports `propsSchema`; no props is `{}`. Either text is
 * read by `parseServerComponentProps` (no back-reference, no tag but the plain ones, no app reviver), and a `propsSchema` checks both.
 */
export async function serverIslandInput(
  event: HamurEvent,
  name: string,
  module: ServerComponentModule,
  buildId: string,
  dev: boolean,
  limit: number,
): Promise<Record<string, unknown>> {
  const input = await inputOf(event, limit)
  if (input.p !== null && input.props !== null) throw tampered()
  let props: Record<string, unknown> | undefined = {}
  if (input.p !== null) {
    const text = await openServerIslandProps(name, buildId, input.p)
    props = text === undefined ? undefined : parseServerComponentProps(text)
    if (!props) throw tampered()
  } else if (input.props !== null) {
    if (module.propsSchema === undefined)
      throw createError({
        status: 400,
        message: `Server island ${name} takes sealed props only; export propsSchema to accept props a browser sends`,
      })
    props = parseServerComponentProps(input.props)
    if (!props) throw invalid(name)
  }
  return validatedProps(module.propsSchema, props, `server island ${name}`, (data) => invalid(name, data), dev)
}

/** The props of a shell's server island hole, from the `p` the build sealed; checked as the endpoint checks sealed props. */
export async function sealedServerIslandProps(
  name: string,
  module: ServerComponentModule,
  buildId: string,
  p: string | undefined,
  dev: boolean,
): Promise<Record<string, unknown>> {
  let props: Record<string, unknown> | undefined = {}
  if (p !== undefined) {
    const text = await openServerIslandProps(name, buildId, p)
    props = text === undefined ? undefined : parseServerComponentProps(text)
    if (!props) throw tampered()
  }
  return validatedProps(module.propsSchema, props, `server island ${name}`, (data) => invalid(name, data), dev)
}
