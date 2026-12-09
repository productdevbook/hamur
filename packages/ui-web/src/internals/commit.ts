import type { AnyInstance } from '@hamur/ui-core/primitive/index'

/**
 * Runs `run` a microtask after the root binds and after each change of its options and of its
 * state (only the state `keys` when given), once per batch: a framework's effect after the root's
 * commit (a controller's `sync`). Not once the instance is destroyed or `element` left the
 * document: a tree removed part by part is unmounted as one, as a framework's is.
 */
export function afterCommit(
  element: Element,
  instance: AnyInstance,
  run: () => void,
  keys?: readonly string[],
) {
  let queued = false
  return instance.watch((tracker) => {
    const view = instance.view(tracker)
    const state = view.state as Record<string, unknown>
    const options = view.options as Record<string, unknown>
    // The getters are the view's prototype's: `for…in` reads each one, which tracks it.
    if (keys) for (const key of keys) void state[key]
    else for (const key in state) void state[key]
    for (const key in options) void options[key]
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (!instance.destroyed && element.isConnected) run()
    })
  })
}

/**
 * Adds the element `tag` beside `host` (`where`), bound to the root's status slot; returns its
 * removal. One the server template already holds there is kept, and stays.
 */
export function addStatus(host: HTMLElement, tag: string, where: 'after' | 'append') {
  const present = where === 'after' ? host.nextElementSibling : host.lastElementChild
  if (present?.localName === tag) return () => {}
  const status = host.ownerDocument.createElement(tag)
  if (where === 'after') host.after(status)
  else host.append(status)
  return () => status.remove()
}
