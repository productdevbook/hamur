<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/DateRangePickerRoot.svelte'
  import type { DateRangePickerRootProps } from './types'

  /**
   * Groups all parts of a pair of fields with a calendar popup that picks a range of dates. It
   * renders no element. Values are `{ start, end }` with ISO 8601 strings; `onValueChange` is
   * called only with a complete, ordered range, or `null`.
   */
  let props: DateRangePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
