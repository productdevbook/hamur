import { Component } from '@angular/core'
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarLink,
  ToolbarSeparator,
} from '@hamur/ui/angular/toolbar/toolbar'

@Component({
  selector: 'ui-toolbar-demo',
  imports: [Toolbar, ToolbarButton, ToolbarGroup, ToolbarLink, ToolbarSeparator],
  template: `
    <div uiToolbar aria-label="Formatting" class="max-w-full overflow-x-auto">
      <div uiToolbarGroup aria-label="Text style">
        <button uiToolbarButton>Bold</button>
        <button uiToolbarButton>Italic</button>
        <button uiToolbarButton>Underline</button>
      </div>
      <div uiToolbarSeparator></div>
      <div uiToolbarGroup aria-label="Alignment">
        <button uiToolbarButton>Left</button>
        <button uiToolbarButton>Center</button>
        <button uiToolbarButton>Right</button>
      </div>
      <div uiToolbarSeparator></div>
      <a uiToolbarLink href="#">Edited 51m ago</a>
    </div>
  `,
})
export default class Example {}
