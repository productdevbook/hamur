<script setup lang="ts">
import { Button } from '@hamur/ui/vue/button'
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
    <Button type="button" class="self-start" variant="outline" size="sm" @click="dirty = true">
      Make a change
    </Button>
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
