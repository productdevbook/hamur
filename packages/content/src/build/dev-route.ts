/** `hamur dev`: the runner answers `<route>/chunks/<name>.json` and `<route>/search/<name>.json` from the dev index. */
export const DEV_ROUTE = "/_hamur/content/dev"

/** `hamur dev` re-runs the build loaders here, then the app's dev door drops the live results and answers 204. */
export const REFRESH_ROUTE = "/_hamur/content/refresh"
