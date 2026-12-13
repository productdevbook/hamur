<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { TimePicker } from '@hamur/ui-svelte/time-picker'
  import type { TimeString } from '@hamur/ui-core'
  import { play } from './_play'

  const types = ['hour', 'minute', 'dayPeriod'] as const
  let locale = $state('en-GB')
  let value = $state<TimeString | null>(null)
</script>

<div class="stack">
  <label class="field">
    Locale
    <select class="input" onchange={(event) => (locale = event.currentTarget.value)}>
      <option value="en-GB" selected={locale === 'en-GB'}>en-GB (24-hour)</option>
      <option value="en-US" selected={locale === 'en-US'}>en-US (12-hour)</option>
    </select>
  </label>
  <Field.Root name="reminder" class="field">
    <Field.Label>Reminder</Field.Label>
    <TimePicker.Root {locale} step={300} {value} {...play('Root', { onValueChange: (next: TimeString | null) => (value = next) })}>
      <TimePicker.Control class="date-field date-picker-control" {...play('Control')}>
        <TimePicker.Input class="date-field-input" {...play('Input')} />
        <TimePicker.Trigger class="date-picker-trigger" {...play('Trigger')}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
          </svg>
        </TimePicker.Trigger>
      </TimePicker.Control>
      <TimePicker.Portal {...play('Portal')}>
        <TimePicker.Positioner sideOffset={8} {...play('Positioner')}>
          <TimePicker.Popup class="popover time-picker-popup" {...play('Popup')}>
            <TimePicker.Columns class="time-picker-columns" {...play('Columns')}>
              {#each types as type (type)}
                <div class="time-picker-column-group">
                  <TimePicker.ColumnLabel {type} class="time-picker-column-label" {...play('ColumnLabel')} />
                  <TimePicker.Column {type} class="time-picker-column" {...play('Column')} />
                </div>
              {/each}
            </TimePicker.Columns>
            <TimePicker.Close class="date-picker-preset date-picker-close" {...play('Close')}>Done</TimePicker.Close>
          </TimePicker.Popup>
        </TimePicker.Positioner>
      </TimePicker.Portal>
    </TimePicker.Root>
  </Field.Root>
  <p class="muted">Value: {value ?? 'none'}</p>
</div>
