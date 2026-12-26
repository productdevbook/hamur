<script lang="ts">
  import { Button } from '@hamur/ui/svelte/button/index.js'
  import {
    SaveBar,
    SaveBarBar,
    SaveBarStatus,
    SaveBarSave,
    SaveBarDiscard,
  } from '@hamur/ui/svelte/save-bar/index.js'
  let dirty = $state(true)
  function finish() {
    dirty = false
  }
</script>

<div class="flex w-full max-w-md flex-col gap-3">
  <Button type="button" class="self-start" variant="outline" size="sm" onclick={() => dirty = true}>Make a change</Button>
  <SaveBar dirty={dirty} guard={false} saveAction={finish} onDiscard={finish}>
    <SaveBarBar>
      <span class="me-auto group-data-pending/save-bar:hidden group-data-failed/save-bar:hidden">Unsaved changes</span>
      <span class="me-auto hidden group-data-pending/save-bar:block">Saving…</span>
      <span class="me-auto hidden group-data-failed/save-bar:block">Save failed</span>
      <SaveBarDiscard>Discard</SaveBarDiscard>
      <SaveBarSave>Save</SaveBarSave>
    </SaveBarBar>
    <SaveBarStatus>
    </SaveBarStatus>
  </SaveBar>
</div>
