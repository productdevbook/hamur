import { test } from "bun:test"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import {
  consentSeen,
  expectChatServerRender,
  expectConsentServerRender,
  expectFacadeServerRender,
  expectGlobalRender,
  expectServerRender,
  renderContext,
  withGlobal,
} from "./test/support.ts"

Bun.plugin({
  name: "hamur-scripts-svelte-server",
  setup(build) {
    build.onLoad(
      { filter: /(adapter-svelte[\\/]src|scripts[\\/]src[\\/]adapters)[\\/].*\.svelte\.ts$/, namespace: "file" },
      async ({ path }) => ({
        contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
        loader: "js",
      }),
    )
    build.onLoad(
      {
        filter: /(adapter-svelte[\\/]src|scripts[\\/]src[\\/]adapters)[\\/](test[\\/])?[^\\/]*\.svelte$/,
        namespace: "file",
      },
      async ({ path }) => ({
        contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
        loader: "js",
      }),
    )
  },
})

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
const { default: Page } = await import("./test/ScriptsPage.svelte")
const { default: ConsentPage } = await import("./test/ConsentPage.svelte")
const { default: GlobalsPage } = await import("./test/GlobalsPage.svelte")
const { default: FacadesPage } = await import("./test/FacadesPage.svelte")
const { default: ChatPage } = await import("./test/ChatPage.svelte")

test("the server render records only: two callers show awaitingLoad, and a server Script is one head tag", async () => {
  const ctx = renderContext(Page)
  expectServerRender(ctx, String((await render(ctx)).body))
})

test("useScriptTriggerConsent gives the app's one object; on the server a granted consent getter grants nothing and no gated tag is written", async () => {
  const ctx = renderContext(ConsentPage)
  await render(ctx)
  await expectConsentServerRender(ctx, consentSeen)
})

test("useScripts gives the scripts the app plugin loaded by name, each with the library's status", async () => {
  expectGlobalRender(String((await render(withGlobal(renderContext(GlobalsPage)))).body))
})

test("the facades render their placeholder, play button and reserved box on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(FacadesPage)
  expectFacadeServerRender(ctx, String((await render(ctx)).body))
})

test("the chat facades render a fixed bottom-right button on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(ChatPage)
  expectChatServerRender(ctx, String((await render(ctx)).body))
})
