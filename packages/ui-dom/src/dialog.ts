import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import {
  defineBehavior,
  definePrimitive,
  defineOptions,
  opt,
  ref,
} from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { createDialogRuntime } from './popups/dialogRuntime'
import { topLayerGroup } from './popups/popup-features'
import type { DialogMode, DialogRenderer, DialogRuntime } from './popups/dialogRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import { alertDialogRuntimePreset } from './popups/popupRuntimePresets'
import type { PopupPreset } from './popups/popup-presets'
import {
  buttonAttrs,
  buttonProps,
  on,
  openAttrs,
  popupOpenState,
  transitionAttrs,
  popupPrimitiveAsleep,
} from './popups/popupSlots'
import { PrimitiveHandle } from './popups/primitiveHandle'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export type { DialogMode, DialogRenderer, DialogRuntime } from './popups/dialogRuntime'
export { connectNestedDialogs, DialogStore } from './popups/dialogRuntime'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const sharedOptions = {
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<DialogHandle<any> | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the floating tree, the enclosing dialog). */
  renderer: /* @__PURE__ */ opt.value<DialogRenderer | undefined>({ internal: true }),
}

const dialogOptions = /* @__PURE__ */ defineOptions({
  ...sharedOptions,
  modal: /* @__PURE__ */ opt.value<boolean | 'trap-focus'>({ default: true }),
  disablePointerDismissal: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
})

const alertDialogOptions = /* @__PURE__ */ defineOptions(sharedOptions)

type Options = ResolvedOptions<typeof alertDialogOptions>

/** The kernel state of a dialog: the popup layer's keys and the nesting. */
export const dialogState = (options: Options) => ({
  ...popupOpenState(Boolean(options.open ?? options.defaultOpen), options),
  nested: options.renderer?.parent != null,
  nestedDialogs: 0,
  nestedDrawers: 0,
})

type View = StateView<ReturnType<typeof dialogState>>

const owns = (state: View, key: unknown) => state.activeTrigger.is(key) && state.open
const runtimeOf = (api: unknown) => api as DialogRuntime
const nestedAttrs = {
  'data-nested': (state: View) => on(state.nested),
  'data-nested-dialog-open': (state: View) => on(state.nestedDialogs > 0),
}
const nestedState = (state: View) => ({
  open: state.open,
  nested: state.nested,
  transitionStatus: state.transitionStatus,
  nestedDialogOpen: state.nestedDialogs > 0,
})

/**
 * The slots of the dialog family (Dialog, AlertDialog; Drawer adds its own): the role is the
 * mode's. The portal and the detached triggers are the `popup` capability, outside the floating
 * tree and nesting with the enclosing dialog of the family (`nest: 'dialog'`).
 */
export const dialogSlots = (role: 'dialog' | 'alertdialog') => (slot: any) => ({
  trigger: slot({
    props: {
      key: /* @__PURE__ */ opt.id(),
      ...buttonProps,
      payload: /* @__PURE__ */ opt.value(),
      handle: /* @__PURE__ */ opt.value(),
    },
    attrs: {
      id: (_: View, __: Options, props: { key: string }) => props.key,
      'data-base-ui-click-trigger': '',
      'aria-haspopup': 'dialog',
      'aria-expanded': (state: View, _: Options, props: { key: string }) =>
        String(owns(state, props.key)),
      'aria-controls': /* @__PURE__ */ ref(
        'popup',
        undefined,
        (state: View, _: Options, props: { key: string }) =>
          owns(state, props.key) || (state.soleTrigger && state.open),
      ),
      'data-popup-open': (state: View, _: Options, props: { key: string }) =>
        on(owns(state, props.key)),
      'data-disabled': (_: View, __: Options, props: { disabled: boolean }) => on(props.disabled),
      ...buttonAttrs,
    },
    on: {
      pointerdown: (event: Event, part: any) =>
        runtimeOf(part.api).triggerEvent('pointerdown', event, part.el, part.props),
      mousedown: (event: Event, part: any) =>
        runtimeOf(part.api).triggerEvent('mousedown', event, part.el, part.props),
      keydown: (event: Event, part: any) =>
        runtimeOf(part.api).triggerEvent('keydown', event, part.el, part.props),
    },
    press: (part: any, event: Event) =>
      runtimeOf(part.api).triggerEvent('click', event, part.el, part.props),
    bind: (el: Element, part: any) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
    state: (state: View, _: Options, props: { key: string; disabled: boolean }) => ({
      disabled: props.disabled,
      open: owns(state, props.key),
    }),
  }),
  portal: slot({
    props: {
      keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
      container: /* @__PURE__ */ opt.value(),
    },
    attrs: { 'data-base-ui-portal': '' },
    present: (state: View, _: Options, props: { keepMounted: boolean }) =>
      state.mounted || props.keepMounted,
    bind: (el: Element, part: any) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
  }),
  popup: slot({
    props: {
      initialFocus: /* @__PURE__ */ opt.value(),
      finalFocus: /* @__PURE__ */ opt.value(),
    },
    attrs: {
      role,
      tabindex: '-1',
      'data-base-ui-focusable': '',
      'aria-labelledby': /* @__PURE__ */ ref('title'),
      'aria-describedby': /* @__PURE__ */ ref('description'),
      hidden: (state: View) => on(!state.mounted),
      style: (state: View) => `--nested-dialogs: ${state.nestedDialogs};`,
      ...openAttrs,
      ...transitionAttrs,
      ...nestedAttrs,
    },
    on: {
      keydown: (event: Event, part: any) => runtimeOf(part.api).popupEvent('keydown', event),
      pointerdown: (event: Event, part: any) =>
        runtimeOf(part.api).popupEvent('pointerdown', event),
      mousedown: (event: Event, part: any) => runtimeOf(part.api).popupEvent('mousedown', event),
    },
    bind: (el: Element, part: any) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
    state: nestedState,
  }),
  backdrop: slot({
    props: {
      forceRender: /* @__PURE__ */ opt.boolean({ default: false }),
    },
    attrs: {
      role: 'presentation',
      hidden: (state: View) => on(!state.mounted),
      style: 'user-select: none;-webkit-user-select: none;',
      ...openAttrs,
      ...transitionAttrs,
    },
    present: (state: View, _: Options, props: { forceRender: boolean }) =>
      props.forceRender || !state.nested,
    bind: (el: Element, part: any) => runtimeOf(part.api).bindBackdrop(el as HTMLElement, part),
    state: (state: View) => ({ open: state.open, transitionStatus: state.transitionStatus }),
  }),
  viewport: slot({
    attrs: {
      role: 'presentation',
      hidden: (state: View) => on(!state.mounted),
      style: (state: View) => (state.open ? undefined : 'pointer-events: none;'),
      ...openAttrs,
      ...transitionAttrs,
      ...nestedAttrs,
    },
    bind: (el: Element, part: any) => runtimeOf(part.api).bindViewport(el as HTMLElement, part),
    state: nestedState,
  }),
  title: slot({}),
  description: slot({}),
  close: slot({
    props: buttonProps,
    attrs: {
      ...buttonAttrs,
      'data-disabled': (_: View, __: Options, props: { disabled: boolean }) => on(props.disabled),
    },
    press(part: any, event: Event) {
      if (part.props.disabled) {
        event.preventDefault()
        return
      }
      runtimeOf(part.api).closePress(event)
    },
    state: (_: View, __: Options, props: { disabled: boolean }) => ({ disabled: props.disabled }),
  }),
})

const popupCapability = defineBehavior({
  name: 'popup',
  capability: {
    name: 'popup',
    slots: ['portal'],
    portal: 'portal',
    handle: 'handle',
    tree: false,
    nest: 'dialog',
  },
})

const runtime = (mode: DialogMode, preset?: PopupPreset) =>
  /* @__PURE__ */ retainedRuntime((kernel) =>
    createDialogRuntime(kernel, mode, { topLayer: topLayerGroup, preset }),
  )

/**
 * Dialog as a primitive on the popup layer (01 · The primitive, Popup layer; BN-480). The
 * runtime (`popups/dialogRuntime.ts`) keeps the store and runs the layer's open path with
 * `dialogPreset`, the dismissal, the focus layer, the scroll lock and the nesting.
 */
export const dialogPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'dialog',
  options: dialogOptions,
  uses: [popupCapability],
  state: dialogState,
  asleep: popupPrimitiveAsleep,
  api: runtime('dialog'),
  slots: dialogSlots('dialog'),
})

/** AlertDialog: Dialog's parts with `alertdialog`, always modal, not dismissed by a press outside. */
export const alertDialogPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'alert-dialog',
  options: alertDialogOptions,
  uses: [popupCapability],
  state: dialogState,
  asleep: popupPrimitiveAsleep,
  api: runtime('alert-dialog', alertDialogRuntimePreset),
  slots: dialogSlots('alertdialog'),
})

/** The element each part renders as; the portal's node is the renderer's. */
export const dialogTags = {
  trigger: 'button',
  portal: 'div',
  popup: 'div',
  backdrop: 'div',
  viewport: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
} as const

/**
 * Controls a Dialog imperatively and associates detached `Dialog.Trigger` components with a
 * `Dialog.Root`. Create one with `Dialog.createHandle()` and pass it to the `handle` prop of the
 * root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class DialogHandle<Payload> extends PrimitiveHandle {
  declare readonly '~payload'?: Payload

  constructor(componentName = 'Dialog') {
    super(componentName)
  }

  /**
   * Opens the dialog, optionally associating it with a trigger.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   *
   * @param triggerId ID of the trigger to associate with the dialog. The trigger must be a matching
   * `Dialog.Trigger` with this handle passed as a prop. Pass `null` to open without associating any trigger.
   */
  open(triggerId: string | null) {
    this.openByTrigger(triggerId)
  }

  /**
   * Opens the dialog with the given payload, without associating it with any trigger.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   *
   * @param payload Payload to set when opening the dialog. It is exposed to the root's render-prop children.
   */
  openWithPayload(payload: Payload) {
    const runtime = this.instance?.api as DialogRuntime | undefined
    if (!this.attachedStore || !runtime) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          'Base UI: DialogHandle.openWithPayload() was called while no root using this handle is mounted. ' +
            'The call and its payload were ignored; mount a root with this handle before opening it imperatively.',
        )
      }
      return
    }
    runtime.store.set('payload', payload)
    runtime.store.setOpen(true, createChangeEventDetails(REASONS.imperativeAction))
  }

  /**
   * Closes the dialog.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  close() {
    this.closePopup()
  }

  /**
   * Whether the dialog is currently open. Returns `false` while no root is attached to the handle.
   */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/**
 * Creates a new handle to connect a Dialog.Root with detached Dialog.Trigger components.
 */
export function createDialogHandle<Payload>(): DialogHandle<Payload> {
  return new DialogHandle<Payload>()
}

/**
 * Controls an Alert Dialog imperatively and associates detached `AlertDialog.Trigger` components with
 * an `AlertDialog.Root`. Create one with `AlertDialog.createHandle()` and pass it to the `handle`
 * prop of the root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class AlertDialogHandle<Payload> extends DialogHandle<Payload> {
  // Nominal brand: makes this handle type distinct from `DialogHandle` and sibling handles so they
  // can't be passed interchangeably. Type-only; has no runtime presence.
  declare private readonly __alertDialogBrand: never
}

/**
 * Creates a new handle to connect an AlertDialog.Root with detached AlertDialog.Trigger components.
 */
export function createAlertDialogHandle<Payload>(): AlertDialogHandle<Payload> {
  return new AlertDialogHandle<Payload>()
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const dialogSamples = {
  modal: [false, true, 'trap-focus'],
}

export const alertDialogTree: PartTree = {
  component: 'AlertDialog',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Open'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          { part: 'Backdrop', keep: true },
          {
            part: 'Popup',
            keep: true,
            children: [
              { part: 'Title', children: ['Title'] },
              { part: 'Description', children: ['Description'] },
              { part: 'Close', children: ['Close'] },
            ],
          },
        ],
      },
    ],
  },
}

export const dialogTree: PartTree = {
  component: 'Dialog',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Open'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          { part: 'Backdrop', keep: true },
          {
            part: 'Viewport',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Title', children: ['Title'] },
                  { part: 'Description', children: ['Description'] },
                  { part: 'Close', children: ['Close'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
