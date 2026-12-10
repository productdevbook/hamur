import { generateHydrationScript, isServer, renderToString } from '@solidjs/web'
import { App } from './App'

export function renderApp() {
  const ids: string[] = []
  const html = renderToString(() => <App ids={ids} />)
  return { isServer, ids, script: generateHydrationScript(), html }
}
