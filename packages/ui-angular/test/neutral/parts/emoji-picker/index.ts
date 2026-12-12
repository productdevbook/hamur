import { effect, runInInjectionContext, untracked } from '@angular/core'
import type { Injector, Signal } from '@angular/core'
import { useEffect, useMemo, useState } from 'react'
import { emojiPickerPrimitive, getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import {
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRoot,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '../../../../src/emoji-picker'
import { injectModel } from '../../../../src/internals/instanceModel'
import { tokenOf } from '../../../../src/internals/primitive'
import { converter, currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'

const part = (
  directive: PartDef['directive'],
  tag: string,
  outputs: PartDef['outputs'] = {},
  inputsFirst = false,
) => ({ kind: 'part', directive, tag, outputs, inputsFirst }) satisfies PartDef

/** Reads the signal once the first render is over: reading it earlier creates the primitive's instance before the Root has its inputs. */
function useLateSignal<T>(signal: Signal<T>, injector: Injector): T | undefined {
  const [value, setValue] = useState<T>()
  useEffect(() => {
    const watcher = effect(
      () => {
        const next = signal()
        untracked(() => setValue(() => next))
      },
      { injector },
    )
    return () => watcher.destroy()
  }, [signal, injector])
  return value
}

const group = part(EmojiPickerGroup, 'div')
const groupLabel = part(EmojiPickerGroupLabel, 'div')
const row = part(EmojiPickerRow, 'div')
const item = part(EmojiPickerItem, 'div')
const list = part(EmojiPickerList, 'div')

/** The grid of the primitive's default rendering, built the way the list content template does. */
const List: HostDef = {
  kind: 'host',
  fn(props: Record<string, unknown>) {
    const injector = currentHostInjector()
    const view = useMemo(
      () =>
        runInInjectionContext(injector, () =>
          injectModel(injector.get(tokenOf(emojiPickerPrimitive)), (state, options) =>
            getEmojiPickerView(state, options),
          ),
        ),
      [injector],
    )
    const late = useLateSignal(view, injector)?.value
    const current = (globalThis as { ngServerMode?: boolean }).ngServerMode ? view().value : late
    const { children, ...rest } = props
    const content =
      children ??
      (current?.status === 'ready'
        ? current.window.groups.map((entry) =>
            converter.build(
              group,
              { group: entry },
              [
                converter.build(groupLabel, { group: entry }, [entry.label], null),
                ...entry.rows.map((entryRow) =>
                  converter.build(
                    row,
                    { row: entryRow },
                    entryRow.cells.map((cell) =>
                      converter.build(item, { cell }, [cell.emoji], cell.key),
                    ),
                    entryRow.index,
                  ),
                ),
              ],
              entry.id,
            ),
          )
        : [])
    return converter.build(list, rest, [content].flat(), null)
  },
}

export const EmojiPicker = {
  Root: part(EmojiPickerRoot, 'div', {
    onEmojiSelect: ['emojiSelect', (event) => [event.emoji, event.details]],
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onSearchChange: ['searchChange', (event) => [event.value, event.details]],
    onSkinToneChange: ['skinToneChange', (event) => [event.value, event.details]],
  }, true),
  Search: part(EmojiPickerSearch, 'input'),
  SearchClear: part(EmojiPickerSearchClear, 'button'),
  Categories: part(EmojiPickerCategories, 'div'),
  Category: part(EmojiPickerCategory, 'button'),
  Viewport: part(EmojiPickerViewport, 'div'),
  Loading: part(EmojiPickerLoading, 'div'),
  Error: part(EmojiPickerError, 'div'),
  Empty: part(EmojiPickerEmpty, 'div'),
  List,
  Group: group,
  GroupLabel: groupLabel,
  Row: row,
  Item: item,
  ActiveEmoji: part(EmojiPickerActiveEmoji, 'div'),
  SkinTone: part(EmojiPickerSkinTone, 'div'),
  SkinToneItem: part(EmojiPickerSkinToneItem, 'button'),
}
