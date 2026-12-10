import { generateHydrationScript, isServer, renderToString } from '@solidjs/web'
import { CompositionRoot } from './root'

/**
 * Loaded as the server copy (`?bnssr`, `serverGraph.mts`): renders a composition with
 * `renderToString` of the server build of `@solidjs/web`.
 */
export function renderOnServer(name: string, open: boolean) {
  if (!isServer) {
    throw new Error('Base UI test: load test/ssr/server.tsx as the server copy (?bnssr).')
  }
  const html = renderToString(() => <CompositionRoot name={name} open={open} />)
  return { html, script: generateHydrationScript() }
}
