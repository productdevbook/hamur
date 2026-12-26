<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationNoteRefProps } from '@hamur/ui-svelte/citation'
  import { citationNoteRefClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationNoteRefProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.NoteRef
  bind:ref
  data-slot="citation-note-ref"
  class={cn(citationNoteRefClassName, className)}
  {...restProps}
/>
