/** Mounts a Svelte compare example with reactive props (a `$state` object, which `mount` tracks). */
import { mount, unmount } from 'svelte'
import type { CompareProps, Controlled, OpenChange } from './mount'

export function mountSvelteWithProps(
  target: HTMLElement,
  Component: any,
  initial: CompareProps,
  onOpenChange: OpenChange,
): Controlled {
  const props = $state({ open: initial.open, container: initial.container, onOpenChange })
  const instance = mount(Component, { target, props })
  return {
    setOpen(open) {
      props.open = open
    },
    cleanup: () => void unmount(instance),
  }
}
