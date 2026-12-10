/**
 * `react-dom/client` and `react-dom/server`: only the server rendering and hydration tests use
 * them, and those are named divergences. The real modules read React's internals when they load,
 * which the neutral `react` does not have, so in the browser the whole test file fails to import.
 */
const unreachable = (name: string) => (): never => {
  throw new Error(`Not reachable in Vue: \`${name}\` renders React nodes.`)
}

export const renderToString = unreachable('renderToString')
export const hydrateRoot = unreachable('hydrateRoot')
export const createRoot = unreachable('createRoot')
