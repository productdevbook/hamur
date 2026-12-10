<script lang="ts">
  import {
    SignaturePad,
    SignaturePadClear,
    SignaturePadControl,
    SignaturePadGuide,
    SignaturePadRedo,
    SignaturePadStrokes,
    SignaturePadUndo,
  } from '@hamur/ui/svelte/signature-pad'
  import { Field, FieldDescription, FieldLabel } from '@hamur/ui/svelte/field/index.js'
</script>

<!-- shadcn has no Signature Pad; the Control is the Input's box and Undo, Redo and Clear are the Button's. -->
<Field class="w-96 max-w-full">
  <FieldLabel>Signature</FieldLabel>
  <SignaturePad>
    <SignaturePadControl>
      <SignaturePadGuide>×</SignaturePadGuide>
      <SignaturePadStrokes />
    </SignaturePadControl>
    <SignaturePadUndo />
    <SignaturePadRedo />
    <SignaturePadClear />
  </SignaturePad>
  <FieldDescription>Sign with your mouse, finger or a pen.</FieldDescription>
</Field>
