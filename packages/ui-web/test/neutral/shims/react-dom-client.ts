/**
 * `react-dom/client` and `react-dom/server` for the web neutral run. The real modules read React's
 * internals when they load, which the neutral `react` does not have, so in the browser the whole
 * test file fails to import. Only the tests that mount or hydrate a React tree call them, and those
 * are named divergences.
 */
const unreachable = (name: string) => (): never => {
  throw new Error(`Not reachable on web: \`${name}\` renders React nodes.`)
}

export const renderToString = unreachable('renderToString')
export const hydrateRoot = unreachable('hydrateRoot')
export const createRoot = unreachable('createRoot')

// `vitest-browser-react`, which the dependency optimizer bundles, imports the module's default.
export default { renderToString, hydrateRoot, createRoot }
