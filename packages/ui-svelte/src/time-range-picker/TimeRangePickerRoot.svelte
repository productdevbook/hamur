<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/TimeRangePickerRoot.svelte'
  import type { TimeRangePickerRootProps } from '../time-picker/types'

  /**
   * Groups all parts of a pair of time fields with a popup that picks a start and an end time. It
   * renders no element. Values are `{ start, end }` with `HH:mm` strings; `onValueChange` is
   * called only with a complete range, or `null`.
   */
  let props: TimeRangePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
