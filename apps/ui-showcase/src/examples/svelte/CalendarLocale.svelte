<script lang="ts">
  import { Calendar } from '@hamur/ui-svelte/calendar'

  const locales = [
    { locale: 'en-US', dir: 'ltr', weekStart: 'Sunday' },
    { locale: 'de-DE', dir: 'ltr', weekStart: 'Monday' },
    { locale: 'ar-EG', dir: 'rtl', weekStart: 'Saturday' },
  ] as const
  let locale = $state<string>('ar-EG')
  let monday = $state(false)
  const current = $derived(locales.find((entry) => entry.locale === locale)!)
</script>

<div class="stack">
  <div class="calendar-locales" role="group" aria-label="Locale">
    {#each locales as entry (entry.locale)}
      <button
        type="button"
        class="calendar-chip"
        aria-pressed={entry.locale === locale}
        onclick={() => (locale = entry.locale)}
      >
        {entry.locale}
      </button>
    {/each}
  </div>
  <label class="row">
    <input type="checkbox" bind:checked={monday} />
    firstDayOfWeek=1 (Monday)
  </label>
  <Calendar.Root
    class="calendar"
    aria-label="Date"
    dir={current.dir}
    {locale}
    firstDayOfWeek={monday ? 1 : undefined}
    today="2026-11-07"
    defaultValue="2026-11-12"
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
  <p class="muted">
    {locale}, {current.dir === 'rtl' ? 'right to left' : 'left to right'}, weeks start on
    {monday ? 'Monday' : current.weekStart}
  </p>
</div>
