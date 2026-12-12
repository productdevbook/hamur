import type { TimePickerOptionView } from '@hamur/ui-dom/time-picker-primitive'
import {
  getTimePickerColumnLabel,
  getTimePickerColumnView,
  getTimePickerColumns,
  getTimePickerListView,
} from '@hamur/ui-dom/time-picker-primitive'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { authored, modelPart, reconcile } from '../internals/generated'
import { ELEMENT_PREFIX } from '../internals/prefix'
import type { PartHooks } from '../internals/primitive'

type Props = Record<string, any>

const listProps = (host: Element) => ({
  step: (host as Props).step,
  hideUnavailable: (host as Props).hideUnavailable,
})

/** Renders the options of `view` into `host` while the author wrote none, again as the picker changes. */
function renderOptions(
  tag: string,
  host: HTMLElement,
  instance: AnyInstance,
  view: (state: never, options: never) => { options: readonly TimePickerOptionView[] },
) {
  if (authored(host)) return undefined
  const render = () => {
    const { options } = view(instance.state as never, instance.options as never)
    reconcile(host, tag, 'option', options, (option) => option.key)
  }
  render()
  return instance.watch((tracker) => {
    const current = instance.view(tracker)
    void view(current.state as never, current.options as never)
    queueMicrotask(render)
  })
}

/**
 * The time picker's own parts on web: the List and each Column render an option element per
 * choice, and the Columns a Column per segment of the field, unless the author wrote them.
 */
export const timePickerParts = (name: string): Record<string, PartHooks> => ({
  list: {
    bind: (_, instance, { host }) =>
      renderOptions(`${ELEMENT_PREFIX}-${name}-option`, host, instance, (state, options) =>
        getTimePickerListView(state, options, listProps(host)),
      ),
  },
  columns: {
    bind(_, instance, { host }) {
      if (authored(host)) return undefined
      const render = () =>
        reconcile(
          host,
          `${ELEMENT_PREFIX}-${name}-column`,
          'type',
          getTimePickerColumns(instance.state as never, instance.options as never),
          (type) => type,
        )
      render()
      return instance.watch((tracker) => {
        const current = instance.view(tracker)
        void getTimePickerColumns(current.state as never, current.options as never)
        queueMicrotask(render)
      })
    },
  },
  column: {
    bind: (_, instance, { host }) =>
      renderOptions(`${ELEMENT_PREFIX}-${name}-option`, host, instance, (state, options) =>
        getTimePickerColumnView(state, options, (host as Props).type, listProps(host)),
      ),
  },
  columnLabel: {
    bind(_, instance, { host }) {
      if (host.childNodes.length) return undefined
      const render = () => {
        host.textContent = getTimePickerColumnLabel(
          instance.state as never,
          instance.options as never,
          (host as Props).type,
        )
      }
      render()
      return instance.watch((tracker) => {
        const current = instance.view(tracker)
        void getTimePickerColumnLabel(
          current.state as never,
          current.options as never,
          (host as Props).type,
        )
        queueMicrotask(render)
      })
    },
  },
  option: modelPart(
    'option',
    (host, option: TimePickerOptionView) => {
      if (host.textContent !== option.label) host.textContent = option.label
    },
    (host) => ((host as Props).option as TimePickerOptionView | undefined)?.key,
  ),
})
