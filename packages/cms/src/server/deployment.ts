import { createError, useSiteConfig, type HamurEvent } from "hamur/server"
import { callerOf, isPrerender } from "hamur/server/internal"
import { below, servedPaths, servesPath } from "./request.ts"

export interface DeploymentGateOptions {
  /** `app.baseURL`. */
  baseURL: string
  /** `cms.admin.path`. */
  adminPath: string
  /** `auth.redirect.login`. */
  login: string
  /** `app.buildAssetsDir`. */
  buildAssetsDir: string
}

/**
 * The `request` hook of the admin deployment of a static site, which runs before its files and every route: a path that is not the
 * admin's, the CMS's API's, Hamur's own or the sign-in page's is a 404. What it lets through keeps its own checks, and a call the server
 * makes in process for a request it let through passes.
 */
export function createDeploymentGate({ baseURL, adminPath, login, buildAssetsDir }: DeploymentGateOptions) {
  const served = servedPaths(adminPath, login, buildAssetsDir)
  return (event: HamurEvent): void => {
    const { request } = event
    if (isPrerender(request) || callerOf(request) || servesPath(below(event.url.pathname, baseURL), served)) return
    const { url } = useSiteConfig(event)
    throw createError({
      status: 404,
      message: url ? `This deployment serves the admin; the site is at ${url}` : "This deployment serves the admin",
    })
  }
}
