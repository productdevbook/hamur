<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/YearRangePickerRoot.svelte'
  import type { YearRangePickerRootProps } from './types'

  /**
   * Groups all parts of a pair of year fields with a calendar popup that picks a range of years.
   * It renders no element. Values are `{ start, end }` with year strings; `onValueChange` is called
   * only with a complete, ordered range, or `null`.
   */
  let props: YearRangePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
