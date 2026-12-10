import { Fragment } from 'react'
import { Menu } from '@hamur/ui-react/menu'

const menus = {
  library: {
    heading: 'Library',
    groups: [
      ['Add to library', 'Add to favorites'],
      ['Create playlist', 'Create station'],
    ],
  },
  playback: {
    heading: 'Playback',
    groups: [
      ['Play now', 'Add to queue'],
      ['Play next', 'Play last', 'Sleep timer'],
    ],
  },
  share: {
    heading: 'Share',
    groups: [
      ['Copy link', 'Copy embed code'],
      ['Share to contacts', 'Share to social'],
    ],
  },
}

const mediaMenu = Menu.createHandle<keyof typeof menus>()

export default function MenuDetachedTriggersFullExample() {
  return (
    <div className="menu-row">
      <Menu.Trigger className="button" handle={mediaMenu} payload="library">
        Library
      </Menu.Trigger>
      <Menu.Trigger className="button" handle={mediaMenu} payload="playback">
        Playback
      </Menu.Trigger>
      <Menu.Trigger className="button" handle={mediaMenu} payload="share">
        Share
      </Menu.Trigger>
      <Menu.Root handle={mediaMenu} modal={false}>
        {({ payload }) => (
          <Menu.Portal>
            <Menu.Positioner className="menu-morph-positioner" sideOffset={8} align="start">
              <Menu.Popup className="menu menu-morph">
                <Menu.Viewport className="menu-viewport">
                  {payload &&
                    menus[payload].groups.map((group, index) => (
                      <Fragment key={index}>
                        <Menu.Group>
                          {index === 0 && (
                            <Menu.GroupLabel className="menu-label">
                              {menus[payload].heading}
                            </Menu.GroupLabel>
                          )}
                          {group.map((item) => (
                            <Menu.Item key={item} className="menu-item">
                              {item}
                            </Menu.Item>
                          ))}
                        </Menu.Group>
                        {index < menus[payload].groups.length - 1 && (
                          <Menu.Separator className="menu-separator" />
                        )}
                      </Fragment>
                    ))}
                </Menu.Viewport>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        )}
      </Menu.Root>
    </div>
  )
}
