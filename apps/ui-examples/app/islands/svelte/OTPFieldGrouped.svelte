<script lang="ts">
  import { OTPField } from '@hamur/ui-svelte/otp-field'
  import { play } from './_play'

  const OTP_LENGTH = 6
</script>

<div class="field">
  <label for="otp-grouped">Verification code</label>
  <OTPField.Root id="otp-grouped" class="otp" length={OTP_LENGTH} {...play('Root')}>
    <div class="otp-group">
      {#each [0, 1, 2] as index (index)}
        <OTPField.Input
          class="input otp-input"
          aria-label={index === 0 ? undefined : `Character ${index + 1} of ${OTP_LENGTH}`}
          {...play('Input')}
        />
      {/each}
    </div>
    <OTPField.Separator class="otp-separator" {...play('Separator')} />
    <div class="otp-group">
      {#each [3, 4, 5] as index (index)}
        <OTPField.Input
          class="input otp-input"
          aria-label={`Character ${index + 1} of ${OTP_LENGTH}`}
          {...play('Input')}
        />
      {/each}
    </div>
  </OTPField.Root>
</div>
