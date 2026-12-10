import { Breadcrumb } from '@hamur/ui-react/breadcrumb'
import { play } from '../play'

function ChevronIcon() {
  return (
    <svg className="breadcrumb-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export default function BreadcrumbCustomSeparatorExample() {
  return (
    <Breadcrumb.Root {...play('Root')}>
      <Breadcrumb.List className="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#home" {...play('Link')}>
            Home
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#settings" {...play('Link')}>
            Settings
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#account" {...play('Link')}>
            Account
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Page className="breadcrumb-page" {...play('Page')}>
            Security
          </Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}
