<script lang="ts">
  import { Switch } from '@hamur/ui-svelte/switch'
  import { play } from './_play'

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  let status = $state('Email alerts save. SMS alerts fail, so the switch goes back.')
  let error = $state('')
  const started = (label: string) => () => {
    error = ''
    status = `Saving ${label}…`
  }
  const save = (label: string, fails: boolean) => async () => {
    await wait(700)
    if (fails) throw new Error('offline')
    status = `${label} saved`
  }
  const failed = (label: string) => () => {
    status = `${label} not saved`
    error = `Could not save ${label}. The switch is back to its last saved value.`
  }
</script>

<div class="stack">
  <label class="row">
    <Switch.Root aria-label="Email alerts"
      class="switch"
      defaultChecked
      checkedChangeAction={save('Email alerts', false)}
      onActionError={failed('Email alerts')}
      {...play('Root', { onCheckedChange: started('Email alerts') })}
    >
      <Switch.Thumb class="thumb" {...play('Thumb')} />
    </Switch.Root>
    Email alerts
  </label>
  <label class="row">
    <Switch.Root aria-label="SMS alerts"
      class="switch"
      checkedChangeAction={save('SMS alerts', true)}
      onActionError={failed('SMS alerts')}
      {...play('Root', { onCheckedChange: started('SMS alerts') })}
    >
      <Switch.Thumb class="thumb" {...play('Thumb')} />
    </Switch.Root>
    SMS alerts
  </label>
  <p class="muted" role="status">{status}</p>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</div>
