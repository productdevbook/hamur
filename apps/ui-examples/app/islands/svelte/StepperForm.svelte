<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { Stepper } from '@hamur/ui-svelte/stepper'
  import { play } from './_play'

  const steps = [
    { value: 'account', title: 'Account' },
    { value: 'profile', title: 'Profile' },
    { value: 'confirm', title: 'Confirm' },
  ]
  let created = $state('')
</script>

<Form
  class="stack"
  onFormSubmit={(values: Record<string, unknown>) =>
    (created = `Created an account for ${String(values.email)}`)}
>
  <Stepper.Root class="stepper" defaultValue="account" {...play('Root')}>
    <Stepper.List class="stepper-list" aria-label="Sign up" {...play('List')}>
      {#each steps as step, index (step.value)}
        <Stepper.Item value={step.value} class="stepper-item" {...play('Item')}>
          <Stepper.Trigger class="stepper-trigger" {...play('Trigger')}>
            <Stepper.Indicator class="stepper-indicator" {...play('Indicator')} />
            <Stepper.Title class="stepper-title" {...play('Title')}>{step.title}</Stepper.Title>
          </Stepper.Trigger>
          {#if index < steps.length - 1}
            <Stepper.Separator class="stepper-separator" {...play('Separator')} />
          {/if}
        </Stepper.Item>
      {/each}
    </Stepper.List>
    <Stepper.Panel value="account" class="stepper-panel" {...play('Panel')}>
      <Field.Root name="email" class="field">
        <Field.Label>Email</Field.Label>
        <Field.Control type="email" class="input" required placeholder="ada@example.com" />
        <Field.Error class="error" />
      </Field.Root>
    </Stepper.Panel>
    <Stepper.Panel value="profile" class="stepper-panel" {...play('Panel')}>
      <Field.Root name="name" class="field">
        <Field.Label>Name</Field.Label>
        <Field.Control class="input" required placeholder="Ada Lovelace" />
        <Field.Error class="error" />
      </Field.Root>
    </Stepper.Panel>
    <Stepper.Panel value="confirm" class="stepper-panel" {...play('Panel')}>
      <div class="stack">
        <p class="stepper-note">Check your details, then create the account.</p>
        <button class="button" type="submit">Create account</button>
      </div>
    </Stepper.Panel>
    <div class="stepper-nav">
      <Stepper.Previous class="button" {...play('Previous')}>Back</Stepper.Previous>
      <Stepper.Value class="stepper-value" {...play('Value')} />
      <Stepper.Next class="button" {...play('Next')}>Continue</Stepper.Next>
    </div>
  </Stepper.Root>
  {#if created}
    <p class="muted">{created}</p>
  {/if}
</Form>
