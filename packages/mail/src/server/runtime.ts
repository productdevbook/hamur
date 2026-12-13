/// <reference path="../env.d.ts" />
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6713 } from "hamur/diagnostics/mail/HAMUR_E6713"
import { baseURL, dev, reuse, siteUrl, transport, transports } from "#hamur/mail/config"
import { useLogger, useSiteConfig, withSpan, type HamurEvent } from "hamur/server"
import type { MailSender } from "../transport.ts"
import { serverHooks } from "./hooks.ts"
import type { TransmitDeps } from "./send.ts"

let opened: Promise<MailSender> | undefined

function open(): Promise<MailSender> {
  return (opened ??= (async () => {
    if (!transport) throw new DiagnosticError(HAMUR_E6713, {})
    const load = transports[transport.type]
    if (!load) throw new Error(`the ${transport.type} transport is not part of this version of @hamur/mail`)
    return (await load()).default(transport, { reuse })
  })().catch((error: unknown) => {
    opened = undefined
    throw error
  }))
}

export function siteOrigin(event: HamurEvent | undefined): string | undefined {
  try {
    return useSiteConfig(event).url ?? siteUrl ?? undefined
  } catch {
    return siteUrl ?? undefined
  }
}

/** What a send in the call and the task `mail:send` share. */
export const transmitDeps: TransmitDeps = {
  transport: transport?.type ?? "none",
  open,
  hooks: serverHooks,
  span: (name, fn, options) => withSpan(name, fn, options),
  sent({ label, to, event }) {
    if (!dev || transport?.type !== "outbox") return
    const origin = event ? new URL(event.request.url).origin : (siteOrigin(undefined) ?? "")
    useLogger(event)
      .child({ name: "mail" })
      .info(
        `${label} → ${to.map((address) => address.address).join(", ")} (open in devtools: ${origin}${baseURL}_hamur/devtools/#/mail)`,
      )
  },
}
