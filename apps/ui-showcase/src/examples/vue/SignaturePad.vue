<script setup lang="ts">
import { Field } from '@hamur/ui-vue/field'
import { SignaturePad } from '@hamur/ui-vue/signature-pad'
import { play } from '../play'
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Signature</Field.Label>
    <SignaturePad.Root class="signature-pad" v-bind="play('Root')">
      <SignaturePad.Control class="signature-pad-control" v-bind="play('Control')">
        <SignaturePad.Guide class="signature-pad-guide" v-bind="play('Guide')"
          >×</SignaturePad.Guide
        >
        <SignaturePad.Strokes v-bind="play('Strokes')" />
      </SignaturePad.Control>
      <SignaturePad.Undo class="button signature-pad-button" v-bind="play('Undo')">
        Undo
      </SignaturePad.Undo>
      <SignaturePad.Redo class="button signature-pad-button" v-bind="play('Redo')">
        Redo
      </SignaturePad.Redo>
      <SignaturePad.Clear class="button signature-pad-button" v-bind="play('Clear')">
        Clear
      </SignaturePad.Clear>
    </SignaturePad.Root>
    <Field.Description class="muted">
      Sign with your mouse, finger or a pen. Ctrl+Z undoes, Ctrl+Y redoes and Delete clears.
    </Field.Description>
  </Field.Root>
</template>
