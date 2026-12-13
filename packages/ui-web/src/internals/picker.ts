/**
 * What the six pickers share on web (DatePicker, DateRangePicker, MonthPicker, MonthRangePicker,
 * YearPicker, YearRangePicker), over dom's picker layer (`@hamur/ui-dom/picker-primitive`): the Root
 * is the picker's instance, which renders no element, and adds the Popover root the Trigger,
 * Portal, Positioner, Popup and Close bind to (`<hamur-…-popover>`, an empty element). A single
 * picker's Control and a range's Inputs are segment field roots (`defineSegmentField`) that read
 * the picker's field props; the Calendar is a calendar root (`definePickerCalendar`) that reads its
 * calendar props, and the calendar parts written inside it bind to it.
 */
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import {
  PickerFieldLink,
  getPickerAnchor,
  getPickerCalendarProps,
  getPickerFieldProps,
  getPickerPopupProps,
  getPickerTriggerProps,
  pickerModel,
  pickerPopoverOf,
} from '@hamur/ui-dom/picker-primitive'
import type { PickerApi, PickerPopover, PickerPopoverStore } from '@hamur/ui-dom/picker-primitive'
import { segmentFieldTags } from '@hamur/ui-dom/segment-field'
import type { SegmentFieldApi } from '@hamur/ui-dom/segment-field'
import type { CalendarApi } from '@hamur/ui-dom/calendar-primitive'
import { definePickerCalendar } from './calendar'
import { changeEvents } from './events'
import { groupRoot } from './field'
import { authorLabels, authorNamed } from './labels'
import { listForm } from './list-form'
import { definePopup } from './popup'
import { ELEMENT_PREFIX } from './prefix'
import { attach, defineParts, instanceOf, listen, parentOf } from './primitive'
import type { Elements, PartHooks, Tags } from './primitive'
import { defineSegmentField } from './segment-field'

type Props = Record<string, any>
type Select<T> = (state: unknown, options: unknown) => T

const UNAVAILABLE: Record<string, string> = {
  date: 'isDateUnavailable',
  month: 'isMonthUnavailable',
  year: 'isYearUnavailable',
  time: 'isTimeUnavailable',
}

/** Calls `run` when `select` of the instance's view gives another value. */
export function followSelect<T>(instance: AnyInstance, select: Select<T>, run: () => void) {
  let last: T | undefined
  let first = true
  return instance.watch((tracker) => {
    const view = instance.view(tracker)
    const next = select(view.state, view.options)
    if (!first && Object.is(next, last)) return
    const was = first
    first = false
    last = next
    if (!was) run()
  })
}

/** Writes the attributes a part takes from the picker that its own primitive does not write. */
export function writeAttrs(element: Element, attrs: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(attrs))
    if (value === undefined) element.removeAttribute(name)
    else if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

const firstLabels = new WeakMap<Element, Record<string, string | undefined>>()
/** The author's `aria-label` and `aria-labelledby` as first read: the ones a part writes later are not. */
export function ownLabels(element: Element) {
  let own = firstLabels.get(element)
  if (!own) firstLabels.set(element, (own = authorLabels(element)))
  return own
}

const isNamed = (element: Element) => {
  const own = ownLabels(element)
  return own['aria-label'] != null || own['aria-labelledby'] != null
}

/**
 * The parts of the picker `name` (its Root element `hamur-<name>`) find it across the portal their
 * popup moved; `follow` runs `start(picker)` while the part is bound (its watch of the picker).
 */
export function pickerLink(name: string) {
  const tag = `${ELEMENT_PREFIX}-${name}`
  const pickerOf = (host: Element) => {
    for (let node = parentOf(host); node; node = parentOf(node))
      if (node.localName === tag) return instanceOf(node)
    return undefined
  }
  const follow = (
    host: Element,
    _refresh: () => void,
    start: (picker: AnyInstance) => (() => void) | void,
  ): (() => void) | undefined => {
    const picker = pickerOf(host)
    return (picker && start(picker)) || undefined
  }
  return { pickerOf, follow }
}

/** The modal option of the Popover, from the picker's `modal` attribute, else `fallback`. */
const modalOf = (picker: Element, fallback: boolean) => {
  const modal = picker.getAttribute('modal')
  if (modal === null) return fallback
  return modal === 'false' ? false : modal === 'trap-focus' ? modal : true
}

/**
 * The Popover around a picker: an empty `<name>-popover` the Root adds, whose instance holds the
 * open state, and its parts named `<name>-trigger`, `-portal`, `-positioner`, `-popup`, `-close`.
 * `api` is the picker's api (`openChange`, `setTrigger`, `popupKeyDown`) for a part's root.
 */
export function definePickerPopover(
  root: string,
  pickerName: string,
  hooks: {
    /** The Trigger's attributes and `disabled`, an `id` its key, for the author's own (`own`). */
    trigger(picker: AnyInstance, own: Props): Props
    popup(picker: AnyInstance, own: Props): Props
    close?(picker: AnyInstance, own: Props): string | undefined
    anchor?: Select<unknown> | undefined
    api(picker: AnyInstance): {
      openChange: PickerApi['openChange']
      openChangeComplete?: PickerApi['openChangeComplete'] | undefined
      setTrigger(element: HTMLElement | null): void
      popupKeyDown?(event: KeyboardEvent): void
      triggerFocus?(): void
      triggerBlur?(related: Element | null): void
      popupBlur?(popup: Element, related: Element | null): void
      triggerKeyDown?(event: KeyboardEvent, disabled?: boolean): void
    }
    model: Select<unknown>
    /** The Popover's parts besides these five the component has (TreeSelect's Arrow and Backdrop). */
    more?: readonly ('arrow' | 'backdrop')[] | undefined
    /** `modal` without the attribute (TreeSelect's and Cascader's is `true`). */
    modal?: boolean | undefined
  },
) {
  const name = `${root}-popover`
  const { pickerOf, follow } = pickerLink(pickerName)
  const popovers = new WeakMap<Element, Element>()
  const refreshes = new WeakMap<Element, () => void>()

  function pickerElement(host: Element) {
    for (let node = parentOf(host); node; node = parentOf(node))
      if (node.localName === root) return node
    return null
  }
  /** The Popover element of a picker, added when a part or the picker first asks for it. */
  function popoverOf(picker: Element) {
    let popover = popovers.get(picker)
    if (!popover?.isConnected) {
      popover = picker.ownerDocument.createElement(name)
      popover.setAttribute('hidden', '')
      picker.append(popover)
      popovers.set(picker, popover)
    }
    return popover
  }
  const popupRoot = (host: Element) => {
    const picker = pickerElement(host)
    return picker ? popoverOf(picker) : null
  }
  const storeOf = (picker: Element) => {
    const popover = popovers.get(picker)
    const instance = popover && instanceOf(popover)
    return instance ? ((instance.api as Props).store as PickerPopoverStore) : undefined
  }
  const facades = new WeakMap<Element, PickerPopover>()
  /** The `popover` option of the picker: its Popover's store once it is made. */
  function facadeOf(picker: Element): PickerPopover {
    let facade = facades.get(picker)
    if (!facade) {
      facade = {
        getPopup: () => {
          const store = storeOf(picker)
          return store ? pickerPopoverOf(store).getPopup() : null
        },
        setOpen(open, details) {
          const store = storeOf(picker)
          if (store) pickerPopoverOf(store).setOpen(open, details)
        },
        get inside() {
          const store = storeOf(picker)
          return store ? pickerPopoverOf(store).inside : undefined
        },
      }
      facades.set(picker, facade)
    }
    return facade
  }
  const isOpen = (picker: Element) => {
    const popover = popovers.get(picker)
    const instance = popover && instanceOf(popover)
    return Boolean((instance?.state as Props | undefined)?.open)
  }

  const notify = (picker: Element) => (open: boolean, details: unknown) => {
    ;(picker as Props).onOpenChange?.(open, details)
    picker.dispatchEvent(
      new CustomEvent('openchange', { detail: { value: open, details }, composed: true }),
    )
  }
  const handlers = new WeakMap<Element, Props>()
  const handlersOf = (picker: Element) => {
    let own = handlers.get(picker)
    if (!own) {
      own = {
        onOpenChange(open: boolean, details: Props) {
          const instance = instanceOf(picker)
          if (instance) hooks.api(instance).openChange(open, details as never, notify(picker))
          else notify(picker)(open, details)
        },
        onOpenChangeComplete(open: boolean) {
          const instance = instanceOf(picker)
          const done = (picker as Props).onOpenChangeComplete as
            | ((open: boolean) => void)
            | undefined
          const complete = instance && hooks.api(instance).openChangeComplete
          if (complete) complete(open, done)
          else done?.(open)
        },
      }
      handlers.set(picker, own)
    }
    return own
  }

  const partNames = ['trigger', 'portal', 'positioner', 'popup', 'close', ...(hooks.more ?? [])]
    .map((slot) => `${root}-${slot}`)
    .join()
  const parts = definePopup(
    popoverPrimitive,
    {
      trigger: popoverTags.trigger,
      portal: popoverTags.portal,
      positioner: popoverTags.positioner,
      popup: popoverTags.popup,
      close: popoverTags.close,
      ...Object.fromEntries((hooks.more ?? []).map((slot) => [slot, popoverTags[slot]])),
    },
    {
      names: { root: name, parts: root },
      parts: {
        root: {
          options(host) {
            const picker = host.parentElement!
            return {
              defaultOpen: (picker as Props).open === true || picker.hasAttribute('default-open'),
              modal: modalOf(picker, hooks.modal ?? false),
              actionsRef: (picker as Props).actionsRef,
              ...handlersOf(picker),
            }
          },
          bind(_, instance, { host }) {
            const picker = host.parentElement!
            // The parts upgrade before this root is defined: they found no instance to bind to.
            queueMicrotask(() => {
              for (const part of picker.querySelectorAll(partNames)) attach(part)
            })
            return instance.watch((tracker) => {
              void (instance.view(tracker).state as Props).open
              refreshes.get(picker)?.()
            })
          },
        },
        trigger: {
          rootOf: popupRoot,
          options(host) {
            const picker = pickerOf(host)
            if (!picker) return {}
            const { disabled, id } = hooks.trigger(picker, ownTrigger(host))
            return { disabled: Boolean(disabled), ...(id !== undefined && { key: id }) }
          },
          bind(element, _, part) {
            return follow(part.host, part.refresh, (picker) => {
              const api = hooks.api(picker)
              api.setTrigger(element)
              const write = () => {
                // The Popover's Trigger writes `data-disabled` from the `disabled` it is given.
                const {
                  disabled: _disabled,
                  id: _id,
                  'data-disabled': _flag,
                  ...attrs
                } = hooks.trigger(picker, ownTrigger(part.host))
                writeAttrs(element, attrs)
              }
              write()
              const stop = followSelect(picker, hooks.model, () => {
                write()
                part.refresh()
              })
              const stopKey = api.triggerKeyDown
                ? listen(element, 'keydown', (event) =>
                    api.triggerKeyDown!(event as KeyboardEvent, (part.host as Props).disabled),
                  )
                : undefined
              const focus = () => api.triggerFocus?.()
              const blur = (event: Event) =>
                api.triggerBlur?.((event as FocusEvent).relatedTarget as Element | null)
              element.addEventListener('focus', focus)
              element.addEventListener('blur', blur)
              return () => {
                element.removeEventListener('focus', focus)
                element.removeEventListener('blur', blur)
                stopKey?.()
                stop()
                api.setTrigger(null)
              }
            })
          },
        },
        portal: { rootOf: popupRoot },
        ...Object.fromEntries((hooks.more ?? []).map((slot) => [slot, { rootOf: popupRoot }])),
        positioner: {
          rootOf: popupRoot,
          options(host) {
            const picker = pickerOf(host)
            const anchor = picker && hooks.anchor?.(picker.state, picker.options)
            return {
              ...(anchor !== undefined && { anchor: (host as Props).anchor ?? anchor }),
              align: (host as Props).align ?? 'start',
            }
          },
          bind: (_, __, part) =>
            follow(part.host, part.refresh, (picker) =>
              hooks.anchor ? followSelect(picker, hooks.anchor, part.refresh) : undefined,
            ),
        },
        popup: {
          rootOf: popupRoot,
          options(host) {
            const picker = pickerOf(host)
            if (!picker) return {}
            const { 'aria-label': _, ...focus } = hooks.popup(picker, ownPopup(host))
            return focus
          },
          bind(element, _, part) {
            const own = ownLabels(element)
            const stopKey = listen(element, 'keydown', (event) => {
              const picker = pickerOf(part.host)
              if (picker) hooks.api(picker).popupKeyDown?.(event as KeyboardEvent)
            })
            const blur = (event: Event) => {
              const picker = pickerOf(part.host)
              const related = (event as FocusEvent).relatedTarget as Element | null
              if (picker) hooks.api(picker).popupBlur?.(element, related)
            }
            element.addEventListener('blur', blur)
            const stop = follow(part.host, part.refresh, (picker) => {
              const write = () => {
                if (own['aria-labelledby'] != null) return
                const label = hooks.popup(picker, ownPopup(part.host))['aria-label']
                writeAttrs(element, { 'aria-label': own['aria-label'] ?? label })
              }
              write()
              return followSelect(picker, hooks.model, write)
            })
            return () => {
              stop?.()
              stopKey()
              element.removeEventListener('blur', blur)
            }
          },
        },
        close: {
          rootOf: popupRoot,
          bind(element, _, part) {
            const own = ownLabels(element)
            return follow(part.host, part.refresh, (picker) => {
              if (!hooks.close) return
              const write = () =>
                writeAttrs(element, {
                  'aria-label': own['aria-label'] ?? hooks.close!(picker, own),
                })
              write()
              return followSelect(picker, hooks.model, write)
            })
          },
        },
      },
    },
  )
  const ownTrigger = (host: Element) => {
    const own = ownLabels(host.firstElementChild ?? host)
    return {
      'aria-label': own['aria-label'],
      'aria-labelledby': own['aria-labelledby'],
      disabled: (host as Props).disabled,
    }
  }
  const ownPopup = (host: Element) => {
    const own = ownLabels(host)
    return {
      'aria-label': own['aria-label'],
      'aria-labelledby': own['aria-labelledby'],
      initialFocus: (host as Props).initialFocus,
      finalFocus: (host as Props).finalFocus,
    }
  }

  /** The picker Root's options and binding that the Popover gives it. */
  const rootHooks: PartHooks = {
    options: (host) => ({ open: isOpen(host), popover: facadeOf(host) }),
    bind(_, __, { host, refresh }) {
      refreshes.set(host, refresh)
      popoverOf(host)
      return () => {
        refreshes.delete(host)
        queueMicrotask(() => {
          if (host.isConnected) return
          popovers.get(host)?.remove()
          popovers.delete(host)
        })
      }
    },
  }
  return { parts, rootHooks }
}

/** Joins part hooks: the options of each, and each binding. */
export function joinHooks(...all: (PartHooks | undefined)[]): PartHooks {
  const hooks = all.filter((hook): hook is PartHooks => hook !== undefined)
  return {
    ...Object.assign({}, ...hooks),
    options: (host) => Object.assign({}, ...hooks.map((hook) => hook.options?.(host))),
    bind(element, instance, part) {
      const stops = hooks.map((hook) => hook.bind?.(element, instance, part))
      return () => {
        for (let index = stops.length - 1; index >= 0; index--) {
          const stop = stops[index]
          if (stop) stop()
        }
      }
    },
  }
}

const api = (picker: AnyInstance) => picker.api as unknown as PickerApi
const typeOf = (host: Element) => (host.getAttribute('type') === 'end' ? 'end' : 'start')

export interface PickerParts {
  readonly field: Primitive
  /** The calendar the popup holds; a time picker has none. */
  readonly calendar?: Primitive | undefined
  /** The hooks of the picker's own parts beyond the shared ones (a time picker's List and Columns). */
  readonly parts?: Record<string, PartHooks> | undefined
}

/**
 * The elements of one of the six pickers: the Root and its own parts (a Preset; a range's
 * Control, Separator and Clear), the Popover's, the Control or Inputs and the Calendar.
 */
export function definePicker<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  { field, calendar, parts: own }: PickerParts,
) {
  const root = `${ELEMENT_PREFIX}-${primitive.name}`
  const range = 'control' in tags
  const { pickerOf, follow } = pickerLink(primitive.name)
  const popover = definePickerPopover(root, primitive.name, {
    trigger(picker, own) {
      const props = getPickerTriggerProps(picker, own.disabled)
      return own['aria-label'] == null && own['aria-labelledby'] == null
        ? props
        : { ...props, 'aria-label': own['aria-label'] }
    },
    popup: (picker, own) => getPickerPopupProps(picker, own),
    anchor: getPickerAnchor,
    api,
    model: pickerModel,
  })
  const group = groupRoot(PickerFieldLink, { legend: true, scoped: false, groupField: true })
  const defaults = new WeakMap<Element, unknown>()
  const parts = defineParts(primitive, tags, {
    ...(range && {
      form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
      formAssociated: true,
    }),
    parts: {
      root: joinHooks(group, popover.rootHooks, {
        options: (host) => changeEvents(host, ['visibleMonth', 'visibleYear', 'incomplete']),
        bind(_, __, { host }) {
          if (!defaults.has(host)) defaults.set(host, (host as Props).value)
          // The Control or Inputs reset themselves to empty, which they write to the picker: after
          // the reset, the picker goes back to its default.
          const reset = (event: Event) => {
            const form = event.target as HTMLFormElement
            if (!form.contains(host) && host.getAttribute('form') !== form.id) return
            queueMicrotask(() => {
              ;(host as Props).value = defaults.get(host)
            })
          }
          host.ownerDocument.addEventListener('reset', reset, true)
          return () => host.ownerDocument.removeEventListener('reset', reset, true)
        },
      }),
      clear: authorNamed,
      ...own,
    },
  }) as Elements<P, T> & Props
  ;(parts.Root.prototype as Props).onOpenChangeComplete = undefined

  /** A segment field root that reads the picker's field props: the Control, or a range's `type` Input. */
  const fieldRoot = (type?: 'start' | 'end'): PartHooks => {
    const props = (picker: AnyInstance, view?: readonly [unknown, unknown]) => {
      const {
        kind,
        'data-popup-open': _open,
        'data-type': _type,
        'aria-label': label,
        isDateUnavailable,
        ...rest
      } = getPickerFieldProps(picker, type, view)
      return { kind: kind as string, label: label as string | undefined, isDateUnavailable, rest }
    }
    return {
      options(host) {
        const picker = pickerOf(host)
        if (!picker) return {}
        const { kind, label, isDateUnavailable, rest } = props(picker)
        const own = ownLabels(host)['aria-label']
        return {
          ...rest,
          [UNAVAILABLE[kind]]: isDateUnavailable,
          ...(label !== undefined && own === undefined && { 'aria-label': label }),
        }
      },
      bind(element, instance, part) {
        const stopKey = type
          ? undefined
          : listen(element, 'keydown', (event) => {
              const picker = pickerOf(part.host)
              if (picker) api(picker).controlKeyDown(event as KeyboardEvent)
            })
        const stop = follow(part.host, part.refresh, (picker) => {
          const own = api(picker)
          if (!type) own.setControl(element)
          const release = type
            ? own.registerInput(type, (instance.api as SegmentFieldApi).controller)
            : undefined
          const write = () => {
            const model = pickerModel(picker.state, picker.options)
            writeAttrs(
              element,
              type ? { 'data-type': type } : { 'data-popup-open': model.open ? '' : undefined },
            )
          }
          write()
          const stopProps = followSelect(
            picker,
            (state, options) => getPickerFieldProps(picker, type, [state, options]),
            () => {
              write()
              part.refresh()
            },
          )
          return () => {
            stopProps()
            release?.()
            if (!type && (picker.state as Props).control === element) own.setControl(null)
          }
        })
        return () => {
          stop?.()
          stopKey?.()
        }
      },
    }
  }

  const control = range
    ? undefined
    : defineSegmentField(field, segmentFieldTags, {
        names: { root: `${root}-control`, parts: root },
        root: fieldRoot(),
      })
  const input = range
    ? defineSegmentField(field, segmentFieldTags, {
        names: { root: `${root}-input`, parts: `${root}-field` },
        root: {
          options: (host) => fieldRoot(typeOf(host)).options!(host),
          bind(element, instance, part) {
            const own = `${root}-field-input`
            const made = element.querySelector(`:scope > ${own}`)
              ? undefined
              : element.ownerDocument.createElement(own)
            if (made) element.append(made)
            const stop = fieldRoot(typeOf(part.host)).bind!(element, instance, part)
            return () => {
              if (stop) stop()
              made?.remove()
            }
          },
        },
        field: false,
      })
    : undefined

  const calendarHooks: PartHooks = {
    options(host) {
      const picker = pickerOf(host)
      if (!picker) return {}
      const {
        mode: _mode,
        unit: _unit,
        componentName: _name,
        'aria-label': _label,
        ...props
      } = getPickerCalendarProps(picker, isNamed(host))
      return props
    },
    bind(element, instance, part) {
      const named = isNamed(element)
      // The popup's dismissal listens on the document, as the parts' route does: an Escape that cancels a range's anchor stops at the calendar.
      const escape = (event: Event) => {
        if ((event as KeyboardEvent).key === 'Escape')
          (instance.api as CalendarApi).controller.onKeyDown(event as never)
      }
      element.addEventListener('keydown', escape)
      const stop = follow(part.host, part.refresh, (picker) => {
        const write = () =>
          !named &&
          writeAttrs(element, {
            'aria-label': getPickerCalendarProps(picker, false)['aria-label'] as string,
          })
        write()
        return followSelect(
          picker,
          (state, options) => getPickerCalendarProps(picker, named, [state, options]),
          () => {
            write()
            part.refresh()
          },
        )
      })
      return () => {
        if (stop) stop()
        element.removeEventListener('keydown', escape)
      }
    },
  }
  const Calendar = calendar && definePickerCalendar(calendar, `${root}-calendar`, calendarHooks)
  const extra = Object.fromEntries(
    Object.keys(own ?? {}).map((slot) => [
      slot[0]!.toUpperCase() + slot.slice(1),
      parts[slot[0]!.toUpperCase() + slot.slice(1)],
    ]),
  )

  return {
    Root: parts.Root,
    ...(control && {
      Control: control.Root,
      Input: control.Input,
      Segment: control.Segment,
      Clear: control.Clear,
    }),
    ...(input && {
      Control: parts.Control,
      Input: input.Root,
      Segment: input.Segment,
      Separator: parts.Separator,
      Clear: parts.Clear,
    }),
    Trigger: popover.parts.Trigger,
    Portal: popover.parts.Portal,
    Positioner: popover.parts.Positioner,
    Popup: popover.parts.Popup,
    ...(Calendar && { Calendar }),
    ...extra,
    Preset: parts.Preset,
    Close: popover.parts.Close,
  } as Record<string, { new (): HTMLElement; prototype: HTMLElement }>
}
