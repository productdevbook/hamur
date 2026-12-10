# Navigation Menu

A site's top navigation, whose items open panels of links.

## Usage

`NavigationMenu` holds `NavigationMenuList`, and the list a `NavigationMenuItem` per entry. An item with a panel has `NavigationMenuTrigger` and `NavigationMenuContent`; an item that is only a link has a `NavigationMenuLink`, and `navigationMenuTriggerStyle()` gives that link the trigger's look. `NavigationMenu` renders the positioner and viewport for the panels itself, and its `align` (`start` by default) places them. Moving between triggers, the panels' size animation and the links' roles come from the headless [Navigation Menu](/docs/navigation-menu).

## Examples

| Example | Shows                                                |
| ------- | ---------------------------------------------------- |
| Default | Two triggers with panels of links, and a plain link. |
