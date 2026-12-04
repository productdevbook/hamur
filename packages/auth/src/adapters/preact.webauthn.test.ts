import { expect, test } from "bun:test"
import { h } from "preact"
import type { RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-preact/src/runtime/server.ts"
import { useWebAuthn } from "./preact.ts"

const options = { registerEndpoint: "/r", authenticateEndpoint: "/a" } as const

function Probe() {
  const webAuthn = useWebAuthn(options)
  return h("p", null, `${Object.keys(webAuthn).sort().join(",")} ${webAuthn.isSupported}`)
}

test("the hook gives the three members and isSupported is false in the server render, so hydration agrees", async () => {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component: Probe }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  const { body } = await render(context)
  expect(String(body)).toContain("authenticate,isSupported,register false")
})
