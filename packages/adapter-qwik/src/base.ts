/**
 * The prefix a page writes for the client build's files, chosen as the core's server does at start: `HAMUR_APP_CDN_URL` when it
 * is set (empty means no CDN), else the build's own prefix when it is a CDN URL, else the request's base and `buildAssetsDir`.
 */
export function renderBase(built: string, baseURL: string, buildAssetsDir: string, cdnEnv: string | undefined): string {
  const dir = buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  const under = (prefix: string) => `${prefix.replace(/\/*$/, "")}/${dir ? `${dir}/` : ""}`
  if (cdnEnv === undefined) return /^https?:/.test(built) ? built : under(baseURL)
  return cdnEnv === "" ? under(baseURL) : under(cdnEnv)
}
