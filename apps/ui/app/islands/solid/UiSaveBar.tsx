import { Button } from '@hamur/ui/solid/button'
import { createSignal } from 'solid-js'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '@hamur/ui/solid/save-bar'

export default function SaveBarDemo() {
  const [dirty, setDirty] = createSignal(true)
  function finish() {
    setDirty(false)
  }
  return (
    <div class="flex w-full max-w-md flex-col gap-3">
      <Button
        type="button"
        class="self-start"
        variant="outline"
        size="sm"
        onClick={() => setDirty(true)}
      >
        Make a change
      </Button>
      <SaveBar dirty={dirty()} guard={false} saveAction={finish} onDiscard={finish}>
        <SaveBarBar>
          <span class="me-auto group-data-pending/save-bar:hidden group-data-failed/save-bar:hidden">
            Unsaved changes
          </span>
          <span class="me-auto hidden group-data-pending/save-bar:block">Saving…</span>
          <span class="me-auto hidden group-data-failed/save-bar:block">Save failed</span>
          <SaveBarDiscard>Discard</SaveBarDiscard>
          <SaveBarSave>Save</SaveBarSave>
        </SaveBarBar>
        <SaveBarStatus></SaveBarStatus>
      </SaveBar>
    </div>
  )
}
