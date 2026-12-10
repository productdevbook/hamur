import { flushSync, mount, tick, unmount } from 'svelte'
import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import AgentPage from './fixtures/AgentPage.svelte'

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

defineAgentSuite('Svelte', {
  async mount(callbacks) {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(AgentPage, {
      target: container,
      props: { long: LONG_LABEL, ...callbacks },
    })
    flushSync()
    await tick()
    await frame()
    return { container, unmount: () => unmount(app) }
  },
  async flush() {
    flushSync()
    await tick()
    await frame()
  },
})
