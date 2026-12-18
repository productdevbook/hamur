import type { HamurEvent } from "hamur/server"
import { appPathOf } from "./shell.ts"
import type { AdminConfig } from "./types.ts"

/** The policy every admin answer adds to the app's own: the admin is never framed. */
export const ADMIN_POLICY = "frame-ancestors 'none'"

/**
 * Adds `ADMIN_POLICY` to an answer below `admin.path` as a policy of its own beside the app's, which a browser enforces both of
 * (CSP Level 3 §8.1), so a policy the app's route rules set keeps every directive.
 */
export function withAdminPolicy(
  admin: Pick<AdminConfig, "path" | "baseURL">,
  event: HamurEvent,
  response: Response,
): void {
  const path = appPathOf(admin.baseURL, new URL(event.request.url).pathname)
  if (path === admin.path || path.startsWith(`${admin.path}/`))
    response.headers.append("content-security-policy", ADMIN_POLICY)
}
