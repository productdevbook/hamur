<script lang="ts">
  import { NativeSelect, NativeSelectOption } from '@hamur/ui/svelte/native-select/index.js'
</script>

<NativeSelect aria-label="Status">
  <NativeSelectOption value="">Select status</NativeSelectOption>
  <NativeSelectOption value="todo">Todo</NativeSelectOption>
  <NativeSelectOption value="in-progress">In Progress</NativeSelectOption>
  <NativeSelectOption value="done">Done</NativeSelectOption>
  <NativeSelectOption value="cancelled">Cancelled</NativeSelectOption>
</NativeSelect>
