import {
  REASONS,
  createChangeEventDetails,
  getPopconfirmCancelWarning,
  getPopconfirmNameWarning,
} from '@hamur/ui-core'
import type { PopconfirmConfirmDetails } from '@hamur/ui-core'
import { definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { Context } from '@hamur/ui-core/primitive/index'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import {
  PopoverHandle,
  buttonAttrs,
  buttonProps,
  popoverPrimitive,
  popoverState,
  popoverTags,
} from './popover'
import type { ButtonProps } from './popover'
import { createPopoverRuntime } from './popups/popoverRuntime'
import type { PopoverPart, PopoverRuntime } from './popups/popoverRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import type { PartTree } from '@hamur/ui-core/primitive/index'

type Props = Record<string, any>
type Slot = Record<string, any>
type Part = PopoverPart & { readonly api: unknown }
type Cleanup = (() => void) | void | undefined

const warnOnce = createLogOnce('warn')
const base = popoverPrimitive.definition
const popoverApi = /* @__PURE__ */ retainedRuntime((kernel) => createPopoverRuntime(kernel))
const on = (flag: boolean) => (flag ? '' : undefined)
const pendingAttr = (state: Props) => on(state.pending)
const attrs = buttonAttrs as unknown as Record<string, (...args: any[]) => string | undefined>
const disabledAttr = (_: unknown, __: unknown, props: ButtonProps) => on(props.disabled)

/** The dismissals a pending confirm refuses (row 15): the ones a user may make by accident. */
const REFUSED = new Set<string>([REASONS.outsidePress, REASONS.focusOut, REASONS.triggerPress])

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  value != null &&
  (typeof value === 'object' || typeof value === 'function') &&
  typeof (value as { then?: unknown }).then === 'function'

interface Extras {
  context: Context<any, any>
  controller: AbortController | null
  cancels: Set<Element>
  titles: number
  warnedCancel: boolean
  warnedName: boolean
}

const popconfirmOptions = {
  ...base.options,
  // `internal`: no prop of Popconfirm. Its popup asks for an answer, so it always takes focus.
  announce: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
  modal: /* @__PURE__ */ opt.value<boolean | 'trap-focus'>({
    default: 'trap-focus',
  }),
  onConfirm: /* @__PURE__ */ opt.value<
    ((details: PopconfirmConfirmDetails<any>) => unknown) | undefined
  >(),
}

const omit = (record: Props, names: string[]) =>
  Object.fromEntries(Object.entries(record).filter(([name]) => !names.includes(name)))

/** The options with `onOpenChange` refusing the dismissals of row 15 while a confirm is pending. */
function optionsView(
  viewed: WeakMap<object, object>,
  options: Props,
  extras: () => Extras | undefined,
) {
  let view = viewed.get(options)
  if (!view) {
    const onOpenChange = (open: boolean, details: any) => {
      if (!open && extras()?.controller && REFUSED.has(details.reason)) {
        details.cancel()
        return
      }
      options.onOpenChange?.(open, details)
    }
    view = new Proxy(options, {
      get: (target, key) => (key === 'onOpenChange' ? onOpenChange : Reflect.get(target, key)),
    })
    viewed.set(options, view)
  }
  return view
}

const made = new WeakMap<PopoverRuntime, PopconfirmRuntime>()

function createPopconfirmRuntime(runtime: PopoverRuntime, extras: Extras) {
  const { store } = runtime
  const isOpen = () => store.select('open') as boolean
  const setPending = (pending: boolean) => {
    if (!extras.context.instance.destroyed) extras.context.set('pending', pending)
  }
  const abort = () => {
    const controller = extras.controller
    if (!controller) return
    extras.controller = null
    controller.abort()
    setPending(false)
  }
  store.subscribe(() => {
    if (!isOpen()) abort()
  })

  const cancelElement = (popup: HTMLElement) =>
    Array.from(extras.cancels).find((element) => element.isConnected && popup.contains(element))

  /** `initialFocus` as Popover's, with Cancel, else the Popup, where Popover takes its default. */
  function initialFocusOf(value: unknown, popup: HTMLElement) {
    const fallback = () => cancelElement(popup) ?? popup
    if (value === undefined || value === true) return fallback
    if (typeof value !== 'function') return value
    return (type: string) => {
      const resolved = value(type)
      return resolved === true || resolved === null ? fallback() : resolved
    }
  }

  function warnings(popup: HTMLElement) {
    if (process.env.NODE_ENV === 'production') return undefined
    let wasOpen = false
    const check = () => {
      if (!isOpen() || !popup.isConnected) return
      if (!extras.warnedCancel && cancelElement(popup) === undefined) {
        extras.warnedCancel = true
        warnOnce(getPopconfirmCancelWarning())
      }
      const named =
        extras.titles > 0 ||
        popup.hasAttribute('aria-label') ||
        popup.hasAttribute('aria-labelledby')
      if (!extras.warnedName && !named) {
        extras.warnedName = true
        warnOnce(getPopconfirmNameWarning())
      }
    }
    const changed = () => {
      const open = isOpen()
      if (open && !wasOpen) queueMicrotask(check)
      wasOpen = open
    }
    changed()
    return store.subscribe(changed)
  }

  function confirm(event: Event, part: Part) {
    if (part.props.disabled) {
      event.preventDefault()
      return
    }
    if (extras.controller || !isOpen()) return
    const controller = new AbortController()
    let canceled = false
    const { activeTriggerElement, payload } = store.state as Props
    const details: PopconfirmConfirmDetails = {
      reason: REASONS.confirmPress,
      event,
      trigger: activeTriggerElement ?? undefined,
      payload,
      signal: controller.signal,
      cancel() {
        canceled = true
      },
      get isCanceled() {
        return canceled
      },
    }
    const close = () => {
      if (!canceled)
        runtime.setOpen(false, createChangeEventDetails(REASONS.confirmPress, event) as never)
    }
    const result = (extras.context.options as Props).onConfirm?.(details)
    if (!isThenable(result)) {
      close()
      return
    }
    extras.controller = controller
    setPending(true)
    const settle = () => {
      if (extras.controller !== controller) return false
      extras.controller = null
      setPending(false)
      return true
    }
    // The chained promise stays rejected, so the rejection reaches the page unhandled (row 14).
    void Promise.resolve(result).then(
      () => {
        if (settle()) close()
      },
      (error: unknown) => {
        settle()
        throw error
      },
    )
  }

  return Object.assign(Object.create(runtime) as PopoverRuntime, {
    confirm,
    abort,
    cancelPress(event: Event) {
      runtime.setOpen(false, createChangeEventDetails(REASONS.cancelPress, event) as never)
    },
    bindPopconfirmPopup(element: HTMLElement, part: PopoverPart): Cleanup {
      const stop = warnings(element)
      const cleanup = runtime.bindPopup(element, {
        get props() {
          const props = part.props
          // A renderer's props may be non-enumerable getters (Solid): a spread would drop them.
          return Object.create(props, {
            initialFocus: { value: initialFocusOf(props.initialFocus, element) },
          })
        },
        watchProps: part.watchProps && ((fn) => part.watchProps!(fn)),
      })
      return () => {
        stop?.()
        cleanup?.()
      }
    },
    bindCancel(element: Element): Cleanup {
      extras.cancels.add(element)
      const release = runtime.bindClose()
      return () => {
        extras.cancels.delete(element)
        release()
      }
    },
    bindTitle(): Cleanup {
      extras.titles += 1
      return () => {
        extras.titles -= 1
      }
    },
  })
}

type PopconfirmRuntime = ReturnType<typeof createPopconfirmRuntime>
const runtimeOf = (api: unknown) => api as PopconfirmRuntime

/**
 * Popconfirm as a primitive on Popover's (decision 87, `docs/design/log/popconfirm.md`): Popover's
 * options, state, slots and runtime, plus a pending state, a Cancel and a Confirm. Upstream has no
 * Popconfirm.
 */
export const popconfirmPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'popconfirm',
  options: popconfirmOptions,
  uses: base.uses,
  state: (options) => ({ ...popoverState(options as never), pending: false }),
  asleep: base.asleep as never,
  api: (context) => {
    const holder: { extras?: Extras } = {}
    const viewed = new WeakMap<object, object>()
    const view = new Proxy(context, {
      get: (target, key) =>
        key === 'options'
          ? optionsView(viewed, target.options as Props, () => holder.extras)
          : Reflect.get(target, key),
    })
    const runtime = popoverApi(view as never)
    let popconfirm = made.get(runtime)
    if (!popconfirm) {
      holder.extras = {
        context,
        controller: null,
        cancels: new Set(),
        titles: 0,
        warnedCancel: false,
        warnedName: false,
      }
      popconfirm = createPopconfirmRuntime(runtime, holder.extras)
      made.set(runtime, popconfirm)
    }
    const kept = popconfirm
    context.own(() => kept.abort())
    return kept
  },
  slots: (slot) => {
    const slots = (base.slots as unknown as (builder: unknown) => Record<string, Slot>)(slot)
    const { backdrop: _backdrop, viewport: _viewport, close: _close, ...rest } = slots
    const { trigger, popup, title } = rest
    // The Popover's modal popup writes `aria-modal`; an alert dialog hides the outside instead (decision 87).
    const { 'aria-modal': _modal, ...popupAttrs } = popup.attrs
    return {
      ...rest,
      trigger: slot({
        ...trigger,
        attrs: { ...trigger.attrs, 'aria-haspopup': 'dialog' },
        props: omit(trigger.props, ['openOnHover', 'delay', 'closeDelay']),
      }),
      popup: slot({
        ...popup,
        attrs: { ...popupAttrs, role: 'alertdialog', 'data-pending': pendingAttr },
        bind: (el, part) => runtimeOf(part.api).bindPopconfirmPopup(el as HTMLElement, part),
        state: (state, options, props) => ({
          ...popup.state(state, options, props),
          pending: state.pending,
        }),
      }),
      title: slot({ ...title, bind: (_, part) => runtimeOf(part.api).bindTitle() }),
      cancel: slot({
        props: buttonProps,
        attrs: { ...attrs, 'data-disabled': disabledAttr, 'data-pending': pendingAttr },
        press(part, event) {
          if (part.props.disabled) {
            event.preventDefault()
            return
          }
          runtimeOf(part.api).cancelPress(event)
        },
        bind: (el, part) => runtimeOf(part.api).bindCancel(el),
        state: (state, _, props) => ({ disabled: props.disabled, pending: state.pending }),
      }),
      confirm: slot({
        props: buttonProps,
        attrs: {
          ...attrs,
          'aria-disabled': (state, options, props) =>
            state.pending ? 'true' : attrs['aria-disabled'](state, options, props),
          'data-disabled': disabledAttr,
          'data-pending': pendingAttr,
        },
        press: (part, event) => runtimeOf(part.api).confirm(event, part as Part),
        state: (state, _, props) => ({ disabled: props.disabled, pending: state.pending }),
      }),
    }
  },
})

/** The element each part renders as: Popover's, without its Backdrop, Viewport and Close. */
export const popconfirmTags = {
  trigger: popoverTags.trigger,
  portal: popoverTags.portal,
  positioner: popoverTags.positioner,
  popup: popoverTags.popup,
  arrow: popoverTags.arrow,
  title: popoverTags.title,
  description: popoverTags.description,
  cancel: 'button',
  confirm: 'button',
} as const

/**
 * Controls a Popconfirm imperatively and associates detached `Popconfirm.Trigger` components with
 * a `Popconfirm.Root`: Popover's handle, with Popconfirm's name in its development messages.
 */
export class PopconfirmHandle<Payload = unknown> extends PopoverHandle<Payload> {
  constructor() {
    super('Popconfirm')
  }
}

/** Creates a new handle to connect a Popconfirm.Root with detached Popconfirm.Trigger components. */
export function createPopconfirmHandle<Payload>(): PopconfirmHandle<Payload> {
  return new PopconfirmHandle<Payload>()
}

export const popconfirmTree: PartTree = {
  component: 'Popconfirm',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Delete'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Arrow' },
                  { part: 'Title', children: ['Delete this row?'] },
                  { part: 'Description', children: ['It cannot be restored.'] },
                  { part: 'Cancel', children: ['Cancel'] },
                  { part: 'Confirm', children: ['Delete'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
