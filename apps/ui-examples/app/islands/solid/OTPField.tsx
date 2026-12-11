import { createSignal, For, Show } from 'solid-js'
import { OTPField } from '@hamur/ui-solid/otp-field'
import { play } from './_play'

export default function OTPFieldExample() {
  const [code, setCode] = createSignal('')
  const [entered, setEntered] = createSignal<string | null>(null)
  const onCodeChange = (value: string) => {
    setCode(value)
    setEntered(null)
  }
  return (
    <div class="stack">
      <label for="otp-code">Verification code</label>
      <OTPField.Root
        id="otp-code"
        class="otp"
        length={6}
        {...play('Root', {
          onValueChange: onCodeChange,
          onValueComplete: (value: string) => setEntered(value),
        })}
      >
        <For each={[0, 1, 2, 3, 4, 5]}>
          {(index) => (
            <>
              <Show when={index === 3}>
                <OTPField.Separator class="otp-separator" {...play('Separator')} />
              </Show>
              <OTPField.Input
                class="input otp-input"
                aria-label={index === 0 ? undefined : `Character ${index + 1} of 6`}
                {...play('Input')}
              />
            </>
          )}
        </For>
      </OTPField.Root>
      <p class="muted">
        {entered() ? `Code entered: ${entered()}` : `${code().length} of 6 digits`}
      </p>
    </div>
  )
}
