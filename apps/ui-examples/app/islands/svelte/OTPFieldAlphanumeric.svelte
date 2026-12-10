<script lang="ts">
  import { OTPField } from '@hamur/ui-svelte/otp-field'
  import { play } from './_play'

  const CODE_LENGTH = 6
  const slots = Array.from({ length: CODE_LENGTH }, (_, index) => index)
</script>

<div class="field">
  <label for="otp-alphanumeric">Recovery code</label>
  <OTPField.Root
    id="otp-alphanumeric"
    class="otp"
    length={CODE_LENGTH}
    validationType="alphanumeric"
    aria-describedby="otp-alphanumeric-description"
    {...play('Root')}
  >
    {#each slots as index (index)}
      <OTPField.Input
        class="input otp-input"
        aria-label={index === 0 ? undefined : `Character ${index + 1} of ${CODE_LENGTH}`}
        {...play('Input')}
      />
    {/each}
  </OTPField.Root>
  <p id="otp-alphanumeric-description" class="muted">
    Accept letters and numbers for backup codes such as <code class="code">A7C9XZ</code>.
  </p>
</div>
