import { Popover } from '@hamur/ui-react/popover'

const demoPopover = Popover.createHandle<string>()

// An inline image keeps the example off the network; use your own URL in an app.
const avatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%232457d6'/%3E%3Ccircle cx='24' cy='19' r='8' fill='white'/%3E%3Cpath d='M8 48a16 16 0 0 1 32 0' fill='white'/%3E%3C/svg%3E"

export default function PopoverDetachedTriggersFullExample() {
  return (
    <div className="row">
      <Popover.Trigger className="button" handle={demoPopover} payload="notifications">
        Notifications
      </Popover.Trigger>

      <Popover.Trigger className="button" handle={demoPopover} payload="activity">
        Activity
      </Popover.Trigger>

      <Popover.Trigger className="button" handle={demoPopover} payload="profile">
        Profile
      </Popover.Trigger>

      <Popover.Root handle={demoPopover}>
        {({ payload }) => (
          <Popover.Portal>
            <Popover.Positioner sideOffset={8} className="popup-morph-positioner">
              <Popover.Popup className="popover popup-morph">
                <Popover.Arrow className="arrow" />

                <Popover.Viewport className="popup-morph-viewport">
                  {payload === 'notifications' && <NotificationsPanel />}
                  {payload === 'activity' && <ActivityPanel />}
                  {payload === 'profile' && <ProfilePanel />}
                </Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        )}
      </Popover.Root>
    </div>
  )
}

function NotificationsPanel() {
  return (
    <div className="popover-panel">
      <Popover.Title className="popover-title">Notifications</Popover.Title>
      <Popover.Description className="muted">You are all caught up. Good job!</Popover.Description>
    </div>
  )
}

function ProfilePanel() {
  return (
    <div className="popover-profile">
      <Popover.Title className="popover-title">Jason Eventon</Popover.Title>
      <img src={avatar} width="48" height="48" alt="" className="popover-profile-avatar" />
      <span className="muted">Pro plan</span>
      <div className="popover-profile-actions">
        <a href="#top">Profile settings</a>
        <a href="#top">Log out</a>
      </div>
    </div>
  )
}

function ActivityPanel() {
  return (
    <div className="popover-panel">
      <Popover.Title className="popover-title">Activity</Popover.Title>
      <Popover.Description className="muted">
        Nothing interesting happened recently.
      </Popover.Description>
    </div>
  )
}
