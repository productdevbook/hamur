import type * as Kernel from '../../../ui-core/src/primitive'
import { REASONS } from '@hamur/ui-core'
import { createPopup, popupHost, popupState } from '../../src/popups/popup'
import type { PopupConfig } from '../../src/popups/popup'
import type { PopupBindOptions } from '../../src/popups/popup-features'
import type { PopupPreset } from '../../src/popups/popup-presets'
import { mount } from '../primitive/mount'

type Overrides = Omit<PopupConfig, 'preset' | 'host'>

/**
 * The test primitive on the popup layer (no component; Popover in BN-442): a trigger that toggles,
 * and a popup present while mounted, built from the kernel it is given.
 */
export function definePopupPrimitive(
  kernel: typeof Kernel,
  preset: PopupPreset,
  {
    overrides = {},
    create = createPopup,
  }: { overrides?: Overrides; create?: typeof createPopup } = {},
) {
  const { definePrimitive, defineOptions, opt } = kernel
  return definePrimitive({
    name: 'test-popup',
    options: defineOptions({
      open: opt.boolean({ controlled: true, default: false, reasons: Object.values(REASONS) }),
    }),
    asleep: preset.asleep,
    state: (options) => popupState(options),
    api: (context) => {
      const popup = create({ preset, host: popupHost(context), ...overrides })
      context.own(popup.destroy)
      return {
        popup,
        toggle: (event: Event, trigger: Element) =>
          popup.setOpen(!context.state.open, { reason: REASONS.triggerPress, event, trigger }),
      }
    },
    slots: (slot) => ({
      trigger: slot({
        press: ({ api, el }, event) => api.toggle(event, el),
        bind: (el, { api }) => api.popup.trigger(el as HTMLElement),
      }),
      popup: slot({
        present: (state) => state.mounted,
        attrs: {
          role: 'dialog',
          'data-open': (state) => (state.open ? '' : undefined),
          'data-ending-style': (state) => (state.transitionStatus === 'ending' ? '' : undefined),
        },
        bind: (el, { api, props }) =>
          api.popup.bind(el as HTMLElement, (props.bindOptions ?? {}) as PopupBindOptions),
      }),
    }),
  })
}

/** Mounts a trigger button and the popup, with a focusable button inside the popup. */
export function mountPopup(
  instance: Kernel.AnyInstance,
  { bindOptions = {} as PopupBindOptions, content = '<button data-inside>Inside</button>' } = {},
) {
  const trigger = mount(instance, 'trigger', { tag: 'button' })
  trigger.element.textContent = 'Trigger'
  const popup = mount(instance, 'popup', { tag: 'div', props: { bindOptions } })
  popup.element.innerHTML = content
  return { trigger, popup }
}

/**
 * Animations a test finishes by hand: while `running()`, each wait sees one animation until
 * `settle()`.
 */
export function controlAnimations(element: HTMLElement, running: () => boolean = () => true) {
  const make = () => {
    let resolve = () => {}
    const promise = new Promise<void>((done) => {
      resolve = done
    })
    return { promise, resolve }
  }
  let animation = make()
  element.getAnimations = () =>
    running() ? [{ finished: animation.promise } as unknown as Animation] : []
  return {
    /** Finishes the running animation after the frame in which the wait reads it. */
    async settle() {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const finished = animation
      animation = make()
      finished.resolve()
    },
  }
}
