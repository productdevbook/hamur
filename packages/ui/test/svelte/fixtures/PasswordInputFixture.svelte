<script lang="ts">
  import {
    PasswordInput,
    PasswordInputIndicator,
    PasswordInputInput,
    PasswordInputToggle,
  } from '../../../svelte/password-input'

  let { class: className, custom = false }: { class?: string; custom?: boolean } = $props()
</script>

<PasswordInput class={className}>
  <PasswordInputInput aria-label="Password" />
  {#if custom}
    <PasswordInputToggle>
      <PasswordInputIndicator>Show</PasswordInputIndicator>
    </PasswordInputToggle>
  {:else}
    <PasswordInputToggle />
  {/if}
</PasswordInput>
