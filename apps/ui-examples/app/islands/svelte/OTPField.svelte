<script lang="ts">
  import { OTPField } from '@hamur/ui-svelte/otp-field'
  import { play } from './_play'

  let code = $state('')
  let entered = $state<string | null>(null)
  const onCodeChange = (value: string) => {
    code = value
    entered = null
  }
</script>

<div class="stack">
  <label for="otp-code">Verification code</label>
  <OTPField.Root
    id="otp-code"
    class="otp"
    length={6}
    {...play('Root', { onValueChange: onCodeChange, onValueComplete: (value: string) => (entered = value) })}
  >
    {#each [0, 1, 2, 3, 4, 5] as index (index)}
      {#if index === 3}
        <OTPField.Separator class="otp-separator" {...play('Separator')} />
      {/if}
      <OTPField.Input
        class="input otp-input"
        aria-label={index === 0 ? undefined : `Character ${index + 1} of 6`}
        {...play('Input')}
      />
    {/each}
  </OTPField.Root>
  <p class="muted">{entered ? `Code entered: ${entered}` : `${code.length} of 6 digits`}</p>
</div>
