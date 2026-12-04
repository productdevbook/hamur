import { mkdirSync, watch } from "node:fs"
import { addDevtoolsTab, createResolver, extendDevtoolsRpc, useDevChannel, type HamurContext } from "hamur/kit"
import type { ResolvedMailTransport } from "../types.ts"
import { listOutbox, readOutbox, type MailSummary, type OutboxRecord } from "./outbox.ts"

const MAIL_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" fill-opacity="0.16" stroke="none"></rect><path d="M3 7l9 6 9-6M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"></path></svg>'

declare module "hamur" {
  interface HamurDevEvents {
    /** The outbox changed; `messages` is the whole list, newest first. */
    "devtools:mail": { messages: MailSummary[] }
  }
}

export interface MailListAnswer {
  transport: string
  messages: MailSummary[]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The `mail` tab, its RPCs and the `devtools:mail` push; `hamur dev` only has the RPCs and the push. */
export function setupMailDevtools(
  hamur: HamurContext,
  options: { transport: ResolvedMailTransport | undefined; templates: () => string[] },
): void {
  const { transport } = options
  addDevtoolsTab({
    name: "mail",
    title: "Mail",
    icon: MAIL_ICON,
    view: { type: "module", entry: createResolver(import.meta.url).resolve("../devtools.ts") },
  })
  if (!hamur.options.dev) return
  const dir = transport?.type === "outbox" ? transport.dir : undefined
  let serverUrl: URL | undefined
  hamur.hooks.hook("dev:ready", ({ url }) => {
    serverUrl = new URL(url)
  })

  extendDevtoolsRpc("mail:list", async (): Promise<MailListAnswer> => ({
    transport: transport?.type ?? "none",
    messages: dir === undefined ? [] : await listOutbox(dir),
  }))
  extendDevtoolsRpc("mail:message", async (args: unknown): Promise<{ record: OutboxRecord; eml: string }> => {
    const name = isObject(args) ? args.name : undefined
    const found = dir !== undefined && typeof name === "string" ? await readOutbox(dir, name) : undefined
    if (!found) throw new Error(`No message ${JSON.stringify(name)} in the outbox`)
    return found
  })
  extendDevtoolsRpc("mail:templates", () => ({ templates: options.templates() }))
  extendDevtoolsRpc("mail:render", async (args: unknown): Promise<{ html: string; text: string }> => {
    if (!serverUrl) throw new Error("The dev server is not serving yet")
    const target = new URL(`${hamur.options.app.baseURL}_hamur/devtools/api/mail/render`, serverUrl)
    const response = await fetch(target, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(isObject(args) ? { template: args.template, props: args.props } : {}),
      ...(target.protocol === "https:" ? { tls: { rejectUnauthorized: false } } : {}),
    })
    const answer = (await response.json().catch(() => ({}))) as { html?: string; text?: string; error?: string }
    if (!response.ok || typeof answer.html !== "string")
      throw new Error(answer.error ?? `The template preview answered ${response.status}`)
    return { html: answer.html, text: answer.text ?? "" }
  })

  if (dir === undefined) return
  const channel = useDevChannel()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    mkdirSync(dir, { recursive: true })
    watch(dir, { persistent: false }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        void listOutbox(dir).then((messages) => channel.send("devtools:mail", { messages }, "devtools"))
      }, 50)
    })
  } catch {}
}
