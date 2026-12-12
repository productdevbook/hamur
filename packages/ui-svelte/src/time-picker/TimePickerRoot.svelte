<script lang="ts">
  import Impl from './parts/TimePickerRoot.svelte'
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import type { TimePickerRootProps } from './types'

  /**
   * Groups all parts of a time field with a popup that picks a time from a List or from Columns.
   * It renders no element. Values are `HH:mm` strings (`HH:mm:ss` with seconds); `onValueChange`
   * is called only with a complete time, or `null`.
   */
  let props: TimePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
