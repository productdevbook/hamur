import { merge } from 'solid-js'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { usePart, useRootInstance, useSelect } from './primitive'
import type { UsePartProps } from './primitive'
import { useFormatLocale } from './range'

type Props = Record<string, any>
type Children = ((formattedValue: any, value: any) => unknown) | null | undefined

/** The options of a group that decide the text of its Value and its Items'. */
const textOf = (options: Props) => ({
  value: options.value,
  max: options.max,
  format: options.format,
  locale: options.locale,
})

/** The group's Value: its children, or the text `valueChildren` makes of the group's options. */
export function groupValue(
  props: Props,
  group: Primitive,
  component: string,
  valueChildren: (
    options: any,
    locale: Intl.LocalesArgument | undefined,
    children?: any,
  ) => unknown,
) {
  const instance = useRootInstance(group, component)
  const options = useSelect(instance, (_, o) => textOf(o))
  // Resolved here rather than in Root, since this part can hydrate later.
  const locale = useFormatLocale(() => options().locale)
  const slot = merge(props, {
    get children() {
      return valueChildren(options(), locale(), props.children as Children)
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'span')
}

/** The Item's Value: its children, or the text `itemValueChildren` makes of its entry. */
export function itemValue(
  props: Props,
  item: Primitive,
  component: string,
  itemValueChildren: (
    instance: AnyInstance,
    locale: Intl.LocalesArgument | undefined,
    children?: any,
  ) => unknown,
) {
  const instance = useRootInstance(item, component)
  const text = useSelect(instance, (state, o) => ({
    ...textOf(state.root?.options ?? {}),
    index: o.index,
  }))
  const locale = useFormatLocale(() => text().locale)
  const slot = merge(props, {
    get children() {
      text()
      return itemValueChildren(instance, locale(), props.children as Children)
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'span')
}

/** The Item's `root` option, the enclosing group's instance, for `createParts`'s `extra`. */
export const itemOf = (group: Primitive, component: string) => () => {
  const root = useRootInstance(group, component)
  return () => ({ root })
}
