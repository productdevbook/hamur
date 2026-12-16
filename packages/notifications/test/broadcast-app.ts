import { join } from "node:path"
import { parse, stringify } from "../../hamur/src/shared/serialize.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const SAMPLE = join(import.meta.dir, "../../../apps/web/samples/notifications/live.ts")

/** An app with the live handler of the docs; `x-user` names the principal, and `GET /send?to=<id>` notifies that user. */
export const broadcastApp = async (): Promise<Record<string, string>> => ({
  "app/pages/index.ts": `import { notificationEvents } from "#server";\nexport default () => typeof notificationEvents;\n`,
  "server/index.ts": `export { notificationEvents } from "./live.ts";\nexport { send } from "./send.ts";\n`,
  "server/live.ts": await Bun.file(SAMPLE).text(),
  "server/send.ts": `import { notify } from "@hamur/notifications/server";
import { defineHandler } from "hamur/server";
export const send = defineHandler({
  route: "/send",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    await notify({ type: "User", id: event.url.searchParams.get("to") }, "invoice-paid", { invoiceId: "1" });
    return new Response("sent");
  },
});
`,
  "server/notifications/invoice-paid.ts": `import { defineNotification } from "@hamur/notifications/server";
const input = { "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) } };
export default defineNotification({ input, broadcast: ({ invoiceId }, to) => ({ invoiceId, for: to.id }) });
`,
  "server/policies/schema.cedarschema": `entity User;
action view appliesTo { principal: [User], resource: [User] };
`,
  "server/policies/users.cedar": `permit (principal, action, resource) when { resource == principal };
`,
  "server/policies/entities.ts": `import { defineEntities } from "hamur/server";
export default defineEntities({
  principal(event) {
    const id = event.request.headers.get("x-user");
    return id ? { type: "User", id } : null;
  },
  sources: {},
});
`,
})

export const broadcastConfig = (preset: string): string => `import notifications from "@hamur/notifications";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [notifications()] }));`

/** The path of the live handler. */
export const LIVE_PATH = `/_hamur/fn/${new Bun.CryptoHasher("sha256").update("#server#notificationEvents").digest("hex").slice(0, 16)}`

/** What Ada's stream holds once Bob and she were notified, Bob first; the client asks for Bob's. */
export async function adasStream(origin: string): Promise<unknown[]> {
  const input = encodeURIComponent(stringify({ type: "User", id: "bob" }, "input"))
  const response = await fetch(`${origin}${LIVE_PATH}?input=${input}`, {
    headers: { "x-user": "ada" },
    signal: AbortSignal.timeout(20_000),
  })
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ""

  const read = (async () => {
    while (!text.includes("invoice-paid") || !text.endsWith("\n\n")) {
      const { done, value } = await reader.read()
      if (done) throw new Error(`the stream ended: ${response.status} ${text}`)
      text += decoder.decode(value, { stream: true })
    }
  })()
  let arrived = false
  const settled = read.finally(() => (arrived = true)).catch(() => {})
  // on cloudflare the object reads the topic once its RPC call arrives, which may be after the first value
  for (let turn = 0; !arrived && turn < 50; turn++) {
    for (const to of ["bob", "ada"]) {
      const sent = await (await fetch(`${origin}/send?to=${to}`)).text()
      if (sent !== "sent") throw new Error(`/send answered ${sent}`)
    }
    await Promise.race([settled, Bun.sleep(100)])
  }
  await read
  await reader.cancel()
  return [...text.matchAll(/^data: (.*)$/gm)].map(([, data]) => parse(data!))
}
