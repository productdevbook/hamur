<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { WeekCalendar } from '@hamur/ui-svelte/week-calendar'
  import { play } from './_play'
</script>

<Field.Root class="field">
  <Field.Label class="calendar-label">Reporting week</Field.Label>
  <WeekCalendar.Root
    class="calendar"
    locale="en-US"
    today="2026-11-11"
    defaultValue="2026-11-11"
    {...play('Root')}
  >
    <div class="calendar-header">
      <WeekCalendar.PrevButton class="calendar-nav" {...play('PrevButton')}>
        ‹
      </WeekCalendar.PrevButton>
      <WeekCalendar.Heading class="calendar-heading" {...play('Heading')} />
      <WeekCalendar.NextButton class="calendar-nav" {...play('NextButton')}>
        ›
      </WeekCalendar.NextButton>
    </div>
    <WeekCalendar.Grid class="calendar-grid week-calendar-grid" {...play('Grid')}>
      {#snippet children(grid)}
        <WeekCalendar.GridHeader {...play('GridHeader')}>
          <WeekCalendar.GridRow {...play('GridRow')}>
            <WeekCalendar.WeekNumberHeaderCell
              class="calendar-weekday"
              {...play('WeekNumberHeaderCell')}
            >
              Wk
            </WeekCalendar.WeekNumberHeaderCell>
            {#each grid.weekdays as weekday (weekday.index)}
              <WeekCalendar.HeaderCell
                weekday={weekday.index}
                class="calendar-weekday"
                {...play('HeaderCell')}
              />
            {/each}
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody {...play('GridBody')}>
          {#each grid.weeks as entry (entry.week.start)}
            <WeekCalendar.Row value={entry.week.start} class="week-calendar-row" {...play('Row')}>
              <WeekCalendar.WeekNumber class="week-calendar-number" {...play('WeekNumber')} />
              {#each entry.days as day (day.date)}
                <WeekCalendar.Cell date={day.date} class="week-calendar-cell" {...play('Cell')}>
                  <WeekCalendar.Day class="calendar-day" {...play('Day')} />
                </WeekCalendar.Cell>
              {/each}
            </WeekCalendar.Row>
          {/each}
        </WeekCalendar.GridBody>
      {/snippet}
    </WeekCalendar.Grid>
  </WeekCalendar.Root>
</Field.Root>
