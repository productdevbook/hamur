<script lang="ts">
  import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuIndicator,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
  } from '../../../svelte/navigation-menu'
</script>

<NavigationMenu class="mt-7">
  <NavigationMenuList class="mt-7">
    <NavigationMenuItem value="start" class="mt-7">
      <NavigationMenuTrigger class="mt-7">
        Getting started
        <NavigationMenuIndicator class="mt-7" />
      </NavigationMenuTrigger>
      <NavigationMenuContent class="mt-7">
        <NavigationMenuLink href="#intro" class="mt-7">Introduction</NavigationMenuLink>
      </NavigationMenuContent>
    </NavigationMenuItem>
    <NavigationMenuItem>
      <NavigationMenuLink href="#docs" active class={navigationMenuTriggerStyle()}>
        Docs
      </NavigationMenuLink>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>
