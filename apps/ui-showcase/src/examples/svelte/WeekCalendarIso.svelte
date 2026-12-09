<script lang="ts">
  import type { DateString } from '@hamur/ui-core'
  import { WeekCalendar } from '@hamur/ui-svelte/week-calendar'

  const rules = [
    { rule: 'locale', label: 'en-US', text: 'Weeks start on Sunday; week 1 holds January 1.' },
    {
      rule: 'iso',
      label: 'ISO 8601',
      text: 'Weeks start on Monday; week 1 holds the first Thursday.',
    },
  ] as const
  let rule = $state<'locale' | 'iso'>('iso')
  let value = $state<DateString | null>('2027-01-01')
  const text = $derived(rules.find((entry) => entry.rule === rule)!.text)
  const chosen = $derived(
    value
      ? WeekCalendar.getWeekOfDate(value, WeekCalendar.getWeekRule('en-US', { weekRule: rule }))
      : null,
  )
</script>

<div class="stack">
  <div class="calendar-locales" role="group" aria-label="Week rule">
    {#each rules as entry (entry.rule)}
      <button
        type="button"
        class="calendar-chip"
        aria-pressed={entry.rule === rule}
        onclick={() => (rule = entry.rule)}
      >
        {entry.label}
      </button>
    {/each}
  </div>
  <p class="muted">{text}</p>
  <WeekCalendar.Root
    class="calendar"
    aria-label="Billing week"
    locale="en-US"
    weekRule={rule}
    today="2026-11-11"
    defaultVisibleMonth="2027-01"
    {value}
    onValueChange={(next: DateString | null) => (value = next)}
  >
    <div class="calendar-header">
      <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
      <WeekCalendar.Heading class="calendar-heading" />
      <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
    </div>
    <WeekCalendar.Grid class="calendar-grid week-calendar-grid">
      {#snippet children(grid)}
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday">
              Wk
            </WeekCalendar.WeekNumberHeaderCell>
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendar.HeaderCell weekday={weekday.index} class="calendar-weekday" />
            {/each}
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          {#each grid.weeks as entry (entry.week.start)}
            <WeekCalendar.Row value={entry.week.start} class="week-calendar-row">
              <WeekCalendar.WeekNumber class="week-calendar-number" />
              {#each entry.days as day (day.date)}
                <WeekCalendar.Cell date={day.date} class="week-calendar-cell">
                  <WeekCalendar.Day class="calendar-day" />
                </WeekCalendar.Cell>
              {/each}
            </WeekCalendar.Row>
          {/each}
        </WeekCalendar.GridBody>
      {/snippet}
    </WeekCalendar.Grid>
  </WeekCalendar.Root>
  <p class="muted">
    Week: {chosen
      ? `${WeekCalendar.formatWeekString(chosen)}, ${chosen.start} to ${chosen.end}`
      : 'none'}
  </p>
</div>
