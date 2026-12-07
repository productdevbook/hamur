import { startPublicPath } from "hamur/adapter"

/** The prefix a page writes for the client build's files, chosen as the core's server does at start from the prefix the build wrote. */
export const renderBase = (
  built: string,
  baseURL: string,
  buildAssetsDir: string,
  env: Record<string, string | undefined>,
): string => startPublicPath({ publicPath: built }, env, baseURL, buildAssetsDir) ?? built
