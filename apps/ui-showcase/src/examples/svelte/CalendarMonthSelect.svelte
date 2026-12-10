<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'
  import { Select } from '@hamur/ui-svelte/select'

  type Month = `${number}-${number}`
  const years = Calendar.getYearOptions('en-US', '2016', '2036')
  let month = $state<Month>('2026-11')
  const year = $derived(month.split('-')[0] as `${number}`)
  const months = $derived(Calendar.getMonthOptions('en-US', year))
  function onYearChange(next: string | null) {
    if (next) month = `${next}-${month.split('-')[1]}` as Month
  }
</script>

<div class="stack">
  <div class="calendar-selects">
    <label class="field">
      Month
      <select class="input" onchange={(event) => (month = event.currentTarget.value as Month)}>
        {#each months as option (option.value)}
          <option value={option.value} disabled={option.disabled} selected={option.value === month}>{option.label}</option>
        {/each}
      </select>
    </label>
    <Select.Root items={years} value={year} onValueChange={onYearChange}>
      <div class="field">
        <Select.Label class="select-label">Year</Select.Label>
        <Select.Trigger class="select">
          <Select.Value class="select-value" />
          <Select.Icon class="select-icon" />
        </Select.Trigger>
      </div>
      <Select.Portal>
        <Select.Positioner class="select-positioner" sideOffset={6}>
          <Select.Popup class="select-popup">
            <Select.List class="select-list">
              {#each years as option (option.value)}
                <Select.Item value={option.value} class="select-item">
                  <Select.ItemIndicator class="select-item-indicator">✓</Select.ItemIndicator>
                  <Select.ItemText class="select-item-text">{option.label}</Select.ItemText>
                </Select.Item>
              {/each}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  </div>
  <Calendar.Root
    class="calendar"
    aria-label="Delivery date"
    locale="en-US"
    today="2026-11-07"
    visibleMonth={month}
    onVisibleMonthChange={(next: Month) => (month = next)}
  >
    <div class="calendar-header">
      <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
      <Calendar.Heading class="calendar-heading" />
      <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
    </div>
    <Calendar.Grid class="calendar-grid">
      {#snippet children(grid)}
        <Calendar.GridHeader>
          <Calendar.GridRow>
            {#each grid.weekdays as weekday (weekday.index)}
              <Calendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
            {/each}
          </Calendar.GridRow>
        </Calendar.GridHeader>
        <Calendar.GridBody>
          {#each grid.weeks as week, index (index)}
            <Calendar.GridRow>
              {#each week as day (day.date)}
                <Calendar.Cell date={day.date} class="calendar-cell">
                  <Calendar.Day class="calendar-day" />
                </Calendar.Cell>
              {/each}
            </Calendar.GridRow>
          {/each}
        </Calendar.GridBody>
      {/snippet}
    </Calendar.Grid>
  </Calendar.Root>
  <p class="muted">Month: {month}</p>
</div>
