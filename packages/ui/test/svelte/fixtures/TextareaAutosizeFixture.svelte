<script lang="ts">
  import { TextareaAutosize } from '../../../svelte/textarea-autosize'

  let {
    label,
    minRows,
    maxRows,
    defaultValue,
  }: {
    label: string
    minRows: number
    maxRows: number
    defaultValue: string
  } = $props()
</script>

<TextareaAutosize class="mt-7" aria-label={label} {minRows} {maxRows} {defaultValue} />
