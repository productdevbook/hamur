import { Button } from '@hamur/ui/react/button'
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
      <Button
        type="button"
        className="self-start"
        variant="outline"
        size="sm"
        onClick={() => setDirty(true)}
      >
        Make a change
      </Button>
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
