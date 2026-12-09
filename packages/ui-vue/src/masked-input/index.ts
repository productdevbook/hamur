import { h } from 'vue'
import { MASKED_INPUT_ROOT_ONLY_PROPS, conformMaskedInput, formatMaskedInput } from '@hamur/ui-core'
import type {
  MaskedInputChangeEventDetails,
  MaskedInputCompleteEventDetails,
  MaskedInputFormValue,
  MaskedInputGuideState,
  MaskedInputInvalidEventDetails,
  MaskedInputMask,
  MaskedInputMaskProp,
  MaskedInputRootState,
  MaskedInputToken,
  MaskedInputTokens,
  MaskedInputType,
} from '@hamur/ui-core'
import {
  maskedInputPrimitive,
  maskedInputTags,
  warnMaskedInputInputProps,
} from '@hamur/ui-dom/masked-input'
import { formattedInputLife, formattedInputRoot } from '../formatted-input'
import { createParts } from '../primitive'
import type { PartLife } from '../primitive'

export { formatMaskedInput, conformMaskedInput }
export type {
  MaskedInputFormValue,
  MaskedInputGuideState,
  MaskedInputMask,
  MaskedInputMaskProp,
  MaskedInputRootState,
  MaskedInputToken,
  MaskedInputTokens,
  MaskedInputType,
}
export type MaskedInputInputState = MaskedInputRootState
export type MaskedInputRootChangeEventDetails = MaskedInputChangeEventDetails
export type MaskedInputRootCompleteEventDetails = MaskedInputCompleteEventDetails
export type MaskedInputRootInvalidEventDetails = MaskedInputInvalidEventDetails

/** The default content of the guide: the typed text, kept invisible, and the rest of the template. */
const guideLife: PartLife = () => ({
  children: (slot) =>
    slot
      ? ({ state }) => slot({ typed: state.typed, remaining: state.remaining } as never)
      : ({ state }) => [
          h('span', { 'data-typed': '', style: { visibility: 'hidden' } }, state.typed),
          h('span', { 'data-remaining': '' }, state.remaining),
        ],
})

const parts = createParts(maskedInputPrimitive, maskedInputTags, formattedInputRoot, {
  control: formattedInputLife(MASKED_INPUT_ROOT_ONLY_PROPS, warnMaskedInputInputProps),
  guide: guideLife,
})

/**
 * Groups the masked input and its guide, holds the raw value, and renders the hidden input the
 * form submits. Renders a `<div>` element.
 */
export const MaskedInputRoot = parts.Root

/**
 * The text input whose text follows the mask. It is the field's labelled control; its value is
 * the Root's. Renders an `<input>` element.
 */
export const MaskedInputInput = parts.Control

/**
 * A template of the mask drawn behind or over the input: the typed text, kept invisible so it
 * only takes its width, then the rest of the template with each empty slot drawn as
 * `placeholderChar`. Its default scoped slot (`{ typed, remaining }`) replaces the two spans.
 * Hidden from assistive technology. Renders a `<span>` element.
 */
export const MaskedInputGuide = parts.Guide

export const MaskedInput = {
  Root: MaskedInputRoot,
  Input: MaskedInputInput,
  Guide: MaskedInputGuide,
  format: formatMaskedInput,
  conform: conformMaskedInput,
}
