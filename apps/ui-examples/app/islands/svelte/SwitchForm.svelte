<script lang="ts">
  import { Switch } from '@hamur/ui-svelte/switch'
  import { play } from './_play'

  let submitted = $state('')
  function onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<form class="stack" onsubmit={onSubmit}>
  <label class="row">
    <Switch.Root aria-label="Security alerts"
      class="switch"
      name="alerts"
      value="on"
      uncheckedValue="off"
      defaultChecked
      {...play('Root')}
    >
      <Switch.Thumb class="thumb" {...play('Thumb')} />
    </Switch.Root>
    Security alerts
  </label>
  <label class="row">
    <Switch.Root aria-label="Weekly digest" class="switch" name="digest" value="weekly" {...play('Root')}>
      <Switch.Thumb class="thumb" {...play('Thumb')} />
    </Switch.Root>
    Weekly digest
  </label>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</form>
