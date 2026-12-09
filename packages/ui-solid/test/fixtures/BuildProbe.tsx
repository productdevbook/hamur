import { createSignal, createUniqueId, For, Show, merge, omit } from 'solid-js'
import { dynamic, Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'

// Exercises what the compiler turns into runtime imports: templates, spread, refs, events,
// reactive attributes, control flow, `dynamic` and `Portal`.
export function BuildProbe(
  props: { items?: string[]; render?: string } & JSX.HTMLAttributes<HTMLDivElement>,
) {
  const [count, setCount] = createSignal(0)
  const id = createUniqueId()
  const rest = omit(props, 'items', 'render')
  const Tag = dynamic(() => props.render ?? 'section')
  return (
    <div id={id} {...merge({ class: 'probe' }, rest)} ref={(el) => void el}>
      <button type="button" onClick={() => setCount(count() + 1)} class={{ on: count() > 0 }}>
        {count()}
      </button>
      <Show when={count() > 0}>
        <For each={props.items ?? []}>{(item) => <i data-item={item}>{item}</i>}</For>
      </Show>
      <Tag {...rest} />
      <Portal>
        <span>portal</span>
      </Portal>
    </div>
  )
}
