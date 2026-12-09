<script lang="ts">
  import Impl from './parts/DatePickerRoot.svelte'
  import PickerRoot from './PickerRoot.svelte'
  import type { DatePickerRootProps } from './types'

  /**
   * Groups all parts of a field with a calendar popup that picks one date. It renders no element.
   * Values are ISO 8601 strings such as `'2026-11-07'`; `onValueChange` is called only with a
   * complete, real date, or `null`.
   */
  let props: DatePickerRootProps = $props()
</script>

<PickerRoot {...props} {Impl} />
