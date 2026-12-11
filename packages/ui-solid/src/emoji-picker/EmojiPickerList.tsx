import { For, Show, createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import { getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'
import { EmojiPickerGroup } from './EmojiPickerGroup'

const selectView = (state: unknown, options: unknown) =>
  getEmojiPickerView(state as never, options as never)

/**
 * The grid of emoji: a `grid` that holds the roving tab stop. Renders the groups of the window
 * when it has no children, and calls a function child with them.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerList(props: EmojiPickerListProps): JSX.Element {
  const instance = useEmojiPickerInstance()
  const view = useSelect(instance, selectView)
  return usePart(
    instance,
    'list',
    merge(omit(props, 'children'), {
      get children() {
        return createComponent(Show, {
          get when() {
            return view().status === 'ready'
          },
          children: () => {
            const children = props.children
            if (typeof children === 'function') {
              return (children as (list: EmojiPickerListData) => JSX.Element)({
                get groups() {
                  return view().window.groups
                },
                get count() {
                  return view().count
                },
              })
            }
            return (
              children ??
              createComponent(For, {
                get each() {
                  return view().window.groups
                },
                keyed: (group: EmojiPickerGroupModel) => group.id,
                children: (group: () => EmojiPickerGroupModel) =>
                  createComponent(EmojiPickerGroup, {
                    get group() {
                      return group()
                    },
                  }),
              })
            )
          },
        })
      },
    }) as UsePartProps,
    'div',
  )
}

export interface EmojiPickerListState {}

export interface EmojiPickerListData {
  /**
   * The groups to render, with the rows of the window.
   */
  groups: EmojiPickerGroupModel[]
  /**
   * The number of emoji shown.
   */
  count: number
}

export interface EmojiPickerListProps
  extends
    Omit<PartProps<EmojiPickerListState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The groups to render. A function is called with the groups of the window and the count.
   */
  children?: JSX.Element | ((list: EmojiPickerListData) => JSX.Element)
}

export namespace EmojiPickerList {
  export type State = EmojiPickerListState
  export type Props = EmojiPickerListProps
  export type Data = EmojiPickerListData
}
