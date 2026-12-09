import { createSignal, For, onCleanup } from 'solid-js'
import { OTPField } from '@hamur/ui-solid/otp-field'
import { play } from '../play'

const CODE_LENGTH = 6
const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)

function normalizeRecoveryCode(value: string) {
  return value.toUpperCase()
}

/** A shake on the focused slot and a polite message when a character is rejected. */
function createInvalidFeedback() {
  const [focusedIndex, setFocusedIndex] = createSignal(0)
  const [invalidPulse, setInvalidPulse] = createSignal(0)
  const [statusMessage, setStatusMessage] = createSignal('')
  let timeout: ReturnType<typeof setTimeout> | null = null
  let skipClear = false
  onCleanup(() => {
    if (timeout != null) clearTimeout(timeout)
  })

  function handleValueChange() {
    if (skipClear) {
      skipClear = false
      return
    }
    if (timeout != null) clearTimeout(timeout)
    timeout = null
    setInvalidPulse(0)
    setStatusMessage('')
  }

  function handleValueInvalid(value: string) {
    skipClear = true
    setInvalidPulse((current) => current + 1)
    setStatusMessage(`Unsupported characters were ignored from ${value}.`)
    if (timeout != null) clearTimeout(timeout)
    timeout = setTimeout(() => {
      timeout = null
      setInvalidPulse(0)
    }, 400)
  }

  return {
    activeInvalidIndex: () => (invalidPulse() > 0 ? focusedIndex() : -1),
    invalidClass: () =>
      invalidPulse() === 0 ? '' : invalidPulse() % 2 === 0 ? 'otp-invalid-b' : 'otp-invalid-a',
    statusMessage,
    setFocusedIndex,
    handleValueChange,
    handleValueInvalid,
  }
}

export default function OTPFieldCustomSanitizeExample() {
  const feedback = createInvalidFeedback()
  return (
    <div class="field">
      <label for="otp-sanitize">Recovery code</label>
      <OTPField.Root
        id="otp-sanitize"
        class="otp"
        length={CODE_LENGTH}
        validationType="alphanumeric"
        normalizeValue={normalizeRecoveryCode}
        aria-describedby="otp-sanitize-description"
        {...play('Root', {
          onValueChange: feedback.handleValueChange,
          onValueInvalid: feedback.handleValueInvalid,
        })}
      >
        <For each={slots}>
          {(index) => (
            <OTPField.Input
              class={`input otp-input ${feedback.activeInvalidIndex() === index ? feedback.invalidClass() : ''}`.trim()}
              aria-label={index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`}
              {...play('Input', { onFocus: () => feedback.setFocusedIndex(index) })}
            />
          )}
        </For>
      </OTPField.Root>
      <p id="otp-sanitize-description" class="muted">
        Letters and digits only. Letters are converted to uppercase.
      </p>
      <span aria-live="polite" class="sr-only">
        {feedback.statusMessage()}
      </span>
    </div>
  )
}
