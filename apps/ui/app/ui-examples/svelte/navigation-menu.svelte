<script lang="ts">
  import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
  } from '#lib/components/ui/navigation-menu/index.js'

  const start = [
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
</script>

{#snippet listItem(item: { title: string; href: string; description: string })}
  <li>
    <NavigationMenuLink href={item.href}>
      <div class="flex flex-col gap-1 text-sm">
        <div class="leading-none font-medium">{item.title}</div>
        <div class="line-clamp-2 text-muted-foreground">{item.description}</div>
      </div>
    </NavigationMenuLink>
  </li>
{/snippet}

<NavigationMenu>
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuTrigger>Getting started</NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul class="w-96">
          {#each start as item (item.title)}
            {@render listItem(item)}
          {/each}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
    <NavigationMenuItem class="hidden md:flex">
      <NavigationMenuTrigger>Components</NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul class="grid w-[400px] gap-2 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
          {#each components as item (item.title)}
            {@render listItem(item)}
          {/each}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
    <NavigationMenuItem>
      <NavigationMenuLink href="#" class={navigationMenuTriggerStyle()}>Docs</NavigationMenuLink>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>
