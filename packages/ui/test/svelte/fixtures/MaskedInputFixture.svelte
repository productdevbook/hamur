<script lang="ts">
  import { MaskedInput, MaskedInputGuide, MaskedInputInput } from '../../../svelte/masked-input'

  let {
    label,
    mask,
    defaultValue,
  }: {
    label: string
    mask: string
    defaultValue: string
  } = $props()
</script>

<MaskedInput class="mt-7" {mask} {defaultValue}>
  <MaskedInputInput aria-label={label} />
  <MaskedInputGuide />
</MaskedInput>
