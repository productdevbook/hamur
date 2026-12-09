<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { Meter } from '@hamur/ui-svelte/meter'
  import { PasswordInput } from '@hamur/ui-svelte/password-input'
  import { play } from '../play'

  const strengths = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
  let password = $state('')
  let created = $state('')
  const strength = $derived([8, 12, 16, 20].filter((length) => password.length >= length).length)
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

<Form
  class="stack"
  onFormSubmit={(values: Record<string, unknown>) =>
    (created = `Created an account for ${String(values.email)}`)}
>
  <Field.Root name="email" class="field">
    <Field.Label>Email</Field.Label>
    <Field.Control type="email" class="input" autocomplete="email" required placeholder="ada@example.com" />
    <Field.Error class="error" />
  </Field.Root>
  <Field.Root name="password" class="field">
    <Field.Label>Password</Field.Label>
    <PasswordInput.Root class="password-input" {...play('Root')}>
      <PasswordInput.Input
        class="input password-input-input"
        autoComplete="new-password"
        required
        minlength={8}
        {...play('Input', { onValueChange: (next: string) => (password = next) })}
      />
      <PasswordInput.Toggle class="password-input-toggle" {...play('Toggle')}>
        <PasswordInput.Indicator class="password-input-indicator" {...play('Indicator')}>
          {@render eye(false)}
          {@render eye(true)}
        </PasswordInput.Indicator>
      </PasswordInput.Toggle>
    </PasswordInput.Root>
    <Meter.Root class="range password-input-meter" value={strength} max={4} getAriaValueText={(_: string, value: number) => strengths[value]}>
      <Meter.Label class="muted">Strength</Meter.Label>
      <Meter.Track class="range-track">
        <Meter.Indicator class="range-fill" />
      </Meter.Track>
    </Meter.Root>
    <Field.Description class="muted">{strengths[strength]}. Use at least 8 characters; a longer one is stronger.</Field.Description>
    <Field.Error class="error" match="valueMissing">Choose a password.</Field.Error>
    <Field.Error class="error" match="tooShort">Use at least 8 characters.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Create account</button>
  {#if created}
    <p class="muted">{created}</p>
  {/if}
</Form>
