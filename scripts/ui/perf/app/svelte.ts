import { flushSync, mount, unmount } from 'svelte'
import SvelteBench from './SvelteBench.svelte'
import { install } from './common'

let instance: Record<string, unknown> | undefined
let container: HTMLElement | undefined

install({
  name: 'next-svelte',
  mount(kind, n) {
    container = document.createElement('div')
    document.body.append(container)
    instance = mount(SvelteBench, { target: container, props: { kind, n } })
    flushSync()
  },
  unmount() {
    if (instance) {
      unmount(instance)
      flushSync()
    }
    container?.remove()
    instance = undefined
    container = undefined
  },
})
