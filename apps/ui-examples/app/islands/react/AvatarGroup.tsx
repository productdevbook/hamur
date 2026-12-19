import { Avatar } from '@hamur/ui-react/avatar'
import { play } from './_play'

const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%232457d6'/%3E%3Ccircle cx='20' cy='16' r='7' fill='white'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0' fill='white'/%3E%3C/svg%3E"

export default function AvatarGroupExample() {
  return (
    <div className="stack">
      <div className="profile-group" role="group" aria-label="Project members">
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
          <Avatar.Fallback className="profile-fallback" {...play('Fallback')}>
            GH
          </Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root className="profile" {...play('Root')}>
          <Avatar.Fallback className="profile-fallback" {...play('Fallback')}>
            KJ
          </Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root className="profile" {...play('Root')}>
          <Avatar.Fallback className="profile-fallback" {...play('Fallback')}>
            +2
          </Avatar.Fallback>
        </Avatar.Root>
      </div>
      <p className="muted">
        Ada, Grace and Katherine edit this project; two more members can view it.
      </p>
    </div>
  )
}
