/**
 * `@base-ui/react/virtualizer` for the neutral layer. A test file passes React's shapes: the row
 * template as a function child `(item, index, props)`, `renderGroupHeader(group, groupIndex,
 * props)`, `trailing` as a node and `actionsRef` as a `{ current }` object. Vue's Virtualizer
 * takes the default slot `{ item, index, props }`, the `groupHeader` slot
 * `{ group, groupIndex, props }`, the `trailing` slot and a component ref that exposes the
 * actions, so the arguments are converted here.
 */
import { defineComponent, h } from 'vue'
import type { PropType } from 'vue'
import { Virtualizer as VueVirtualizer } from '../../../src/virtualizer'
import { converter } from '../adapter'

export * from '../../../src/virtualizer'

export const Virtualizer = defineComponent({
  name: 'Virtualizer',
  inheritAttrs: false,
  props: {
    renderGroupHeader: {
      type: Function as PropType<(group: any, groupIndex: number, props: any) => unknown>,
      default: undefined,
    },
    actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
    trailing: { type: null as unknown as PropType<unknown>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const setActions = (instance: unknown) => {
      if (props.actionsRef) {
        props.actionsRef.current = instance
      }
    }
    return () => {
      const renderGroupHeader = props.renderGroupHeader
      const trailing = props.trailing
      return h(
        VueVirtualizer as any,
        { ...attrs, ref: setActions },
        {
          default: (scope: { item: unknown; index: number; props: unknown }) =>
            slots.default?.(scope.item, scope.index, scope.props),
          ...(renderGroupHeader && {
            groupHeader: (scope: { group: unknown; groupIndex: number; props: unknown }) =>
              converter.node(renderGroupHeader(scope.group, scope.groupIndex, scope.props) as any),
          }),
          ...(trailing != null && { trailing: () => converter.node(trailing as any) }),
        },
      )
    }
  },
})
