import { VisuallyHidden } from '@hamur/ui-react/visually-hidden'
import { play } from '../play'

export default function VisuallyHiddenExample() {
  return (
    <div className="stack vh-frame">
      <div className="vh-row">
        <button type="button" className="icon-button">
          <svg className="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <VisuallyHidden {...play('VisuallyHidden')}>Search</VisuallyHidden>
        </button>
        <button type="button" className="icon-button">
          <svg className="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 5h12M2 11h12" />
            <circle cx="5" cy="5" r="1.6" />
            <circle cx="11" cy="11" r="1.6" />
          </svg>
          <VisuallyHidden {...play('VisuallyHidden')}>Settings</VisuallyHidden>
        </button>
        <button type="button" className="icon-button">
          <svg className="vh-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" />
          </svg>
          <VisuallyHidden {...play('VisuallyHidden')}>Delete</VisuallyHidden>
        </button>
      </div>
      <p className="muted">Each button shows an icon; a screen reader reads its hidden name.</p>
    </div>
  )
}
