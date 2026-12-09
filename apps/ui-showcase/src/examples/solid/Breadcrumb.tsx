import { Breadcrumb } from '@hamur/ui-solid/breadcrumb'
import { play } from '../play'

export default function BreadcrumbExample() {
  return (
    <Breadcrumb.Root {...play('Root')}>
      <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#home" {...play('Link')}>
            Home
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#components" {...play('Link')}>
            Components
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link class="breadcrumb-link" href="#navigation" {...play('Link')}>
            Navigation
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Page class="breadcrumb-page" {...play('Page')}>
            Breadcrumb
          </Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}
