import { defineComponent, h } from 'vue'
import type { VNode, VNodeChild } from 'vue'
import { RANGE_PRESENTATION_TEXT, styleToString } from '@hamur/ui-core'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import type { AnyInstance, Primitive, SlotName } from '@hamur/ui-core/primitive/index'
import { injectInstance, useBarePart } from './primitive'
import type { PartComponent, RootCapability, UsePartProps } from './primitive'

/**
 * The hidden `x` that makes NVDA read the label:
 * https://github.com/mui/base-ui/issues/4184
 */
const presentation = () =>
  h(
    'span',
    // Vue drops unitless numbers such as `height: 1`; the string form keeps upstream's `1px`.
    { role: 'presentation', style: styleToString(visuallyHidden as Record<string, unknown>) },
    RANGE_PRESENTATION_TEXT,
  )

/** The root's children followed by the hidden `x`. */
export function renderRangeRootChildren(children: VNodeChild): VNodeChild[] {
  return [children, presentation()]
}

/** The capability of a range root (Progress, Meter): the hidden `x` after its children. */
export const rangeRoot: RootCapability = {
  // The docs read an option that is a callback as an event; this one is a prop.
  props: { getAriaValueText: Function },
  setup: () => ({ attrs: (attrs) => attrs, after: () => [], end: () => [presentation()] }),
}

/**
 * A range primitive's Value part: its default slot is called with `(formattedValue, value)` and
 * its result, or the formatted value, is the part's text (`text` gives it from the instance and
 * the slot).
 */
export function rangeValue<P extends Primitive>(
  primitive: P,
  tag: string,
  text: (instance: AnyInstance, slot: ((...args: any[]) => unknown) | undefined) => unknown,
): PartComponent<P, 'value' & SlotName<P>> {
  const name = primitive.name.charAt(0).toUpperCase() + primitive.name.slice(1)
  return defineComponent({
    name: `${name}Value`,
    inheritAttrs: false,
    props: ['className', 'style', 'render'],
    setup(props: UsePartProps, { attrs, slots }) {
      const instance = injectInstance(primitive)
      if (!instance) {
        throw new Error(
          `Base UI: ${name}RootContext is missing. ${name} parts must be placed within <${name}.Root>.`,
        )
      }
      const part = useBarePart(instance, 'value', tag)
      return () => part(props, attrs, () => text(instance, slots.default as never) as VNode[])
    },
  }) as never
}
