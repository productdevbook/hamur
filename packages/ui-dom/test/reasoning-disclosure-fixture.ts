import type { AnyInstance } from '@hamur/ui-core'
import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import { bindPart } from '../src/primitive'
import type * as Module from '../src/reasoning-disclosure'

type Kernel = Awaited<ReturnType<typeof loadKernel>>
type Options = Record<string, unknown>
type Slot = 'root' | 'trigger' | 'time' | 'panel' | 'viewport' | 'status'

/**
 * A ReasoningDisclosure over the DOM. As a renderer does, it patches a part, then tells its binding
 * of the commit, and binds the parts children first. A `deferred` one patches a microtask after the
 * step that changed the state.
 */
export function renderReasoningDisclosure(
  k: Kernel,
  module: typeof Module,
  {
    options = {} as Options,
    panel: panelProps = {} as Options,
    viewport: viewportProps = {} as Options,
    trigger: triggerProps = {} as Options,
    time = true,
    status = true,
    content = '<p>Trace <a href="#a">source</a></p>',
    viewportStyle = '',
    container = document.body as Element,
    deferred = false,
    /** Uses the parts as a server rendered them, open, before the block is attached. */
    before = undefined as ((viewport: HTMLElement) => void) | undefined,
  } = {},
) {
  const instance = k.kernel.createInstance(module.reasoningDisclosurePrimitive, {
    host: k.testHost.host(),
    options,
  }) as unknown as AnyInstance
  let current = options
  const stops: (() => void)[] = []
  const make = (tag: string) => document.createElement(tag)
  const parts = {
    root: make('div'),
    trigger: make('button'),
    time: make('span'),
    panel: make('div'),
    viewport: make('div'),
    status: make('div'),
  }
  const props: Record<Slot, Options> = {
    root: {},
    trigger: triggerProps,
    time: {},
    panel: panelProps,
    viewport: viewportProps,
    status: {},
  }
  const unbinds = new Map<Slot, ReturnType<typeof bindPart>>()
  const bind = (slot: Slot) => {
    if (!unbinds.has(slot)) unbinds.set(slot, bindPart(instance, slot, parts[slot], props[slot]))
  }
  const unbind = (slot: Slot) => {
    unbinds.get(slot)?.()
    unbinds.delete(slot)
  }
  let bound = false
  let placed = false
  const place = (present: boolean) => {
    if (!bound || present === placed) return
    placed = present
    if (present) {
      if (!parts.panel.isConnected) parts.trigger.after(parts.panel)
      bind('viewport')
      bind('panel')
    } else {
      unbind('viewport')
      unbind('panel')
      parts.panel.remove()
    }
  }
  const watch = (slot: Slot) => {
    const handle = instance.part(slot as never, props[slot] as never)
    parts[slot].id = `${slot}-id`
    stops.push(
      handle.register(parts[slot].id),
      handle.watch(
        () => props[slot],
        (result) => {
          const commit = () => {
            for (const [name, value] of Object.entries(result.attrs)) {
              if (value === undefined) parts[slot].removeAttribute(name)
              else parts[slot].setAttribute(name, value)
            }
            if (slot === 'panel') place(result.present)
            unbinds.get(slot)?.update({ ...props[slot] })
          }
          if (deferred) queueMicrotask(commit)
          else commit()
        },
      ),
    )
  }

  parts.viewport.innerHTML = content
  parts.viewport.style.cssText = viewportStyle
  parts.panel.append(parts.viewport)
  parts.trigger.append('Thinking ', ...(time ? [parts.time] : []))
  parts.root.append(parts.trigger, ...(status ? [parts.status] : []))
  container.append(parts.root)
  const slots: Slot[] = [
    ...(time ? (['time'] as const) : []),
    'trigger',
    'viewport',
    'panel',
    ...(status ? (['status'] as const) : []),
    'root',
  ]
  const attach = () => {
    bound = true
    for (const slot of slots) {
      if (slot === 'viewport') place(instance.part('panel' as never).evaluate(panelProps).present)
      else if (slot !== 'panel') bind(slot)
    }
    instance.keep()
    instance.hydrated()
  }
  const detach = () => {
    for (const slot of slots) unbind(slot)
    bound = false
    placed = false
    instance.destroy()
  }
  for (const slot of slots) watch(slot)
  stops.push(
    instance.watch((tracker) => {
      const view = instance.view(tracker)
      parts.time.textContent = module.reasoningDisclosureTimeText(view.state, view.options)
    }),
  )
  if (before) {
    parts.trigger.after(parts.panel)
    before(parts.viewport)
  }
  attach()

  return {
    instance,
    ...parts,
    link: parts.viewport.querySelector('a') as HTMLAnchorElement,
    isOpen: () => parts.trigger.getAttribute('aria-expanded') === 'true',
    said: () => parts.status.textContent,
    distance: () =>
      parts.viewport.scrollHeight - parts.viewport.clientHeight - parts.viewport.scrollTop,
    update(next: Options) {
      current = { ...current, ...next }
      instance.update(current as never)
    },
    attach,
    detach,
    unmount() {
      detach()
      for (const stop of stops) stop()
      parts.root.remove()
    },
  }
}

export type RenderedReasoningDisclosure = ReturnType<typeof renderReasoningDisclosure>
