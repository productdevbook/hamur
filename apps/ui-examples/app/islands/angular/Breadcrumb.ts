import { Component } from '@angular/core'
import { Breadcrumb } from '@hamur/ui-angular/breadcrumb'

@Component({
  selector: 'breadcrumb-example',
  imports: [Breadcrumb],
  template: `
    <nav hamurBreadcrumbRoot>
      <ol hamurBreadcrumbList class="breadcrumb-list">
        <li hamurBreadcrumbItem class="breadcrumb-item">
          <a hamurBreadcrumbLink class="breadcrumb-link" href="#home">Home</a>
        </li>
        <li hamurBreadcrumbSeparator class="breadcrumb-separator"></li>
        <li hamurBreadcrumbItem class="breadcrumb-item">
          <a hamurBreadcrumbLink class="breadcrumb-link" href="#components">Components</a>
        </li>
        <li hamurBreadcrumbSeparator class="breadcrumb-separator"></li>
        <li hamurBreadcrumbItem class="breadcrumb-item">
          <a hamurBreadcrumbLink class="breadcrumb-link" href="#navigation">Navigation</a>
        </li>
        <li hamurBreadcrumbSeparator class="breadcrumb-separator"></li>
        <li hamurBreadcrumbItem class="breadcrumb-item">
          <span hamurBreadcrumbPage class="breadcrumb-page">Breadcrumb</span>
        </li>
      </ol>
    </nav>
  `,
})
export default class Example {}
