<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import { yearCalendarNavClassName, yearCalendarPageClassName } from '../../styles/year-calendar.ts'
  import type { buttonVariants } from '../button'
  import YearCalendarHeading from './year-calendar-heading.svelte'
  import YearCalendarNextButton from './year-calendar-next-button.svelte'
  import YearCalendarPrevButton from './year-calendar-prev-button.svelte'
  import YearCalendarYearGrid from './year-calendar-year-grid.svelte'

  // The header and the grid of the Root, shared by YearRangeCalendar and the year pickers' calendars.
  let {
    buttonVariant = 'ghost',
  }: {
    buttonVariant?: VariantProps<typeof buttonVariants>['variant']
  } = $props()
</script>

<div data-slot="year-calendar-page" class={yearCalendarPageClassName}>
  <div data-slot="year-calendar-nav" class={yearCalendarNavClassName}>
    <YearCalendarPrevButton variant={buttonVariant} />
    <YearCalendarNextButton variant={buttonVariant} />
  </div>
  <YearCalendarHeading />
  <YearCalendarYearGrid />
</div>
