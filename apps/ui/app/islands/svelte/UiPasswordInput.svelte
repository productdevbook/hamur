<script lang="ts">
  import { Label } from '@hamur/ui/svelte/label/index.js'
  import {
    PasswordInput,
    PasswordInputInput,
    PasswordInputToggle,
  } from '@hamur/ui/svelte/password-input/index.js'
</script>

<div class="grid w-64 gap-2">
  <Label for="password-input-demo">Password</Label>
  <PasswordInput>
    <PasswordInputInput id="password-input-demo" />
    <PasswordInputToggle />
  </PasswordInput>
</div>
