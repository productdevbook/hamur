import { useState } from 'react'
import {
  SaveBar,
  SaveBarBar,
  SaveBarStatus,
  SaveBarSave,
  SaveBarDiscard,
} from '@hamur/ui/react/save-bar'

export default function SaveBarDemo() {
  const [dirty, setDirty] = useState(true)
  function finish() {
    setDirty(false)
  }
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <button
        type="button"
        className="min-h-9 self-start rounded-md border border-border bg-background px-3 text-sm text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground"
        onClick={() => setDirty(true)}
      >
        Make a change
      </button>
      <SaveBar dirty={dirty} guard={false} saveAction={finish} onDiscard={finish}>
        <SaveBarBar>
          <span className="me-auto group-data-pending/save-bar:hidden group-data-failed/save-bar:hidden">
            Unsaved changes
          </span>
          <span className="me-auto hidden group-data-pending/save-bar:block">Saving…</span>
          <span className="me-auto hidden group-data-failed/save-bar:block">Save failed</span>
          <SaveBarDiscard>Discard</SaveBarDiscard>
          <SaveBarSave>Save</SaveBarSave>
        </SaveBarBar>
        <SaveBarStatus></SaveBarStatus>
      </SaveBar>
    </div>
  )
}
