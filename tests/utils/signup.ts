import { parse } from "../../packages/hamur/src/shared/serialize.ts"

const VALUES: Record<string, string> = { name: "ann", "n:age": "30", "n:info.height": "180", "b:agree": "on" }

export const inputNames = (html: string): Array<string | undefined> =>
  [...html.matchAll(/<input name="([^"]+)"/g)].map((match) => match[1])

/** Posts the signup form of `tests/fixtures/actions` the way a browser would, with the field names the page rendered, and returns what the handler returned, as the page answers with it. */
export async function submitSignup(
  send: (path: string, init: RequestInit) => Promise<Response>,
  html: string,
): Promise<unknown> {
  const body = new URLSearchParams()
  for (const name of inputNames(html)) body.set(name!, VALUES[name!] ?? "")
  const id = new Bun.CryptoHasher("sha256").update("#server#signup").digest("hex").slice(0, 16)
  const response = await send(`/signup?_fn=${id}`, { method: "POST", body, headers: { accept: "text/html" } })
  const payload = parse((await response.text()).match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
    handlerState?: { value?: unknown }
  }
  return payload.handlerState?.value
}

export const SIGNUP_TYPED = { name: "ann", age: 30, info: { height: 180 }, agree: true }
