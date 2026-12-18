<script lang="ts">
  import { Radio } from '@hamur/ui-svelte/radio'
  import { RadioGroup } from '@hamur/ui-svelte/radio-group'
  import { play } from './_play'

  const sizes = [
    { value: 's', label: 'Small', disabled: false },
    { value: 'm', label: 'Medium', disabled: false },
    { value: 'l', label: 'Large', disabled: false },
    { value: 'xl', label: 'Extra large (sold out)', disabled: true },
  ]

  let submitted = $state('')
  function onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<form class="stack" onsubmit={onSubmit}>
  <RadioGroup
    class="stack"
    aria-label="T-shirt size"
    name="size"
    defaultValue="m"
    {...play('RadioGroup')}
  >
    {#each sizes as size (size.value)}
      <label class="row">
        <Radio.Root class="radio" value={size.value} aria-label={size.label} disabled={size.disabled} {...play('Root')}>
          <Radio.Indicator class="radio-indicator" {...play('Indicator')} />
        </Radio.Root>
        {size.label}
      </label>
    {/each}
  </RadioGroup>
  <button class="button" type="submit">Order</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</form>
