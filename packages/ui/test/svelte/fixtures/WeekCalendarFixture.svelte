<script lang="ts">
  import { WeekCalendar } from '../../../svelte/week-calendar'

  let {
    label,
    locale,
    today,
    defaultValue,
  }: {
    label: string
    locale: string
    today: `${number}-${number}-${number}`
    defaultValue: `${number}-${number}-${number}`
  } = $props()
</script>

<WeekCalendar class="mt-7" aria-label={label} {locale} {today} {defaultValue} />
