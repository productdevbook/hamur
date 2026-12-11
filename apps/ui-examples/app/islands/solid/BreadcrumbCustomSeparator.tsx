import { Breadcrumb } from '@hamur/ui-solid/breadcrumb'
import { play } from './_play'

function ChevronIcon() {
  return (
    <svg class="breadcrumb-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" />
    </svg>
  )
}

export default function BreadcrumbCustomSeparatorExample() {
  return (
    <Breadcrumb.Root {...play('Root')}>
      <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#home" {...play('Link')}>
            Home
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#settings" {...play('Link')}>
            Settings
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#account" {...play('Link')}>
            Account
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')}>
          <ChevronIcon />
        </Breadcrumb.Separator>
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Page class="breadcrumb-page" {...play('Page')}>
            Security
          </Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}
