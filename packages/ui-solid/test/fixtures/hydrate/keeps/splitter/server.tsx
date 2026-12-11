import { generateHydrationScript, renderToString } from '@solidjs/web'
import { App } from './App'

export function renderApp() {
  return { html: renderToString(() => App() as never), script: generateHydrationScript() }
}
