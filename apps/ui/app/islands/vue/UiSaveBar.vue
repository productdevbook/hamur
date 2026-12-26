<script setup lang="ts">
import { ref } from 'vue'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '@hamur/ui/vue/save-bar'
const dirty = ref(true)
function finish() {
  dirty.value = false
}
</script>

<template>
  <div class="flex w-full max-w-md flex-col gap-3">
    <button
      type="button"
      class="min-h-9 self-start rounded-md border border-border bg-background px-3 text-sm text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground"
      @click="dirty = true"
    >
      Make a change
    </button>
    <SaveBar :dirty="dirty" :guard="false" :save-action="finish" @discard="finish">
      <SaveBarBar>
        <span class="me-auto group-data-pending/save-bar:hidden group-data-failed/save-bar:hidden"
          >Unsaved changes</span
        >
        <span class="me-auto hidden group-data-pending/save-bar:block">Saving…</span>
        <span class="me-auto hidden group-data-failed/save-bar:block">Save failed</span>
        <SaveBarDiscard>Discard</SaveBarDiscard>
        <SaveBarSave>Save</SaveBarSave>
      </SaveBarBar>
      <SaveBarStatus> </SaveBarStatus>
    </SaveBar>
  </div>
</template>
