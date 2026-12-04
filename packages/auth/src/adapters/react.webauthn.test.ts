import { afterEach, expect, test } from "bun:test"
import { createElement } from "react"
import type { RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-react/src/runtime/server.ts"
import { useWebAuthn } from "./react.ts"

const host = globalThis as unknown as Record<string, unknown>
const options = { registerEndpoint: "/r", authenticateEndpoint: "/a" } as const

afterEach(() => {
  delete host.window
  delete host.PublicKeyCredential
})

function Probe() {
  const webAuthn = useWebAuthn(options)
  return createElement("p", null, `${Object.keys(webAuthn).sort().join(",")} ${webAuthn.isSupported}`)
}

async function html(): Promise<string> {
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
  return String(body).replace(/<!-- -->/g, "")
}

test("the hook gives the three members and isSupported is false in the server render, so hydration agrees", async () => {
  expect(await html()).toContain("authenticate,isSupported,register false")
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  expect(await html()).toContain("authenticate,isSupported,register false")
})
