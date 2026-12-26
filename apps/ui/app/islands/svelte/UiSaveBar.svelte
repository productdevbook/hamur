<script lang="ts">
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
  <button type="button" class="min-h-9 self-start rounded-md border border-border bg-background px-3 text-sm text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground" onclick={() => dirty = true}>Make a change</button>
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
