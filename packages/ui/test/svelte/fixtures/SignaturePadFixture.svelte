<script lang="ts">
  import {
    SignaturePad,
    SignaturePadClear,
    SignaturePadControl,
    SignaturePadGuide,
    SignaturePadRedo,
    SignaturePadStrokes,
    SignaturePadUndo,
  } from '../../../svelte/signature-pad'
  import { stroke } from '../../signature-pad-fixture.ts'

  let { class: className }: { class?: string } = $props()
</script>

<SignaturePad class={className} defaultValue={[stroke]}>
  <SignaturePadControl aria-label="Signature">
    <SignaturePadGuide />
    <SignaturePadStrokes />
  </SignaturePadControl>
  <SignaturePadUndo />
  <SignaturePadRedo />
  <SignaturePadClear />
</SignaturePad>
