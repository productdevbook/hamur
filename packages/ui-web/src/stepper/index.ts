import type { FormContextValue } from '@hamur/ui-core/form'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import {
  getStepperItemInfo,
  getStepperTitleStateText,
  getStepperValueValues,
  stepperPrimitive,
  stepperTags,
} from '@hamur/ui-dom/stepper'
import type { StepperApi, StepperItemRef } from '@hamur/ui-dom/stepper'
import { DEFAULT_FORM } from '@hamur/ui-dom/field'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { FORM, contextOf } from '../internals/form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { tagRole, fallbackText } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-stepper`
const ITEM = `${ROOT}-item`

type ItemElement = HTMLElement & Partial<StepperItemRef>

/** A step's `value`: the property, else the attribute. */
const valueOf = (element: ItemElement) => element.value ?? element.getAttribute('value')

const items = new WeakMap<Element, StepperItemRef>()
/** The Item around a part, as the five's Item context gives it. */
function itemOf(host: Element): StepperItemRef | undefined {
  const element = host.parentElement?.closest<ItemElement>(ITEM)
  if (!element) return undefined
  let item = items.get(element)
  if (!item)
    items.set(
      element,
      (item = {
        get value() {
          return valueOf(element)
        },
        get disabled() {
          return element.disabled
        },
        get optional() {
          return element.optional
        },
      }),
    )
  return item
}

/** A part of a step: its Item, and its key. */
const owned: PartHooks = { options: (host) => ({ item: itemOf(host), key: keyOf(host) }) }

/** A part the others refer to by id (a Title, a Description, a Panel): a generated one without the author's. */
const identified = (hooks: PartHooks): PartHooks => ({
  ...hooks,
  options(host) {
    if (!host.id) host.id = keyOf(host)
    return hooks.options?.(host) ?? {}
  },
})

const parts = defineParts(stepperPrimitive, stepperTags, {
  parts: {
    // The status region after the Root, which the five render; `sync()` after every change.
    root: {
      // A Form's registry, else the one the Fields outside a Form share.
      options: (host) => ({
        formRef: ((contextOf(host, FORM)?.value as FormContextValue | undefined) ?? DEFAULT_FORM)
          .formRef,
      }),
      bind(_, instance, { host }) {
        const api = instance.api as unknown as StepperApi & RovingFocusRootApi
        api.setRtl(isRtl(host))
        const stops = [
          addStatus(host, `${ROOT}-status`, 'after'),
          afterCommit(host, instance, () => api.sync(), ['version', 'value']),
        ]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    status: { rootOf: (host) => host.previousElementSibling },
    list: tagRole('list'),
    item: {
      ...tagRole('listitem'),
      options: (host) => ({ value: valueOf(host), key: keyOf(host) }),
    },
    trigger: owned,
    link: owned,
    // The step's 1-based position, unless the author wrote the content.
    indicator: {
      ...owned,
      ...fallbackText(({ state, options }, host) => {
        const item = itemOf(host)
        const index = item ? getStepperItemInfo(state, options, item).index : -1
        return index >= 0 ? String(index + 1) : null
      }),
    },
    // The step's state as visually hidden text after the author's.
    title: identified({
      ...owned,
      bind(element, instance, { host }) {
        const text = host.ownerDocument.createElement(`${ROOT}-title-state`)
        const stop = instance.watch((tracker) => {
          const { state, options } = instance.view(tracker)
          const item = itemOf(host)
          const next = item && getStepperTitleStateText(state as never, options as never, item)
          if (!next) text.remove()
          else {
            if (text.textContent !== next) text.textContent = next
            if (text.parentNode !== element) element.append(text)
          }
        })
        return () => {
          stop()
          text.remove()
        }
      },
    }),
    description: identified(owned),
    separator: owned,
    panel: identified({ options: (host) => ({ value: valueOf(host), key: keyOf(host) }) }),
    value: fallbackText(({ state, options }) => getStepperValueValues(state, options).text),
  },
})

/** The steps of a process: `<hamur-stepper>` and its parts. */
export const Stepper: Pick<
  Elements<typeof stepperPrimitive, typeof stepperTags>,
  | 'Root'
  | 'List'
  | 'Item'
  | 'Trigger'
  | 'Indicator'
  | 'Title'
  | 'Description'
  | 'Separator'
  | 'Panel'
  | 'Previous'
  | 'Next'
  | 'Value'
> = {
  Root: parts.Root,
  List: parts.List,
  Item: parts.Item,
  Trigger: parts.Trigger,
  Indicator: parts.Indicator,
  Title: parts.Title,
  Description: parts.Description,
  Separator: parts.Separator,
  Panel: parts.Panel,
  Previous: parts.Previous,
  Next: parts.Next,
  Value: parts.Value,
}
