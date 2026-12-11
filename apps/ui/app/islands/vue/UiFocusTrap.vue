<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@hamur/ui/vue/button'
import { Field, FieldLabel } from '@hamur/ui/vue/field'
import { FocusTrap } from '@hamur/ui/vue/focus-trap'
import { Input } from '@hamur/ui/vue/input'

const open = ref(false)
</script>

<!-- shadcn has no Focus Trap; the panel is a bordered box around the Field and the Buttons. -->
<template>
  <div class="flex w-80 max-w-full flex-col items-start gap-4">
    <Button variant="outline" @click="open = true">Open panel</Button>
    <FocusTrap
      v-if="open"
      role="group"
      aria-label="Quick note"
      class="flex w-full flex-col gap-4 rounded-lg border p-4"
      @active-change="(active: boolean) => !active && (open = false)"
    >
      <Field>
        <FieldLabel>Title</FieldLabel>
        <Input />
      </Field>
      <div class="flex justify-end gap-2">
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button @click="open = false">Save</Button>
      </div>
    </FocusTrap>
  </div>
</template>
