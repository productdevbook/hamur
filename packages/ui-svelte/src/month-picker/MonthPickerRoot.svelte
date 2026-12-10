<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/MonthPickerRoot.svelte'
  import type { MonthPickerRootProps } from './types'

  /**
   * Groups all parts of a field with a calendar popup that picks one month. It renders no element.
   * Values are month strings such as `'2026-11'`; `onValueChange` is called only with a complete
   * month, or `null`.
   */
  let props: MonthPickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
