import {
  REASONS,
  getColorChannelFormatOptions,
  getColorChannelState,
  getColorPickerInputText,
  setColorPickerChannel,
} from '@hamur/ui-core'
import type { ColorChannel, ColorFormat, ColorPickerChangeReason } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createColorPickerPartDetails, isColorPickerPartNamed } from '@hamur/ui-dom'
import {
  ColorPickerFieldLink,
  colorPickerAreaPrimitive,
  colorPickerAreaTags,
  colorPickerChannelSliderPrimitive,
  colorPickerChannelSliderTags,
  colorPickerInputPrimitive,
  colorPickerInputTags,
  colorPickerPrimitive,
  colorPickerTags,
  colorPickerWheelPrimitive,
  colorPickerWheelTags,
  getColorPickerLabelledBy,
  getColorPickerModelOf,
  getColorPickerPopupInitialFocus,
  getColorPickerPopupLabel,
  getColorPickerTriggerProps,
} from '@hamur/ui-dom/color-picker'
import type {
  ColorPickerApi,
  ColorPickerOptions,
  ColorPickerView,
} from '@hamur/ui-dom/color-picker'
import { numberFieldPrimitive } from '@hamur/ui-dom/number-field'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { ColorSwatch } from '../color-swatch/index'
import { PICKER_SCOPE } from '../internals/color-picker-scope'
import { groupRoot, isRtl } from '../internals/field'
import { provide } from '../internals/form'
import { authorLabels } from '../internals/labels'
import { listForm } from '../internals/list-form'
import { valueAttribute } from '../internals/own-parts'
import { bindPickerOpen, definePopup } from '../internals/popup'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { attach, defineParts, instanceOf, parentOf, place, reattach } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText, textControl } from '../internals/text'

type Props = Record<string, any>

const PICKER = `${ELEMENT_PREFIX}-color-picker`
const POPOVER = `${PICKER}-popover`
const CHANNEL_INPUT = `${PICKER}-channel-input`
const startValue = valueAttribute('defaultValue')
const POPUP_PARTS = ['trigger', 'portal', 'positioner', 'popup', 'close']
  .map((slot) => `${PICKER}-${slot}`)
  .join()

/** The picker element around `host`, across the portal its popup moved. */
function pickerElement(host: Element) {
  for (let node = parentOf(host); node; node = parentOf(node))
    if (node.localName === PICKER) return node
  return null
}
const pickerOf = (host: Element) => {
  const element = pickerElement(host)
  return element ? instanceOf(element) : undefined
}
const view = (picker: AnyInstance) =>
  [picker.state as ColorPickerView, picker.options as ColorPickerOptions] as const
const modelOf = (picker: AnyInstance) => getColorPickerModelOf(...view(picker))
const apiOf = (picker: AnyInstance) => picker.api as unknown as ColorPickerApi
/** Whether the author named `element`; a server template's copy of the part's own name, `part`, is not the author's. */
const named = (element: Element, part?: { label?: string; labelledBy?: string }) => {
  const own = authorLabels(element)
  return isColorPickerPartNamed({
    label: own['aria-label'] === part?.label ? undefined : own['aria-label'],
    labelledBy: own['aria-labelledby'] === part?.labelledBy ? undefined : own['aria-labelledby'],
    text: element.textContent,
  })
}

/** Each picker's popover element, its popup and its moved portals. */
const popovers = new WeakMap<Element, Element>()
const pickers = new WeakMap<AnyInstance, AnyInstance>()
const popups = new WeakMap<Element, Element>()
const portals = new WeakMap<Element, Set<Element>>()
const refreshes = new WeakMap<Element, () => void>()

/** The popover of `picker`'s Trigger and popup: an empty element the picker adds as it needs one. */
function popoverOf(picker: Element) {
  let popover = popovers.get(picker)
  if (!popover?.isConnected) {
    popover = picker.ownerDocument.createElement(POPOVER)
    popover.setAttribute('hidden', '')
    picker.append(popover)
    popovers.set(picker, popover)
  }
  return popover
}

const popoverOpen = (picker: Element) => {
  const popover = popovers.get(picker)
  const instance = popover ? instanceOf(popover) : undefined
  return Boolean((instance?.state as Props | undefined)?.open)
}

const group = groupRoot(ColorPickerFieldLink, { scoped: false, groupField: true })

const parts = defineParts(colorPickerPrimitive, colorPickerTags, {
  formAssociated: true,
  form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
  parts: {
    root: {
      groupField: true,
      options(host) {
        const own = authorLabels(host)
        return {
          direction: isRtl(host) ? 'rtl' : 'ltr',
          ...startValue(host),
          formatLocale: (host as Props).locale,
          ariaLabel: own['aria-label'],
          ariaLabelledBy: own['aria-labelledby'],
          open: popoverOpen(host),
          getPopup: () => popups.get(host) ?? null,
        }
      },
      bind(element, instance, part) {
        const unlink = group.bind?.(element, instance, part)
        refreshes.set(part.host, part.refresh)
        const listeners = new Set<() => void>()
        const stopWatch = instance.watch((tracker) => {
          const current = instance.view(tracker)
          getColorPickerModelOf(current.state as ColorPickerView, current.options as never)
          getColorPickerLabelledBy(current.state as ColorPickerView, current.options as never)
          for (const listener of listeners) listener()
        })
        const unprovide = provide(part.host, PICKER_SCOPE, {
          value: {
            get model() {
              return modelOf(instance)
            },
            actions: apiOf(instance).actions,
          },
          subscribe(listener) {
            listeners.add(listener)
            return () => listeners.delete(listener)
          },
        })
        return () => {
          unprovide()
          stopWatch()
          unlink?.()
          refreshes.delete(part.host)
          // A picker removed for good takes its moved portals back; a moved one keeps them.
          queueMicrotask(() => {
            if (part.host.isConnected) return
            for (const portal of portals.get(part.host) ?? []) place(portal, null)
            portals.delete(part.host)
          })
        }
      },
    },
    value: fallbackText(({ state, options }, host) => {
      const model = getColorPickerModelOf(state as ColorPickerView, options as never)
      return getColorPickerInputText(model, (host as Props).format as ColorFormat | undefined)
    }),
    eyeDropper: { options: (host) => ({ named: named(host.firstElementChild ?? host) }) },
  },
})

/** The open change of the picker's popup: none while disabled, the Inputs' text committed first. */
function openChange(picker: Element) {
  return (open: boolean, details: Props) => {
    const instance = instanceOf(picker)
    if (instance) {
      if (open && modelOf(instance).disabled) {
        details.cancel()
        return
      }
      if (!open) apiOf(instance).flushInputs(details.event)
    }
    ;(picker as Props).onOpenChange?.(open, details)
    picker.dispatchEvent(
      new CustomEvent('openchange', { detail: { value: open, details }, composed: true }),
    )
  }
}
const openChanges = new WeakMap<Element, (open: boolean, details: Props) => void>()

const modalOf = (picker: Element) => {
  const modal = picker.getAttribute('modal')
  return modal === null || modal === 'false' ? false : modal === 'trap-focus' ? modal : true
}

const popupRoot = (host: Element) => {
  const picker = pickerElement(host)
  return picker ? popoverOf(picker) : null
}

const popup = definePopup(
  popoverPrimitive,
  {
    trigger: popoverTags.trigger,
    portal: popoverTags.portal,
    positioner: popoverTags.positioner,
    popup: popoverTags.popup,
    close: popoverTags.close,
  },
  {
    names: { root: POPOVER, parts: PICKER },
    parts: {
      root: {
        options(host) {
          const picker = host.parentElement!
          if (!openChanges.has(picker)) openChanges.set(picker, openChange(picker))
          return {
            defaultOpen: (picker as Props).open === true || picker.hasAttribute('default-open'),
            modal: modalOf(picker),
            onOpenChange: openChanges.get(picker),
            onOpenChangeComplete: (open: boolean) => (picker as Props).onOpenChangeComplete?.(open),
            actionsRef: (picker as Props).actionsRef,
          }
        },
        bind(_, instance, { host }) {
          const picker = host.parentElement!
          const pickerInstance = instanceOf(picker)
          if (pickerInstance) pickers.set(instance, pickerInstance)
          // The parts upgrade before this root is defined: they found no instance to bind to.
          queueMicrotask(() => {
            for (const part of picker.querySelectorAll(POPUP_PARTS)) attach(part)
          })
          return bindPickerOpen(picker, instance, () => refreshes.get(picker)?.())
        },
      },
      trigger: {
        rootOf: popupRoot,
        options(host) {
          const picker = pickerOf(host)
          return {
            disabled: Boolean((host as Props).disabled) || (picker && modelOf(picker).disabled),
          }
        },
        bind(element, instance) {
          const picker = pickers.get(instance)
          if (!picker) return
          const own = getColorPickerTriggerProps(picker, { named: false, id: element.id })
          const isNamed = named(element, {
            label: own['aria-label'],
            labelledBy: own['aria-labelledby'],
          })
          apiOf(picker).setElement('trigger', element)
          const stop = followPicker(picker, () => {
            const props = getColorPickerTriggerProps(picker, { named: isNamed, id: element.id })
            write(element, {
              'aria-label': props['aria-label'],
              'aria-labelledby': props['aria-labelledby'],
              'data-empty': props['data-empty'],
            })
          })
          return () => {
            stop()
            apiOf(picker).setElement('trigger', null)
          }
        },
      },
      portal: {
        rootOf: popupRoot,
        bind(_, __, { host }) {
          const picker = pickerElement(host)
          if (!picker) return
          if (!portals.has(picker)) portals.set(picker, new Set())
          portals.get(picker)!.add(host)
          return () => portals.get(picker)?.delete(host)
        },
      },
      positioner: { rootOf: popupRoot },
      popup: {
        rootOf: popupRoot,
        options(host) {
          const picker = pickerOf(host)
          const own = (host as Props).initialFocus
          return {
            initialFocus:
              own !== undefined || !picker
                ? own
                : () => getColorPickerPopupInitialFocus(picker, host) ?? true,
          }
        },
        bind(element, instance, { host }) {
          const picker = pickers.get(instance)
          const pickerHost = pickerElement(host)
          if (!picker || !pickerHost) return
          const own = authorLabels(element)
          const part = getColorPickerPopupLabel(picker)
          const isNamed =
            (own['aria-label'] != null && own['aria-label'] !== part.label) ||
            (own['aria-labelledby'] != null && own['aria-labelledby'] !== part.labelledBy)
          popups.set(pickerHost, element)
          const api = apiOf(picker)
          const focusIn = () => api.focusIn()
          const focusOut = (event: Event) => api.focusOut((event as FocusEvent).relatedTarget)
          element.addEventListener('focusin', focusIn)
          element.addEventListener('focusout', focusOut)
          const stop = followPicker(picker, () => {
            if (isNamed) return
            const { label, labelledBy } = getColorPickerPopupLabel(picker)
            write(element, {
              'aria-label': labelledBy ? undefined : label,
              'aria-labelledby': labelledBy,
            })
          })
          return () => {
            stop()
            element.removeEventListener('focusin', focusIn)
            element.removeEventListener('focusout', focusOut)
            if (popups.get(pickerHost) === element) popups.delete(pickerHost)
          }
        },
      },
      close: { rootOf: popupRoot },
    },
  },
)

/** Writes the attributes the picker gives a Popover part, which the part itself does not write. */
function write(element: Element, attrs: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(attrs))
    if (value === undefined) element.removeAttribute(name)
    else if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

/** Calls `listener` when the picker's model or label changes. */
function followPicker(picker: AnyInstance, listener: () => void) {
  return picker.watch((tracker) => {
    const current = picker.view(tracker)
    getColorPickerModelOf(current.state as ColorPickerView, current.options as never)
    getColorPickerLabelledBy(current.state as ColorPickerView, current.options as never)
    listener()
  })
}

/** A part with a scope of its own (the Area, a ChannelSlider, the Wheel, Input): the picker's instance. */
const scope = (extra?: (host: HTMLElement) => Props): PartHooks => ({
  options: (host) => ({ root: pickerOf(host), ...extra?.(host) }),
})

let inputs = 0
/** A thumb's range input, labelled by the picker's label and itself, with the thumb's value text. */
const rangeInput: PartHooks = {
  options(host) {
    const input = host.firstElementChild ?? host
    input.id ||= `${PICKER}-input-${++inputs}`
    return {
      inputId: input.id,
      getAriaValueText: valueTexts.get(host.parentElement as Element),
    }
  },
}

const valueTexts = new WeakMap<Element, unknown>()

/** A thumb holds its range inputs as its last children: the author's, else ones it adds. */
const thumb = (component: string, slots: string[]): PartHooks => ({
  bind(element) {
    const doc = element.ownerDocument
    const added = slots
      .map((slot) => `${PICKER}-${component}-${slot}`)
      .filter((tag) => !element.querySelector(`:scope > ${tag}`))
      .map((tag) => {
        const wrapper = doc.createElement(tag)
        wrapper.append(doc.createElement('input'))
        return wrapper
      })
    element.append(...added)
    return () => {
      for (const wrapper of added) wrapper.remove()
    }
  },
})

/** `getAriaValueText` on a thumb, which its inputs read. */
function valueTextProperty(Thumb: { prototype: object }) {
  Object.defineProperty(Thumb.prototype, 'getAriaValueText', {
    configurable: true,
    get(this: Element) {
      return valueTexts.get(this)
    },
    set(this: Element, value: unknown) {
      valueTexts.set(this, value)
      for (const child of this.children) reattach(child)
    },
  })
}

const area = defineParts(colorPickerAreaPrimitive, colorPickerAreaTags, {
  parts: {
    root: scope(),
    thumb: thumb('area', ['input-x', 'input-y']),
    inputX: rangeInput,
    inputY: rangeInput,
  },
})
// A `channel` attribute is the slider's channel until the property is set.
const slider = defineParts(colorPickerChannelSliderPrimitive, colorPickerChannelSliderTags, {
  parts: {
    root: scope((host) => ({
      channel: (host as Props).channel ?? host.getAttribute('channel') ?? undefined,
    })),
    thumb: thumb('channel-slider', ['input']),
    input: rangeInput,
  },
})
const wheel = defineParts(colorPickerWheelPrimitive, colorPickerWheelTags, {
  parts: { root: scope(), thumb: thumb('wheel', ['input']), input: rangeInput },
})
valueTextProperty(area.Thumb)
valueTextProperty(slider.Thumb)

const input = defineParts(colorPickerInputPrimitive, colorPickerInputTags, {
  parts: {
    root: {
      ...scope((host) => ({
        named: (() => {
          const own = authorLabels(host.firstElementChild ?? host)
          return own['aria-label'] != null || own['aria-labelledby'] != null
        })(),
      })),
      bind(element, instance, part) {
        const stop = textControl.bind!(element, instance, part)
        // The popup's dismissal listens on the document, as the parts' route does: an Escape that restores edited text stops at the input.
        const escape = (event: Event) => {
          if ((event as KeyboardEvent).key === 'Escape')
            (instance.api as Props).handle('onKeyDown', event)
        }
        element.addEventListener('keydown', escape)
        return () => {
          element.removeEventListener('keydown', escape)
          stop?.()
        }
      },
    },
  },
})

const REASON_MAP: Record<string, ColorPickerChangeReason> = {
  [REASONS.keyboard]: REASONS.keyboard,
  [REASONS.inputBlur]: REASONS.inputBlur,
  [REASONS.inputPaste]: REASONS.inputPaste,
}

const CHANNEL_KEYS = ['channel', 'step', 'largeStep', 'smallStep', 'format']
const channelProps = new WeakMap<Element, Props>()
function channelOf(host: Element) {
  // A property set before the element upgraded shadows the accessor: it goes through it now.
  for (const key of CHANNEL_KEYS)
    if (Object.prototype.hasOwnProperty.call(host, key)) {
      const value = (host as unknown as Props)[key]
      delete (host as unknown as Props)[key]
      channelProps.set(host, { ...channelProps.get(host), [key]: value })
    }
  return channelProps.get(host) ?? {}
}

/** NumberField's options for one channel of the picker's color. */
function channelOptions(host: HTMLElement) {
  const picker = pickerOf(host)
  if (!picker) return {}
  const own = channelOf(host)
  const channel = own.channel as ColorChannel
  const model = modelOf(picker)
  const state = getColorChannelState(model, channel, {
    step: own.step,
    largeStep: own.largeStep,
  })
  const actions = apiOf(picker).actions
  return {
    value: state.value,
    min: state.range.min,
    max: state.range.max,
    step: state.range.step,
    largeStep: state.range.largeStep,
    smallStep: own.smallStep ?? state.range.step / 10,
    format: own.format ?? getColorChannelFormatOptions(channel),
    locale: model.locale,
    disabled: model.disabled,
    readOnly: model.readOnly,
    // Typed text and a cleared input wait for the commit (blur), as Input's text does.
    onValueChange(next: number | null, details: Props) {
      const reason = REASON_MAP[details.reason]
      if (next == null || reason === undefined) return
      const color = setColorPickerChannel(modelOf(picker), channel, next)
      const partDetails = createColorPickerPartDetails(reason, color, details.event, channel)
      if (!actions.setColor(color, partDetails)) details.cancel()
    },
    onValueCommitted(next: number | null, details: Props) {
      if (next != null) actions.commit(REASON_MAP[details.reason] ?? REASONS.none, details.event)
    },
  }
}

const channelInput = defineParts(
  numberFieldPrimitive,
  { control: 'input' },
  {
    names: { root: CHANNEL_INPUT, parts: CHANNEL_INPUT },
    rootSlot: 'control',
    parts: {
      control: {
        options: channelOptions,
        bind(element, instance, part) {
          const stopText = textControl.bind!(element, instance, part)
          const picker = pickerOf(part.host)
          const own = authorLabels(element)
          const label = own['aria-label'] == null && own['aria-labelledby'] == null
          const stop = picker
            ? followPicker(picker, () => {
                part.refresh()
                const channel = channelOf(part.host).channel as ColorChannel
                if (label) element.setAttribute('aria-label', modelOf(picker).labels[channel])
              })
            : undefined
          return () => {
            stop?.()
            stopText?.()
          }
        },
      },
    },
  },
)
for (const key of CHANNEL_KEYS)
  Object.defineProperty(channelInput.Root.prototype, key, {
    configurable: true,
    get(this: Element) {
      return channelOf(this)[key]
    },
    set(this: Element, value: unknown) {
      channelProps.set(this, { ...channelOf(this), [key]: value })
    },
  })

/**
 * A color picker: `<hamur-color-picker>` holds the color and is form-associated (it submits the
 * color under `name` with no hidden input). Its Area, ChannelSliders, Wheel, Input, ChannelInputs,
 * Value, EyeDropper and Swatch render inline, or in a popup behind a `<hamur-color-picker-trigger>`.
 */
type PickerParts = Elements<typeof colorPickerPrimitive, typeof colorPickerTags>
type PopoverParts = Elements<typeof popoverPrimitive, typeof popoverTags>
type AreaParts = Elements<typeof colorPickerAreaPrimitive, typeof colorPickerAreaTags>
type SliderParts = Elements<
  typeof colorPickerChannelSliderPrimitive,
  typeof colorPickerChannelSliderTags
>
type WheelParts = Elements<typeof colorPickerWheelPrimitive, typeof colorPickerWheelTags>

type PickerRoot = InstanceType<PickerParts['Root']> & {
  actionsRef?: { current: { close(): void; unmount(): void } | null }
  onOpenChangeComplete?: (open: boolean) => void
}

export const ColorPicker: {
  Root: { new (): PickerRoot; prototype: PickerRoot }
  Trigger: PopoverParts['Trigger']
  Portal: PopoverParts['Portal']
  Positioner: PopoverParts['Positioner']
  Popup: PopoverParts['Popup']
  Close: PopoverParts['Close']
  Area: AreaParts['Root']
  AreaThumb: AreaParts['Thumb']
  ChannelSlider: SliderParts['Root']
  ChannelSliderThumb: SliderParts['Thumb']
  Wheel: WheelParts['Root']
  WheelThumb: WheelParts['Thumb']
  Input: Elements<typeof colorPickerInputPrimitive, typeof colorPickerInputTags>['Root']
  ChannelInput: Elements<typeof numberFieldPrimitive, { control: 'input' }>['Root']
  Swatch: (typeof ColorSwatch)['Root']
  Value: PickerParts['Value']
  EyeDropper: PickerParts['EyeDropper']
} = {
  Root: parts.Root,
  Trigger: popup.Trigger,
  Portal: popup.Portal,
  Positioner: popup.Positioner,
  Popup: popup.Popup,
  Close: popup.Close,
  Area: area.Root,
  AreaThumb: area.Thumb,
  ChannelSlider: slider.Root,
  ChannelSliderThumb: slider.Thumb,
  Wheel: wheel.Root,
  WheelThumb: wheel.Thumb,
  Input: input.Root,
  ChannelInput: channelInput.Root,
  Swatch: ColorSwatch.Root,
  Value: parts.Value,
  EyeDropper: parts.EyeDropper,
}
