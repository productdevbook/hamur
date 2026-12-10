import { ElementRef, afterRenderEffect, computed, effect, inject, untracked } from '@angular/core'
import {
  ColorSwatchPickerFieldLink,
  colorSwatchPickerPrimitive,
  getColorSwatchPickerValue,
} from '@hamur/ui-dom/color-swatch-picker'
import { FieldsetRoot } from '../fieldset/parts'
import { injectColorPickerRootContext } from '../internals/colorPickerContext'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { hiddenInputType } from '../internals/hiddenInputs'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotInput } from '../internals/slotInput'
import { injectFormatLocale } from '../internals/ssr'

type Owner = Record<string, any>

export const toOptionalColor = (value: unknown) => value as string | null | undefined
export const toDefaultColor = (value: unknown) => (value ?? null) as string | null

/**
 * Outside a `ColorPicker.Root` the group is its Field's control, as a radio group is, and the hidden
 * input that submits it follows the Root. Inside one the picker is the Field's control: the
 * group reads and sets the picker's color and has no input.
 */
export function injectColorSwatchPickerRoot(owner: Owner): PartHooks {
  const root = injectRoot(colorSwatchPickerPrimitive)
  const picker = injectColorPickerRootContext(true)
  const direction = injectDirection()
  const formatLocale = injectFormatLocale(() => owner.locale())
  const optimistic = injectOptimistic(root, owner, 'value')
  const options = () => ({
    ...optimistic(),
    direction: direction(),
    formatLocale: formatLocale(),
    getColorName: owner.getColorName(),
    picker: picker?.model(),
    pickerActions: picker?.actions,
  })
  if (picker) return { root, ownField: true, late: true, options }

  const own = plain(injectFieldContext())
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const fieldset = inject(FieldsetRoot, { optional: true })
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const value = injectModel(root, getColorSwatchPickerValue)
  const input = computed(() => ({
    id: owner.id() ?? root.id,
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  const link = lazy(() => new ColorSwatchPickerFieldLink(instanceOf(root)))
  effect(() => link().write(input()))
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next)
  })
  const hidden = injectSlotInput(root, 'input', () => ({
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
  return { root, ownField: true, late: true, options }
}

/** A name the template gives is the item's `aria-label` or `aria-labelledby`; the color's description otherwise. */
export function injectColorSwatchPickerItem(owner: Owner): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return {
    props: (authored) => ({
      value: owner.value(),
      'aria-label': authored?.['aria-label'],
      'aria-labelledby': labelledBy() ?? undefined,
    }),
  }
}
