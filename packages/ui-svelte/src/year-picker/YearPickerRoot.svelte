<script lang="ts">
  import PickerRoot from '../date-picker/PickerRoot.svelte'
  import Impl from './parts/YearPickerRoot.svelte'
  import type { YearPickerRootProps } from './types'

  /**
   * Groups all parts of a field with a calendar popup that picks one year. It renders no element.
   * Values are four-digit year strings such as `'2026'`; `onValueChange` is called only with a
   * complete year, or `null`.
   */
  let props: YearPickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
