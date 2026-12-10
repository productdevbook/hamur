import { Breadcrumb } from '@hamur/ui-react/breadcrumb'
import { play } from './_play'

export default function BreadcrumbExample() {
  return (
    <Breadcrumb.Root {...play('Root')}>
      <Breadcrumb.List className="breadcrumb-list" {...play('List')}>
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#home" {...play('Link')}>
            Home
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#components" {...play('Link')}>
            Components
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link className="breadcrumb-link" href="#navigation" {...play('Link')}>
            Navigation
          </Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator className="breadcrumb-separator" {...play('Separator')} />
        <Breadcrumb.Item className="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Page className="breadcrumb-page" {...play('Page')}>
            Breadcrumb
          </Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  )
}
