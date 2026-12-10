<script lang="ts">
  import { Input } from '../../../svelte/input'
  import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldLegend,
    FieldSet,
  } from '../../../svelte/field'

  let { example }: { example: 'wired' | 'invalid' | 'error' | 'disabled' | 'set-description' | 'legend' } = $props()
</script>

{#if example === 'wired'}
  <Field>
    <FieldLabel>Email</FieldLabel>
    <Input />
    <FieldDescription>We never share it.</FieldDescription>
  </Field>
{:else if example === 'invalid'}
  <Field>
    <Input />
  </Field>
  <Field invalid>
    <Input />
  </Field>
{:else if example === 'error'}
  <Field>
    <Input />
    <FieldError>Hidden</FieldError>
  </Field>
  <Field>
    <Input />
    <FieldError match>Required</FieldError>
  </Field>
{:else if example === 'disabled'}
  <Field disabled>
    <FieldLabel>Email</FieldLabel>
    <Input />
  </Field>
{:else if example === 'set-description'}
  <FieldSet>
    <FieldLegend>Plan</FieldLegend>
    <FieldDescription>Pick one.</FieldDescription>
  </FieldSet>
{:else}
  <FieldSet>
    <FieldLegend variant="label">Plan</FieldLegend>
  </FieldSet>
{/if}
