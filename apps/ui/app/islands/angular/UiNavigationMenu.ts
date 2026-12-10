import { Component } from '@angular/core'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@hamur/ui/angular/navigation-menu/navigation-menu'

const gettingStarted = [
  {
    title: 'Introduction',
    href: '#',
    description: 'Re-usable components built with Base UI and Tailwind CSS.',
  },
  {
    title: 'Installation',
    href: '#',
    description: 'How to install dependencies and structure your app.',
  },
  { title: 'Typography', href: '#', description: 'Styles for headings, paragraphs, lists...etc' },
]

const components: { title: string; href: string; description: string }[] = [
  {
    title: 'Alert Dialog',
    href: '#',
    description:
      'A modal dialog that interrupts the user with important content and expects a response.',
  },
  {
    title: 'Hover Card',
    href: '#',
    description: 'For sighted users to preview content available behind a link.',
  },
  {
    title: 'Progress',
    href: '#',
    description:
      'Displays an indicator showing the completion progress of a task, typically displayed as a progress bar.',
  },
  {
    title: 'Scroll-area',
    href: '#',
    description: 'Visually or semantically separates content.',
  },
  {
    title: 'Tabs',
    href: '#',
    description:
      'A set of layered sections of content—known as tab panels—that are displayed one at a time.',
  },
  {
    title: 'Tooltip',
    href: '#',
    description:
      'A popup that displays information related to an element when the element receives keyboard focus or the mouse hovers over it.',
  },
]

@Component({
  selector: 'ui-navigation-menu-demo',
  imports: [
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
  ],
  template: `
    <nav uiNavigationMenu>
      <ul uiNavigationMenuList>
        <li uiNavigationMenuItem>
          <button uiNavigationMenuTrigger>Getting started</button>
          <div uiNavigationMenuContent>
            <ul class="w-96">
              @for (item of gettingStarted; track item.title) {
                <li>
                  <a uiNavigationMenuLink [href]="item.href">
                    <div class="flex flex-col gap-1 text-sm">
                      <div class="leading-none font-medium">{{ item.title }}</div>
                      <div class="line-clamp-2 text-muted-foreground">{{ item.description }}</div>
                    </div>
                  </a>
                </li>
              }
            </ul>
          </div>
        </li>
        <li uiNavigationMenuItem class="hidden md:flex">
          <button uiNavigationMenuTrigger>Components</button>
          <div uiNavigationMenuContent>
            <ul class="grid w-[400px] gap-2 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
              @for (item of components; track item.title) {
                <li>
                  <a uiNavigationMenuLink [href]="item.href">
                    <div class="flex flex-col gap-1 text-sm">
                      <div class="leading-none font-medium">{{ item.title }}</div>
                      <div class="line-clamp-2 text-muted-foreground">{{ item.description }}</div>
                    </div>
                  </a>
                </li>
              }
            </ul>
          </div>
        </li>
        <li uiNavigationMenuItem>
          <a uiNavigationMenuLink href="#" [class]="triggerStyle">Docs</a>
        </li>
      </ul>
    </nav>
  `,
})
export default class Example {
  readonly triggerStyle = navigationMenuTriggerStyle()
  readonly gettingStarted = gettingStarted
  readonly components = components
}
