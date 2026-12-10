import { Avatar } from '@hamur/ui-react/avatar'
import { play } from '../play'

// Inline images keep the example off the network; use your own URLs in an app.
const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%232457d6'/%3E%3Ccircle cx='20' cy='16' r='7' fill='white'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0' fill='white'/%3E%3C/svg%3E"
const missing = 'data:text/plain,not-an-image'

export default function AvatarExample() {
  return (
    <div className="stack">
      <div className="row">
        <Avatar.Root className="profile" {...play('Root')}>
          <Avatar.Image
            className="profile-image"
            src={photo}
            alt="Ada Lovelace"
            {...play('Image')}
          />
          <Avatar.Fallback className="profile-fallback" {...play('Fallback')}>
            AL
          </Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root className="profile" {...play('Root')}>
          <Avatar.Image
            className="profile-image"
            src={missing}
            alt="Grace Hopper"
            {...play('Image')}
          />
          <Avatar.Fallback className="profile-fallback" {...play('Fallback')}>
            GH
          </Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root className="profile" {...play('Root')}>
          <Avatar.Fallback className="profile-fallback" delay={600} {...play('Fallback')}>
            KJ
          </Avatar.Fallback>
        </Avatar.Root>
      </div>
      <p className="muted">
        The first image loads, the second fails and shows initials, the third has no image and shows
        its initials after 600 ms.
      </p>
    </div>
  )
}
