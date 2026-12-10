<script lang="ts">
  import { OTPField } from '../../../src/otp-field'
</script>

<OTPField.Root length={4} name="code" defaultValue="12">
  <OTPField.Input />
  <OTPField.Input />
  <OTPField.Separator />
  <OTPField.Input />
  <OTPField.Input />
</OTPField.Root>
