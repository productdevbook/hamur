# Drawer

A panel that slides in from an edge of the screen and can be swiped away.

## Usage

`Drawer` holds `DrawerTrigger` and `DrawerContent`; put `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerFooter` and `DrawerClose` inside the content. `swipeDirection` (`down` by default) picks the edge, `snapPoints` gives it stops, and `showSwipeHandle` draws the handle. Swiping, snap points and focus come from the headless [Drawer](/docs/drawer).

Place `<DrawerSwipeArea />` beside `DrawerTrigger` inside `Drawer` to open the drawer from its edge.

## Examples

| Example | Shows                        |
| ------- | ---------------------------- |
| Default | A bottom drawer with a form. |

## Notes

Differences from shadcn's: none in the names, since shadcn's Base UI style already uses Base UI's Drawer. Against shadcn's vaul-based drawer, the props are Base UI's: `swipeDirection` in place of vaul's `direction`, `snapPoints` with Base UI's values, and no `shouldScaleBackground` (Base UI's `Drawer.Indent` and `Drawer.IndentBackground` do that job).
