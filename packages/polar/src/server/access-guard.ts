/// <reference path="../env.d.ts" />
import { redirect as targets } from "#hamur/polar/config"
import { redirect } from "hamur/app"
import { createError, prefersHtml, type FunctionMiddleware } from "hamur/server"
import type { BenefitName } from "../index.ts"
import { access } from "./runtime.ts"

type Step = NonNullable<FunctionMiddleware["server"]>

/** A `GET` or `HEAD` that prefers HTML; a WebSocket upgrade never is one, whatever its `Accept`. */
function isDocument(request: Request): boolean {
  if (request.headers.get("upgrade")?.toLowerCase() === "websocket") return false
  return (request.method === "GET" || request.method === "HEAD") && prefersHtml(request)
}

/** The `server` part of `requireAccess`, which passes the benefit. In a request list (its `context` is `event.context`) a document request goes to `redirect.pricing`. */
export const accessGuard = async ({
  event,
  context,
  next,
  benefit,
}: Parameters<Step>[0] & { benefit?: BenefitName }): Promise<unknown> => {
  const open = await access.opens(event, benefit as BenefitName)
  if (open) return next()
  if (context === event.context && isDocument(event.request)) throw redirect(targets.pricing)
  if (open === undefined) throw createError({ status: 401, message: "Unauthorized" })
  throw createError({ status: 403, message: `This needs ${JSON.stringify(benefit)}`, data: { benefit } })
}
