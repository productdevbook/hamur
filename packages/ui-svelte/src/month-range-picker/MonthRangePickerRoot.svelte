<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/MonthRangePickerRoot.svelte'
  import type { MonthRangePickerRootProps } from './types'

  /**
   * Groups all parts of a pair of month fields with a calendar popup that picks a range of months.
   * It renders no element. Values are `{ start, end }` with month strings; `onValueChange` is called
   * only with a complete, ordered range, or `null`.
   */
  let props: MonthRangePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
