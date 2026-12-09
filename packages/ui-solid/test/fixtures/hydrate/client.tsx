import { hydrate, isServer } from '@solidjs/web'
import { App } from './App'

export function hydrateApp(container: HTMLElement) {
  const ids: string[] = []
  const dispose = hydrate(() => <App ids={ids} />, container)
  return { isServer, ids, dispose }
}
