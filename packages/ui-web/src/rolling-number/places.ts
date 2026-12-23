import type { RollingNumberPlace } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberTags,
} from '@hamur/ui-dom/rolling-number'
import type { NativeBinding, PartHooks } from '../internals/primitive'

type Slot = keyof typeof rollingNumberTags
type Props = Record<string, unknown>

interface Node {
  key: string
  slot: Slot
  props?: Props | undefined
  text?: string | undefined
  children?: Node[] | undefined
}

interface Drawn {
  element: HTMLElement
  slot: Slot
  item: unknown
  unbind: NativeBinding
}

const toNode = (place: RollingNumberPlace, list = ''): Node => ({
  key: `${list}/${place.key}`,
  slot: place.kind,
  props: { place },
  text: place.kind === 'text' ? place.text : undefined,
  children:
    place.kind === 'text'
      ? undefined
      : place.glyphs.map((glyph) => ({
          key: `${list}/${place.key}/${glyph.id}`,
          slot: 'glyph',
          props: { glyph },
          text: glyph.text,
        })),
})

const getKeys = ({ key, children = [] }: Node): string[] => [key, ...children.flatMap(getKeys)]

/** The Root's parts, which it renders itself: a server template's elements are adopted. */
export const placesHooks: PartHooks = {
  bind(element, instance: AnyInstance, { bindPart }) {
    const drawn = new Map<string, Drawn>()
    const slotOf = (slot: Slot) => `rolling-number-${slot}`

    const patch = (parent: HTMLElement, nodes: Node[]) => {
      let index = 0
      for (const { key, slot, props, text, children } of nodes) {
        const item = props && (props.place ?? props.glyph)
        let entry = drawn.get(key)
        if (!entry) {
          const written = parent.children[index] as HTMLElement | undefined
          const adopted =
            written?.getAttribute('data-slot') === slotOf(slot) &&
            !Array.from(drawn.values()).some((other) => other.element === written)
          const child = adopted
            ? written
            : element.ownerDocument.createElement(rollingNumberTags[slot])
          if (!adopted) parent.insertBefore(child, written ?? null)
          entry = { element: child, slot, item, unbind: bindPart(slot, child, { ...props }) }
          drawn.set(key, entry)
        } else {
          if (parent.children[index] !== entry.element)
            parent.insertBefore(entry.element, parent.children[index] ?? null)
          if (entry.item !== item) {
            entry.item = item
            entry.unbind.update({ ...props })
          }
        }
        if (text !== undefined && entry.element.textContent !== text)
          entry.element.textContent = text
        if (children) patch(entry.element, children)
        index += 1
      }
      while (parent.children.length > index) parent.lastElementChild!.remove()
    }

    const stop = instance.watch((tracker) => {
      const view = instance.view(tracker)
      const state = view.state as never
      const options = view.options as never as { announce: boolean }
      const display = getRollingNumberDisplay(state, options as never)
      const nodes: Node[] = [
        { key: 'value', slot: 'value', text: getRollingNumberText(state, options as never) },
        {
          key: 'display',
          slot: 'display',
          children: [
            ...display.before.map((place) => toNode(place, 'before')),
            ...(display.number.length
              ? [
                  {
                    key: 'number',
                    slot: 'number' as const,
                    children: display.number.map((place) => toNode(place, 'number')),
                  },
                ]
              : []),
            ...display.after.map((place) => toNode(place, 'after')),
          ],
        },
        ...(options.announce ? [{ key: 'status', slot: 'status' as const }] : []),
      ]
      // Before the patch: a move of the elements after one that goes would restart their animations.
      const keys = new Set(nodes.flatMap(getKeys))
      for (const [key, entry] of drawn) {
        if (keys.has(key)) continue
        entry.unbind()
        entry.element.remove()
        drawn.delete(key)
      }
      patch(element, nodes)
    })

    return () => {
      stop()
      for (const { element: child, unbind } of drawn.values()) {
        unbind()
        child.remove()
      }
      drawn.clear()
    }
  },
}
