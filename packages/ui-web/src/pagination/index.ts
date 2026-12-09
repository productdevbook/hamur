import { getPaginationValueText } from '@hamur/ui-core'
import {
  PAGINATION_ELLIPSIS_TEXT,
  getPaginationPageSizes,
  getPaginationPrimitiveModel,
  paginationPrimitive,
  paginationTags,
} from '@hamur/ui-dom/pagination'
import type { PaginationApi } from '@hamur/ui-dom/pagination'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { defaultText, fallbackText, tagRole } from '../internals/text'

const modelOf = (instance: AnyInstance, tracker?: Parameters<AnyInstance['view']>[0]) => {
  const { state, options } = instance.view(tracker)
  return getPaginationPrimitiveModel(state as never, options as never)
}

/** A control's roving key: its element. */
const control: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

const parts = defineParts(paginationPrimitive, paginationTags, {
  parts: {
    root: {
      ...tagRole('navigation'),
      bind(_, instance, { host }) {
        ;(instance.api as PaginationApi).setRtl(isRtl(host))
      },
    },
    item: control,
    first: control,
    previous: control,
    next: control,
    last: control,
    ellipsis: defaultText(PAGINATION_ELLIPSIS_TEXT),
    // "Page 3 of 10", unless the author wrote the text.
    value: fallbackText(({ state, options }) =>
      getPaginationValueText(getPaginationPrimitiveModel(state, options)),
    ),
    // One `<option>` per size unless the author wrote them, and the current size selected.
    pageSize: {
      rebind: true,
      // The select's value is the property the bind sets; an attribute would be a stray one.
      attrs: ({ value: _value, ...attrs }) => attrs,
      bind(element, instance, { host }) {
        const select = element as HTMLSelectElement
        const own = select.options.length > 0
        const added: HTMLOptionElement[] = []
        const stop = instance.watch((tracker) => {
          const { pageSize } = modelOf(instance, tracker)
          if (!own) {
            const sizes = getPaginationPageSizes(
              instance,
              (host as { options?: readonly number[] }).options,
            )
            if (sizes.join() !== added.map((option) => option.value).join()) {
              for (const option of added.splice(0)) option.remove()
              for (const size of sizes) {
                const option = select.ownerDocument.createElement('option')
                option.value = option.textContent = String(size)
                added.push(option)
              }
              select.append(...added)
            }
          }
          select.value = String(pageSize)
        })
        return () => {
          stop()
          for (const option of added) option.remove()
        }
      },
    },
  },
})

/** The controls of a paged list: `<hamur-pagination>` and its parts. */
export const Pagination = {
  Root: parts.Root,
  Item: parts.Item,
  Ellipsis: parts.Ellipsis,
  First: parts.First,
  Previous: parts.Previous,
  Next: parts.Next,
  Last: parts.Last,
  Value: parts.Value,
  Status: parts.Status,
  PageSize: parts.PageSize,
}
