<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { Field } from '@hamur/ui-svelte/field'
  import { PasswordInput } from '@hamur/ui-svelte/password-input'
  import { play } from './_play'

  let visible = $state(false)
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

<div class="stack">
  <Field.Root name="wifi" class="field">
    <Field.Label>Wi-Fi password</Field.Label>
    <PasswordInput.Root class="password-input" {visible} {...play('Root', { onVisibleChange: (next: boolean) => (visible = next) })}>
      <PasswordInput.Input class="input password-input-input" defaultValue="correct horse battery staple" {...play('Input')} />
      <PasswordInput.Toggle class="password-input-toggle" {...play('Toggle')}>
        <PasswordInput.Indicator class="password-input-indicator" {...play('Indicator')}>
          {@render eye(false)}
          {@render eye(true)}
        </PasswordInput.Indicator>
      </PasswordInput.Toggle>
    </PasswordInput.Root>
  </Field.Root>
  <label class="row">
    <Checkbox.Root class="checkbox" checked={visible} onCheckedChange={(next: boolean) => (visible = next)}>
      <Checkbox.Indicator class="checkbox-indicator">✓</Checkbox.Indicator>
    </Checkbox.Root>
    Show the password
  </label>
  <p class="muted">The password is {visible ? 'shown' : 'hidden'}</p>
</div>
