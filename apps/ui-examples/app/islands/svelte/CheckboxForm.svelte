<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { play } from './_play'

  const topics = [
    { value: 'releases', label: 'Product releases', checked: true },
    { value: 'security', label: 'Security advisories', checked: true },
    { value: 'events', label: 'Community events', checked: false },
  ]

  let submitted = $state('')
  function onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&') || 'no topics'
  }
</script>

<form class="stack" onsubmit={onSubmit}>
  <div class="checkbox-tree" role="group" aria-label="Email me about">
    {#each topics as topic (topic.value)}
      <label class="row">
        <Checkbox.Root aria-label={topic.label}
          class="checkbox"
          name="topics"
          value={topic.value}
          defaultChecked={topic.checked}
          {...play('Root')}
        >
          <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>✓</Checkbox.Indicator>
        </Checkbox.Root>
        {topic.label}
      </label>
    {/each}
  </div>
  <button class="button" type="submit">Subscribe</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</form>
