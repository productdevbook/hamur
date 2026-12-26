import { Component } from '@angular/core'
import {
  TableOfContents,
  TableOfContentsList,
  TableOfContentsItem,
  TableOfContentsLink,
} from '@hamur/ui/angular/table-of-contents/table-of-contents'

@Component({
  selector: 'ui-table-of-contents-demo',
  imports: [TableOfContents, TableOfContentsList, TableOfContentsItem, TableOfContentsLink],
  template: `
    <nav
      uiTableOfContents
      class="w-xs max-w-full"
      aria-label="On this page"
      defaultValue="installation"
    >
      <ul uiTableOfContentsList>
        <li uiTableOfContentsItem>
          <a uiTableOfContentsLink href="#installation">Installation</a>
          <ul uiTableOfContentsList>
            <li uiTableOfContentsItem>
              <a uiTableOfContentsLink href="#usage">Usage</a>
            </li>
          </ul>
        </li>
        <li uiTableOfContentsItem>
          <a uiTableOfContentsLink href="#files">Source files</a>
        </li>
      </ul>
    </nav>
  `,
})
export default class Example {}
