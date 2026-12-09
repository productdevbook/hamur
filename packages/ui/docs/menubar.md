# Menubar

A row of menus, as a desktop application has at the top of its window.

## Usage

`Menubar` holds a `MenubarMenu` per menu, each with `MenubarTrigger` and `MenubarContent`. The content takes the same items as a Dropdown Menu, with the `Menubar` prefix: `MenubarItem`, `MenubarCheckboxItem`, `MenubarRadioGroup` and `MenubarRadioItem`, `MenubarGroup`, `MenubarLabel`, `MenubarSeparator`, `MenubarShortcut` and `MenubarSub` with its trigger and content. In Angular the template writes `uiMenubarPortal` around each content. Moving between menus with the arrow keys, and opening the next one on hover once a menu is open, come from the headless [Menubar](/docs/menubar).

## Examples

| Example | Shows                                                                    |
| ------- | ------------------------------------------------------------------------ |
| Default | File, Edit, View and Profiles menus with shortcuts, submenus and checks. |
