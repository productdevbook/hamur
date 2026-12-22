import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { APP, event, fixture, mockAuthTemplates, providerStub, run, start } from "../../../../test/oauth.ts"

mockAuthTemplates()

const { oauthSteam, STEAM_ENDPOINT } = await import("./steam.ts")

describe("Steam OpenID 2.0 with a sealed state", () => {
  let stub: ReturnType<typeof providerStub>
  let valid = true
  beforeAll(() => {
    stub = providerStub(
      () =>
        new Response(`ns:http://specs.openid.net/auth/2.0\nis_valid:${valid}\n`, {
          headers: { "content-type": "text/plain" },
        }),
    )
  })
  afterAll(() => stub?.stop())

  const handler = oauthSteam({
    onSuccess: (_event, { user }) => Response.json(user),
    onError: (_event, error) => Response.json(error),
  })

  /** A started flow and the assertion Steam would send back to it, edited by `edit`. */
  async function assertion(edit: (params: URLSearchParams) => void = () => {}) {
    const { location, cookie } = await start(handler, "/auth/steam")
    const returnTo = location.searchParams.get("openid.return_to")!
    const params = new URLSearchParams(await fixture<Record<string, string>>("steam"))
    params.set("openid.return_to", returnTo)
    edit(params)
    const query = new URL(returnTo).searchParams
    for (const [key, value] of params) query.append(key, value)
    return { params, path: `/auth/steam?${query}`, cookie }
  }

  const answer = async (path: string, cookie: string) => {
    const before = stub.seen.length
    const result = await run(handler, event(path, { headers: { cookie } }))
    return { result, sent: stub.seen.slice(before) }
  }

  test("the start redirects to Steam's OpenID endpoint with identifier_select and a return_to that carries hamur_state", async () => {
    const { location, cookie } = await start(handler, "/auth/steam")
    expect(`${location.origin}${location.pathname}`).toBe(STEAM_ENDPOINT)
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      "openid.ns": "http://specs.openid.net/auth/2.0",
      "openid.mode": "checkid_setup",
      "openid.realm": APP,
      "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
      "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
    })
    const returnTo = new URL(location.searchParams.get("openid.return_to")!)
    expect(`${returnTo.origin}${returnTo.pathname}`).toBe(`${APP}/auth/steam`)
    expect(returnTo.searchParams.get("hamur_state")).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(cookie).toStartWith("__Host-hamur-oauth-877b8962cff91541=")
  })

  test("a valid assertion is sent back with every openid.* field, sig and signed included, only mode changed; the user is the SteamID", async () => {
    const { params, path, cookie } = await assertion()
    const { result, sent } = await answer(path, cookie)
    expect(await (result as Response).json()).toEqual({
      steamId: "76561197960287930",
      claimedId: "https://steamcommunity.com/openid/id/76561197960287930",
    })
    expect(sent.length).toBe(1)
    expect([sent[0]!.method, sent[0]!.host, sent[0]!.path, sent[0]!.headers.get("content-type")]).toEqual([
      "POST",
      "steamcommunity.com",
      "/openid/login",
      "application/x-www-form-urlencoded",
    ])
    const expected = [...params].map(([key, value]): [string, string] => [
      key,
      key === "openid.mode" ? "check_authentication" : value,
    ])
    expect([...new URLSearchParams(sent[0]!.body)]).toEqual(expected)
    expect(new URLSearchParams(sent[0]!.body).get("openid.sig")).toBe("W0u5DRbtHE1GG0ZKXjerUZDUGmc=")
  })

  test("is_valid:false from Steam answers 401 Steam OpenID check failed", async () => {
    valid = false
    try {
      const { path, cookie } = await assertion()
      const { result } = await answer(path, cookie)
      expect([(result as { status: number }).status, (result as Error).message]).toEqual([
        401,
        "Steam OpenID check failed",
      ])
    } finally {
      valid = true
    }
  })

  test("a callback without hamur_state is refused with 400 before check_authentication", async () => {
    const { params, cookie } = await assertion()
    const { result, sent } = await answer(`/auth/steam?${params}`, cookie)
    expect([(result as { status: number }).status, (result as Error).message, sent.length]).toEqual([
      400,
      "Invalid OAuth state",
      0,
    ])
  })

  const refusals: Array<[string, (params: URLSearchParams) => void]> = [
    [
      "claimed_id differs from identity",
      (params) => params.set("openid.claimed_id", "https://steamcommunity.com/openid/id/76561197960287931"),
    ],
    [
      "claimed_id missing from openid.signed",
      (params) => params.set("openid.signed", "signed,op_endpoint,identity,return_to,response_nonce,assoc_handle"),
    ],
    [
      "identity missing from openid.signed",
      (params) => params.set("openid.signed", "signed,op_endpoint,claimed_id,return_to,response_nonce,assoc_handle"),
    ],
    ["another op_endpoint", (params) => params.set("openid.op_endpoint", "https://evil.test/openid/login")],
    ["mode other than id_res", (params) => params.set("openid.mode", "setup_needed")],
    [
      "a claimed_id outside Steam's form",
      (params) => (
        params.set("openid.claimed_id", "https://evil.test/openid/id/1"),
        params.set("openid.identity", "https://evil.test/openid/id/1")
      ),
    ],
    ["another return_to", (params) => params.set("openid.return_to", `${APP}/auth/steam?hamur_state=x`)],
    ["a field given twice", (params) => params.append("openid.identity", params.get("openid.identity")!)],
  ]
  for (const [what, edit] of refusals) {
    test(`an assertion with ${what} answers 401 before check_authentication`, async () => {
      const { path, cookie } = await assertion(edit)
      const { result, sent } = await answer(path, cookie)
      expect([(result as { status: number }).status, (result as Error).message, sent.length]).toEqual([
        401,
        "Steam OpenID check failed",
        0,
      ])
    })
  }

  test("a cancel at Steam reaches onError; a replayed callback, its cookie cleared, answers 400", async () => {
    const { path, cookie } = await assertion((params) => params.set("openid.mode", "cancel"))
    const { result, sent } = await answer(path, cookie)
    expect([await (result as Response).json(), sent.length]).toEqual([{ error: "cancel" }, 0])
    const replay = await run(handler, event(path))
    expect((replay as Error).message).toBe("Invalid OAuth state")
  })
})
