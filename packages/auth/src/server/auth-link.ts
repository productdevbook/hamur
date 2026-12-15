/// <reference path="../env.d.ts" />
import { email as configured, loadMail, siteUrl, templates } from "#hamur/auth/email"
import { baseURL } from "#hamur/auth/guards"
import { useSiteConfig, type HamurEvent } from "hamur/server"
import { absoluteUrl, escapeXml, DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5107 } from "../diagnostics/HAMUR_E5107.ts"
import { isAppPath } from "../runtime/targets.ts"
import type { AuthLinkPurpose } from "../types.ts"
import { createAuthToken } from "./token.ts"
import { HAMUR_E5110 } from "../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5130 } from "../diagnostics/HAMUR_E5130.ts"

const TEXT: Record<AuthLinkPurpose, { subject(site: string): string; intro(site: string): string; action: string }> = {
  "magic-link": {
    subject: (site) => `Sign in to ${site}`,
    intro: (site) => `Use this link to sign in to ${site}:`,
    action: "Sign in",
  },
  "verify-email": {
    subject: () => "Confirm your email",
    intro: (site) => `Use this link to confirm your email address for ${site}:`,
    action: "Confirm your email",
  },
  "password-reset": {
    subject: () => "Reset your password",
    intro: (site) => `Use this link to set a new password for ${site}:`,
    action: "Reset your password",
  },
}

/** The shape of one address, without a character JSON escapes, so `redacted` finds it in an error; `sendMail` checks the rest. */
const ADDRESS = /^[^\s@"\\\x00-\x1f\x7f]+@[^\s@"\\\x00-\x1f\x7f]+$/

function body(purpose: AuthLinkPurpose, site: string, url: string, expiresAt: Date): string {
  const { intro, action } = TEXT[purpose]
  const until = expiresAt.toISOString().slice(0, 16).replace("T", " ")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><p>${escapeXml(intro(site))}</p><p><a href="${escapeXml(url)}">${action}</a></p><p>The link works once, until ${until} UTC. If you did not ask for it, ignore this email.</p></body></html>`
}

/** `sendMail` quotes an address it refuses and a mail server may quote the link; neither may reach the app's log. */
function redacted(error: unknown, token: string, email: string): unknown {
  for (let at = error; at instanceof Error; at = at.cause) {
    const text = `${at.message}\n${at.stack}`
    if (text.includes(token) || text.includes(email))
      return new Error((error as Error).message.replaceAll(token, "<token>").replaceAll(email, "<email>"))
  }
  return error
}

/**
 * Mails `email` a link of `auth.email.<purpose>` with a single-use token; the page posts the token to a handler that calls
 * `consumeAuthToken(event, token, purpose)`, which gives `{ email, data, next }`. It looks no account up: the app decides whether to send.
 */
export async function sendAuthLink(
  event: HamurEvent,
  options: {
    purpose: AuthLinkPurpose
    /** One bare address, such as `"ada@example.com"`. */
    email: string
    /** Sealed into the token. */
    data?: unknown
    /** An app path, sealed into the token. */
    next?: string
  },
): Promise<void> {
  const { purpose, email, data, next } = options
  if (!Object.hasOwn(TEXT, purpose))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "sendAuthLink purpose",
      expected: '"magic-link", "verify-email" or "password-reset"',
      shown: JSON.stringify(purpose),
    })
  if (typeof email !== "string" || !email.isWellFormed() || !ADDRESS.test(email))
    throw new DiagnosticError(HAMUR_E5130, { subject: "sendAuthLink email", expected: "one bare address" })
  if (next !== undefined && !isAppPath(next))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "sendAuthLink next",
      expected: 'an app path such as "/account"',
      shown: JSON.stringify(next),
    })
  if (!loadMail) throw new DiagnosticError(HAMUR_E5107, {})
  const site = useSiteConfig(event)
  const origin = site.url ?? siteUrl
  if (!origin) throw new Error("@hamur/auth: sendAuthLink needs site.url: a mail holds absolute links")

  const { page, template, subject, ttl } = configured[purpose]
  const expiresAt = new Date(Date.now() + ttl * 1000)
  const token = await createAuthToken(event, { purpose, data: { email, data, next }, ttl })
  const url = `${absoluteUrl(origin, baseURL, page)}?token=${token}`
  const name = site.name ?? new URL(origin).host
  const { sendMail } = await loadMail()
  try {
    await sendMail({
      // an object takes one bare address: no list, no display name
      to: { address: email },
      subject: subject ?? TEXT[purpose].subject(name),
      ...(templates.includes(template)
        ? { template, props: { url, email, expiresAt } }
        : { html: body(purpose, name, url, expiresAt) }),
    })
  } catch (error) {
    throw redacted(error, token, email)
  }
}
