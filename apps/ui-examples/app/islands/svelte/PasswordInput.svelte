<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { PasswordInput } from '@hamur/ui-svelte/password-input'
  import { play } from './_play'
</script>

{#snippet eye(off: boolean)}
  <svg class="password-input-icon {off ? 'password-input-eye-off' : 'password-input-eye'}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
    <circle cx="8" cy="8" r="2" />
    {#if off}
      <path d="m2.5 2.5 11 11" />
    {/if}
  </svg>
{/snippet}

<Field.Root name="password" class="field">
  <Field.Label>Password</Field.Label>
  <PasswordInput.Root class="password-input" {...play('Root')}>
    <PasswordInput.Input class="input password-input-input" {...play('Input')} />
    <PasswordInput.Toggle class="password-input-toggle" {...play('Toggle')}>
      <PasswordInput.Indicator class="password-input-indicator" {...play('Indicator')}>
        {@render eye(false)}
        {@render eye(true)}
      </PasswordInput.Indicator>
    </PasswordInput.Toggle>
  </PasswordInput.Root>
  <Field.Description class="muted">The eye shows the password as text, and hides it again.</Field.Description>
</Field.Root>
