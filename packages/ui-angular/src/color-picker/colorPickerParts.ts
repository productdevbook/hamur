import {
  DestroyRef,
  Directive,
  ElementRef,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import type { Provider } from '@angular/core'
import type { ColorPickerModel } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { isColorPickerPartNamed } from '@hamur/ui-dom'
import {
  ColorPickerFieldLink,
  colorPickerAreaPrimitive,
  colorPickerChannelSliderPrimitive,
  colorPickerPrimitive,
  colorPickerWheelPrimitive,
  getColorPickerModelOf,
  getColorPickerValueText,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi, ColorPickerOptions } from '@hamur/ui-dom/color-picker'
import { writeAttributes, writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import { useContent } from '../internals/content'
import { COLOR_PICKER } from '../internals/colorPickerContext'
import type { ColorPickerRootContext } from '../internals/colorPickerContext'
import { injectDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useObservedAttribute } from '../internals/labelableHooks'
import { PickerPopoverRoot } from '../internals/pickerPopover'
import type { PopoverChangeEventDetails } from '../internals/pickerPopover'
import { bindSlot, evaluation, instanceOf, injectRoot, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotInput, insertSlotInputAfter } from '../internals/slotInput'
import { injectFormatLocale, markAdded } from '../internals/ssr'

type Owner = Record<string, any>

export const toOptionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)
export const toOrientation = (value: unknown) =>
  (value ?? 'horizontal') as 'horizontal' | 'vertical'

export const insertColorPickerHiddenInput = insertSlotInputAfter

/**
 * The text of the host as a signal: the template's content, followed when it changes. A part with
 * text of its own keeps its name (upstream reads the rendered text after each render).
 */
export function useTextContent(host: HTMLElement) {
  const version = signal(0)
  const win = host.ownerDocument.defaultView
  if (win && typeof win.MutationObserver === 'function') {
    const observer = new win.MutationObserver(() => version.update((count) => count + 1))
    observer.observe(host, { childList: true, characterData: true, subtree: true })
    inject(DestroyRef).onDestroy(() => observer.disconnect())
  }
  return () => {
    void version()
    return host.textContent ?? ''
  }
}

/**
 * The Root is a Popover root for its Trigger and popup: an open is canceled while the picker is
 * disabled, and the Inputs commit their pending text before the popup closes.
 */
@Directive()
export abstract class ColorPickerPopoverRoot extends PickerPopoverRoot {
  private readonly picker = injectRoot(colorPickerPrimitive)

  protected override handleOpenChange(open: boolean, details: PopoverChangeEventDetails) {
    const instance = instanceOf(this.picker)
    if (
      open &&
      getColorPickerModelOf(instance.state as never, instance.options as ColorPickerOptions)
        .disabled
    ) {
      details.cancel()
      return
    }
    if (!open) (instance.api as unknown as ColorPickerApi).flushInputs(details.event)
    super.handleOpenChange(open, details)
  }
}

/** What the parts that compose other components (ChannelInput, Swatch) read of the picker. */
export const provideColorPickerContext: Provider = {
  provide: COLOR_PICKER,
  useFactory: (): ColorPickerRootContext => {
    const root = injectRoot(colorPickerPrimitive)
    const field = injectFieldContext()
    const model = injectModel(root, getColorPickerModelOf)
    return {
      model: computed(() => model().value as ColorPickerModel),
      disabled: computed(() => Boolean(field.disabled() || root.options?.()['disabled'])),
      get actions() {
        return (instanceOf(root).api as unknown as ColorPickerApi).actions
      },
    }
  },
}

/**
 * The Root is its Field's control through `ColorPickerFieldLink`; the hidden input the Field
 * validates follows it. The Root's `aria-label` and `aria-labelledby` name the popup and the
 * range inputs.
 */
export function injectColorPickerRoot(owner: Owner): PartHooks {
  const root = injectRoot(colorPickerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const formatLocale = injectFormatLocale(() => owner.locale())
  const label = useObservedAttribute(host, 'aria-label')
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  const open = owner.isOpen
  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const model = injectModel(root, getColorPickerModelOf)
  const input = computed(() => ({
    id: owner.id() ?? root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new ColorPickerFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void model()
    link().sync(next)
  })

  const hidden = injectSlotInput(root, 'hiddenInput', () => ({
    type: hiddenInputType(
      own.provided,
      own.name ?? owner.name(),
      undefined,
      owner.required(),
      owner.inputRef(),
    ),
  }))
  effect(() => {
    const ref = owner.inputRef()
    untracked(() => toRef(ref)?.set(hidden))
  })
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })

  return {
    root,
    ownField: true,
    options: () => ({
      open: open(),
      getPopup: () => owner.store.context.popupRef.current as Element | null,
      direction: direction(),
      formatLocale: formatLocale(),
      getColorName: owner.getColorName(),
      ariaLabel: label() ?? undefined,
      ariaLabelledBy: labelledBy() ?? undefined,
    }),
  }
}

/** The color as text, or what the `children` function returns; content the template wrote stays. */
export function injectColorPickerValue(owner: Owner): PartHooks {
  const root = injectRoot(colorPickerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(root, (state, options) =>
    getColorPickerValueText({ state, options } as unknown as AnyInstance, owner.format()),
  )
  let ownContent: boolean | undefined
  useContent(
    host,
    () => {
      const { text: shown, value, color } = text().value
      const children = owner.children()
      return typeof children === 'function' ? children(value, color) : shown
    },
    () => {
      ownContent ??= host.childNodes.length > 0
      return typeof owner.children() === 'function' || !ownContent
    },
  )
  return {}
}

/** The EyeDropper has a name of its own unless the template gives it `aria-label`, `aria-labelledby` or text. */
export function injectColorPickerEyeDropper(_owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  const text = useTextContent(host)
  return {
    props: (authored) => ({
      named: isColorPickerPartNamed({
        label: authored?.['aria-label'],
        labelledBy: labelledBy() ?? undefined,
        text: text(),
      }),
    }),
  }
}

/** A surface, a channel slider or the Wheel or Input is linked to the picker's instance. */
function injectScope(): PartHooks {
  const picker = injectRoot(colorPickerPrimitive)
  return { options: () => ({ root: instanceOf(picker) }) }
}

export const injectColorPickerArea = (_owner: Owner) => injectScope()
export const injectColorPickerChannelSlider = (_owner: Owner) => injectScope()
export const injectColorPickerWheel = (_owner: Owner) => injectScope()

/** The Input is named by the template through `aria-label` or `aria-labelledby`, else by its labels. */
export function injectColorPickerInput(_owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  let current: Record<string, unknown> = {}
  const scope = injectScope()
  return {
    ...scope,
    props: (authored) =>
      (current = {
        named: authored?.['aria-label'] != null || labelledBy() != null,
      }),
    bound: (instance, element) =>
      instance.watch((tracker) => {
        const { value } = instance.part('root' as never, current).evaluate(current, tracker).attrs
        writeShownValue(element as HTMLInputElement, value)
      }),
  }
}

const thumbInputs = new WeakMap<HTMLElement, () => void>()

export const appendColorPickerThumbInputs = (host: HTMLElement) => thumbInputs.get(host)?.()

/**
 * A thumb's visually hidden range input, evaluated as one of its scope's slots and nested in the
 * thumb after its content. Its `id` is its own and its label's, as the input is labelled by the
 * picker's label and itself. The primitive's handlers are bound to the input as they are.
 */
function injectThumbInput(root: Root, slot: string, owner: Owner) {
  const renderer = inject(Renderer2)
  const element = markAdded(renderer.createElement('input') as HTMLInputElement)
  const id = createBaseUiId()
  element.setAttribute('id', id)
  const props = computed(() => ({
    inputId: id,
    getAriaValueText: owner.getAriaValueText?.() ?? undefined,
  }))
  const attrs = evaluation(root, slot, props).attrs
  const written = new Map<string, string>()
  effect(() => {
    const next = attrs()
    untracked(() => {
      writeAttributes(element, next, written)
      writeShownValue(element, next.value)
    })
  })
  bindSlot(root, slot, () => element, props, undefined, { presence: false })
  return element
}

function injectThumb(
  scope: Primitive,
  slots: readonly string[],
  part: string,
  parent: string,
  owner: Owner,
): PartHooks {
  const root = inject(tokenOf(scope), { optional: true })
  if (!root) {
    throw new Error(
      `Base UI: ColorPicker${parent}Context is missing. ColorPicker.${part} must be placed within <ColorPicker.${parent}>.`,
    )
  }
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const inputs = slots.map((slot) => injectThumbInput(root, slot, owner))
  thumbInputs.set(host, () => appendNodes(host, ...inputs))
  return { root }
}

export const injectColorPickerAreaThumb = (owner: Owner) =>
  injectThumb(colorPickerAreaPrimitive, ['inputX', 'inputY'], 'AreaThumb', 'Area', owner)
export const injectColorPickerChannelSliderThumb = (owner: Owner) =>
  injectThumb(
    colorPickerChannelSliderPrimitive,
    ['input'],
    'ChannelSliderThumb',
    'ChannelSlider',
    owner,
  )
export const injectColorPickerWheelThumb = (owner: Owner) =>
  injectThumb(colorPickerWheelPrimitive, ['input'], 'WheelThumb', 'Wheel', owner)
