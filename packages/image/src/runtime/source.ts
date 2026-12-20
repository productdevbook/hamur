export const REMOTE = /^https?:\/\//i

/** The `hamur` provider's route below `baseURL` unless `image.endpoint.path` names another. */
export const IMAGE_ROUTE = "_hamur/image/"

/** `app.buildAssetsDir` below `baseURL` unless the build wrote another into the options. */
export const ASSETS_DIR = "_hamur/"

/** A local `src` as the path below the source dir: no `app.baseURL`, query, hash or leading slash. */
export function localPath(src: string, baseURL: string): string {
  let path = src.split(/[?#]/, 1)[0]!
  if (baseURL !== "/" && path.startsWith(baseURL)) path = path.slice(baseURL.length)
  return path.replace(/^\/+/, "")
}
