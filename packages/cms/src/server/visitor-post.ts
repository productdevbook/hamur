import {
  createError,
  getRequestFingerprint,
  isHamurError,
  rateLimit,
  readBody,
  readFormData,
  type HamurEvent,
} from "hamur/server"
import { sameRequestOrigin, sha256Hex } from "hamur/server/internal"
import { answerMessage, sameOrigin } from "./admin/write.ts"
import { isTrapped } from "./form-input.ts"
import { backOf, refusalPage } from "./form-page.ts"
import { SUSPENDED } from "./request.ts"
import { READ_ONLY } from "./site-writes.ts"

/** The most bytes of a post. */
const BODY_MAX = 65_536

/** What a visitor sends without a token: a form's message or a comment. */
export type Noun = "message" | "comment"

type Limits = ReadonlyArray<ReturnType<typeof rateLimit>>

/** What one sender may post to `name` on a site, refused posts too: five a minute and fifty a day. */
export const visitorLimits = (name: string): Limits => [
  rateLimit({ limit: 5, window: 60, key: async ({ event }) => `${name}:${await getRequestFingerprint(event)}` }),
  rateLimit({
    limit: 50,
    window: 86_400,
    key: async ({ event }) => `${name}:day:${await getRequestFingerprint(event)}`,
  }),
]

const typeOf = ({ request }: HamurEvent) =>
  (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()

const isFormType = (type: string) => type === "multipart/form-data" || type === "application/x-www-form-urlencoded"

/** The page the visitor came from, on this site: the `back` of the address, else the `Referer`. */
function cameFrom(event: HamurEvent): string | undefined {
  const named = event.url.searchParams.get("back")
  if (named !== null) return backOf(named)
  const referer = event.request.headers.get("referer")
  const url = referer === null ? null : URL.parse(referer)
  return url && sameRequestOrigin(event, url.origin) ? backOf(`${url.pathname}${url.search}`) : undefined
}

type VisitorBody = FormData | Record<string, unknown>

async function bodyOf(event: HamurEvent): Promise<VisitorBody> {
  const type = typeOf(event)
  if (isFormType(type)) return readFormData(event, { maxBodySize: BODY_MAX })
  if (type !== "application/json")
    throw createError({ status: 415, message: "A form takes application/json or multipart/form-data" })
  const body = await readBody(event, { maxBodySize: BODY_MAX })
  if (typeof body !== "object" || body === null || Array.isArray(body))
    throw createError({ status: 400, message: "The body must be a JSON object" })
  return body as Record<string, unknown>
}

/** A post that passed what every visitor's post must. */
export interface VisitorPost {
  body: VisitorBody
  /** Whether a browser posted the form itself, which is answered with a page. */
  isPage: boolean
  /** The page it came from. */
  back: string | undefined
}

export interface VisitorPostOptions {
  noun: Noun
  limits: Limits
  post(event: HamurEvent, post: VisitorPost): Promise<Response>
  /** The page a browser is led to once its post is stored. */
  sent(event: HamurEvent, back: string | undefined): Promise<Response>
  /** The body of the page of a refusal that has more to say than its message. */
  refused?(event: HamurEvent, status: number, message: string, back: string | undefined): Response | undefined
  /** Answers a `GET` that asks for no page of this route: the entry of a collection of the site with its name. */
  entries(event: HamurEvent): Promise<Response>
}

/** `url` with one more key in its query. */
export const withQuery = (url: string, key: string, value: string): string =>
  `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`

/** The refusal of a post whose fields do not pass, for what is no browser. */
export const answerIssues = (message: string, issues: unknown): Response =>
  Response.json({ message, issues }, { status: 422, headers: { "cache-control": "private, no-store" } })

/** The answer of a post that is stored: the page `sent` for a browser, else `body`. */
export const answerStored = (isPage: boolean, sent: string, body: Record<string, unknown>): Response =>
  isPage
    ? new Response(null, { status: 303, headers: { location: sent, "cache-control": "private, no-store" } })
    : Response.json(body, { status: 201, headers: { "cache-control": "private, no-store" } })

/**
 * The door of a route any visitor may post to. It asks for no token, so the page with the form can be cached for everyone: a request of
 * another site is refused by its origin, a script by the field no visitor sees, and one sender by `limits`.
 */
export function visitorPosts({ noun, limits, post, sent, refused, entries }: VisitorPostOptions) {
  return async (event: HamurEvent): Promise<Response> => {
    const isPost = event.request.method === "POST"
    if (!isPost && !event.url.searchParams.has("sent")) return entries(event)
    const isPage =
      !isPost || (isFormType(typeOf(event)) && (event.request.headers.get("accept") ?? "").includes("text/html"))
    const back = cameFrom(event)
    try {
      if (!isPost) return await sent(event, back)
      if (!sameOrigin(event)) throw createError({ status: 403, message: "Cross-origin request blocked" })
      for (const limit of limits) await limit({ event, input: undefined, context: {}, next: async () => undefined })
      const body = await bodyOf(event)
      if (isTrapped(body)) throw createError({ status: 400, message: `The ${noun} was not taken` })
      return await post(event, { body, isPage, back })
    } catch (error) {
      if (!isHamurError(error)) throw error
      const isSuspended = error.message === READ_ONLY
      const [status, message] = isSuspended ? [503, SUSPENDED] : [error.status, error.message]
      if (!isPage) return answerMessage(status, message)
      return refused?.(event, status, message, back) ?? refusalPage(status, message, back, noun)
    }
  }
}

/** The ms two posts of the same text from one address are one for. */
const SAME_FOR = 60_000

export interface Sender {
  tenant: string
  /** The address of the visitor, of which nothing is stored; `undefined` when it is not known. */
  address: string | undefined
  /** Keeps the id from telling whether an address sent a text. */
  secret: string
  now: Date
}

/** The ids a post of `parts` has now and had a minute ago: one sent twice, as by a second click, is found by either. */
export async function sentIds(
  { tenant, address, secret, now }: Sender,
  where: string,
  ...parts: unknown[]
): Promise<[id: string, ...string[]]> {
  if (address === undefined) return [crypto.randomUUID()]
  const bucket = Math.floor(now.getTime() / SAME_FOR)
  const idAt = (at: number) => sha256Hex(JSON.stringify([secret, tenant, where, address, ...parts, at]))
  return [await idAt(bucket), await idAt(bucket - 1)]
}
