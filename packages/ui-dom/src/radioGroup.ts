import type { Props } from '@hamur/ui-core'
import { contains } from '@hamur/ui-utils/shadowDom'

export interface RadioGroupInputsParams {
  /** The input the group currently forwards (the group's own ref). */
  getCurrent(): HTMLInputElement | null
  /**
   * Applies a ref to the forwarded input: the group's own ref merged with the `inputRef` prop. Its
   * identity changes with the prop, which makes the group apply the current input again.
   */
  forward: ((input: HTMLInputElement | null) => unknown) | null | undefined
}

/**
 * Decides which radio's hidden input the group forwards through its `inputRef`: the checked one,
 * else the first enabled one. Every radio registers its input; the registry on the Field
 * (`validation.registeredInputs`) stays authoritative for validation and form-value projection,
 * so this class never writes the Field's input ref: a stale, unmounted radio left there would
 * become the Field's fallback once the registry empties and keep blocking submission.
 */
export class RadioGroupInputs {
  private firstEnabled: HTMLInputElement | null = null
  private lastForward: RadioGroupInputsParams['forward']

  constructor(private getParams: () => RadioGroupInputsParams) {
    this.lastForward = getParams().forward
  }

  /** Forwards `input`, unless it is the one already forwarded through the same ref. */
  setInput = (input: HTMLInputElement | null) => {
    const { getCurrent, forward } = this.getParams()
    if (getCurrent() === input && this.lastForward === forward) {
      return
    }

    this.lastForward = forward
    void forward?.(input)
  }

  /** Forwards the current input again, after the group's `inputRef` prop changed. */
  sync() {
    this.setInput(this.getParams().getCurrent())
  }

  /** A radio mounted or changed; returns the cleanup for when it unmounts. */
  register = (input: HTMLInputElement | null) => {
    if (!input) {
      return undefined
    }

    if (!input.disabled) {
      if (!this.firstEnabled) {
        this.firstEnabled = input
      }

      const currentInput = this.getParams().getCurrent()
      if (input.checked || currentInput == null || currentInput.disabled) {
        this.setInput(input)
      }
    }

    // Detach when this input unmounts while still forwarded, so consumers don't
    // keep holding a disconnected node. The input may have become the forwarded
    // one after attach (via the re-registration effect), so always return this.
    return () => {
      if (this.firstEnabled === input) {
        this.firstEnabled = null
      }
      if (this.getParams().getCurrent() === input) {
        this.setInput(null)
      }
    }
  }

  /** Falls back to the first enabled radio when the value was cleared. */
  forwardFallback(checkedValue: unknown) {
    const fallbackInput = this.firstEnabled
    if (checkedValue == null && fallbackInput && !fallbackInput.disabled) {
      this.setInput(fallbackInput)
    }
  }
}

export interface RadioGroupRootOptions {
  /** The `id` prop (not the generated one). */
  id: string | undefined
  labelledBy: string | undefined
  disabled: boolean | undefined
  readOnly: boolean | undefined
  required: boolean | undefined
  /** Whether Field validates on blur. */
  validateOnBlur: boolean
  checkedValue: unknown
  setTouched(touched: boolean): void
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

export function getRadioGroupRootProps(options: RadioGroupRootOptions): Props {
  const { id, labelledBy, disabled, readOnly, required } = options
  return {
    id,
    role: 'radiogroup',
    'aria-required': required || undefined,
    'aria-disabled': disabled || undefined,
    'aria-readonly': readOnly || undefined,
    'aria-labelledby': labelledBy,
    onBlur(event: any) {
      if (!contains(event.currentTarget, event.relatedTarget)) {
        options.setTouched(false)
        options.setFieldTouched(true)
        options.setFieldFocused(false)

        if (options.validateOnBlur) {
          options.commitValidation(options.checkedValue)
        }
      }
    },
    // An arrow key is about to move focus to another radio, which selects it.
    onKeyDownCapture(event: any) {
      if (event.key.startsWith('Arrow')) {
        options.setTouched(true)
      }
    },
  }
}
