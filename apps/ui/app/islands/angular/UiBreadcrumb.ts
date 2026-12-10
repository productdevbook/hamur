import { Component } from '@angular/core'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@hamur/ui/angular/breadcrumb/breadcrumb'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'

@Component({
  selector: 'ui-breadcrumb-demo',
  imports: [
    Breadcrumb,
    BreadcrumbEllipsis,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuTrigger,
  ],
  template: `
    <nav uiBreadcrumb>
      <ol uiBreadcrumbList>
        <li uiBreadcrumbItem>
          <a uiBreadcrumbLink href="#">Home</a>
        </li>
        <li uiBreadcrumbSeparator></li>
        <li uiBreadcrumbItem>
          <ng-container uiDropdownMenu>
            <button uiDropdownMenuTrigger class="flex items-center gap-1" aria-label="Toggle menu">
              <span uiBreadcrumbEllipsis class="size-4"></span>
            </button>
            <ng-template uiDropdownMenuPortal>
              <div uiDropdownMenuContent align="start">
                <div uiDropdownMenuGroup>
                  <div uiDropdownMenuItem>Documentation</div>
                  <div uiDropdownMenuItem>Themes</div>
                  <div uiDropdownMenuItem>GitHub</div>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </li>
        <li uiBreadcrumbSeparator></li>
        <li uiBreadcrumbItem>
          <a uiBreadcrumbLink href="#">Components</a>
        </li>
        <li uiBreadcrumbSeparator></li>
        <li uiBreadcrumbItem>
          <span uiBreadcrumbPage>Breadcrumb</span>
        </li>
      </ol>
    </nav>
  `,
})
export default class Example {}
