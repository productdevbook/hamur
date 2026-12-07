import { startPublicPath } from "hamur/adapter"

/** The `base` a Qwik container is rendered with: the prefix the start moved the build's files to, else the one the build wrote. */
export function containerBase(
  manifest: { publicPath?: string },
  env: Record<string, string | undefined>,
  baseURL: string,
  buildAssetsDir: string,
): string {
  return startPublicPath(manifest, env, baseURL, buildAssetsDir) ?? manifest.publicPath ?? `${baseURL}${buildAssetsDir}`
}
