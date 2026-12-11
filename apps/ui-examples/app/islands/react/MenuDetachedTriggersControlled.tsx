import { useState } from 'react'
import { Menu } from '@hamur/ui-react/menu'

const itemGroups = {
  library: ['Add to library', 'Add to favorites'],
  playback: ['Play', 'Add to queue'],
  share: ['Share', 'Copy link'],
}

const mediaMenu = Menu.createHandle<keyof typeof itemGroups>()

export default function MenuDetachedTriggersControlledExample() {
  const [open, setOpen] = useState(false)
  const [activeTrigger, setActiveTrigger] = useState<string | null>(null)

  const handleOpenChange = (isOpen: boolean, details: Menu.Root.ChangeEventDetails) => {
    setOpen(isOpen)
    if (isOpen) setActiveTrigger(details.trigger?.id ?? null)
  }

  return (
    <>
      <div className="menu-row">
        <Menu.Trigger className="button" handle={mediaMenu} id="menu-trigger-1" payload="library">
          Library
        </Menu.Trigger>
        <Menu.Trigger className="button" handle={mediaMenu} id="menu-trigger-2" payload="playback">
          Playback
        </Menu.Trigger>
        <Menu.Trigger className="button" handle={mediaMenu} id="menu-trigger-3" payload="share">
          Share
        </Menu.Trigger>
        <button
          type="button"
          className="button"
          onClick={() => {
            setActiveTrigger('menu-trigger-2')
            setOpen(true)
          }}
        >
          Open playback (controlled)
        </button>
      </div>
      <Menu.Root
        handle={mediaMenu}
        open={open}
        triggerId={activeTrigger}
        onOpenChange={handleOpenChange}
      >
        {({ payload }) => (
          <Menu.Portal>
            <Menu.Positioner sideOffset={8} align="start">
              <Menu.Popup className="menu">
                {payload &&
                  itemGroups[payload].map((label) => (
                    <Menu.Item key={label} className="menu-item">
                      {label}
                    </Menu.Item>
                  ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        )}
      </Menu.Root>
    </>
  )
}
