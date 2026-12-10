import { h, nextTick } from 'vue'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { registry } from '../../registry.ts'
import { toastCloseClassName } from '../../styles/toast.ts'
import { typeErrors, writeApp } from '../app.ts'
import { mount, unmountAll } from './mount.ts'

// The emitted items, placed as `npx shadcn add` places them, imported through the app's alias
// (`@/` is `dist/app/vue/src`, vitest.vue.config.mts).
const load = (path: string) => import(/* @vite-ignore */ `@/components/ui/${path}`)
const lib = (path: string) => import(/* @vite-ignore */ `@/lib/${path}`)

afterEach(unmountAll)

// Every Vue `registry:ui` item, so the strict type check below covers each emitted file.
const uiItems = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('vue'))
  .map((entry) => entry.name)

describe('emitted Vue items in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeApp('vue', uiItems)
  })

  it('places every item folder and utils at shadcn-vue paths', () => {
    expect(uiItems).toEqual(
      expect.arrayContaining([
        'button',
        'dialog',
        'card',
        'input-group',
        'select',
        'combobox',
        'field',
        'number-field',
        'alert-dialog',
        'menubar',
        'navigation-menu',
        'tabs',
        'scroll-area',
        'toolbar',
        'toast',
        'drawer',
        'input-otp',
        'command',
        'form',
        'sidebar',
      ]),
    )
    expect(written).toContain('src/lib/utils.ts')
    for (const name of uiItems) expect(written).toContain(`src/components/ui/${name}/index.ts`)
    expect(
      written.filter((path) => path.startsWith('src/components/ui/button/')).toSorted(),
    ).toEqual(['src/components/ui/button/Button.vue', 'src/components/ui/button/index.ts'])
  })

  it("type-check with vue-tsc under the strict tsconfig of Vite's vue-ts template", () => {
    expect(typeErrors('vue')).toEqual([])
  }, 120_000)

  it('Button renders with the variant classes of the buttonVariants its index exports', async () => {
    const { Button, buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    const host = mount(() => h(Button, { variant: 'outline', size: 'sm' }, () => 'Save'))
    const button = host.querySelector('button')!
    expect(button.getAttribute('data-slot')).toBe('button')
    expect(button.className).toBe(cn(buttonVariants({ variant: 'outline', size: 'sm' })))
    expect(button.className).toContain('h-8')
  })

  it('Dialog renders its content with the close Button it imports from the button item', async () => {
    const { Dialog, DialogContent, DialogTitle } = await load('dialog')
    mount(() =>
      h(Dialog, { defaultOpen: true }, () =>
        h(DialogContent, null, () => h(DialogTitle, null, () => 'Title')),
      ),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    const popup = document.querySelector('[data-slot="dialog-content"]')!
    expect(popup.hasAttribute('data-open')).toBe(true)
    const close = popup.querySelector('[data-slot="dialog-close"]')!
    expect(close.className).toContain('absolute top-4 right-4')
    expect(close.className).toContain('size-8')
  })

  it('Input Group renders the Input it imports from the input item as its control', async () => {
    const { InputGroup, InputGroupInput } = await load('input-group')
    mount(() => h(InputGroup, null, () => h(InputGroupInput, { placeholder: 'Search' })))
    await nextTick()
    const control = document.querySelector('[data-slot="input-group-control"]')!
    expect(control.tagName).toBe('INPUT')
    expect(control.className).toContain('border-0')
    expect(control.className).toContain('h-9')
  })

  it('Badge renders through useRender with the badgeVariants its index exports', async () => {
    const { Badge, badgeVariants } = await load('badge')
    const { cn } = await lib('utils')
    mount(() => h(Badge, { variant: 'secondary' }, () => 'New'))
    await nextTick()
    const badge = document.querySelector('[data-slot="badge"]')!
    expect(badge.tagName).toBe('SPAN')
    expect(badge.getAttribute('data-variant')).toBe('secondary')
    expect(badge.className).toBe(cn(badgeVariants({ variant: 'secondary' })))
  })

  it('Field renders its label through the Label it imports from the label item', async () => {
    const { Field, FieldLabel } = await load('field')
    const { Input } = await load('input')
    mount(() => h(Field, null, () => [h(FieldLabel, null, () => 'Email'), h(Input)]))
    await nextTick()
    const label = document.querySelector('[data-slot="field-label"]')!
    expect(label.tagName).toBe('LABEL')
    expect(label.getAttribute('for')).toBe(document.querySelector('input')!.id)
    // `leading-none` comes from the label item and is replaced by the field label's `leading-snug`.
    expect(label.className).toContain('font-medium')
    expect(label.className).toContain('leading-snug')
  })

  it('Toggle Group styles its items with the toggleVariants of the toggle item', async () => {
    const { ToggleGroup, ToggleGroupItem } = await load('toggle-group')
    const { toggleVariants } = await load('toggle')
    mount(() => h(ToggleGroup, { size: 'sm' }, () => h(ToggleGroupItem, { value: 'a' }, () => 'A')))
    await nextTick()
    const item = document.querySelector('[data-slot="toggle-group-item"]')!
    expect(item.className).toContain('h-8')
    expect(toggleVariants({ size: 'sm' })).toContain('h-8')
  })

  it('Combobox renders its input in the Input Group it imports from the input-group item', async () => {
    const { Combobox, ComboboxInput } = await load('combobox')
    mount(() => h(Combobox, { items: ['Apple'] }, () => h(ComboboxInput, { placeholder: 'Fruit' })))
    await nextTick()
    const input = document.querySelector('[data-slot="input-group-control"]')!
    expect(input.getAttribute('role')).toBe('combobox')
    expect(document.querySelector('[data-slot="input-group-button"]')!.tagName).toBe('BUTTON')
  })

  it('Alert Dialog renders its cancel as the outline Button it imports from the button item', async () => {
    const { AlertDialog, AlertDialogCancel, AlertDialogContent } = await load('alert-dialog')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    mount(() =>
      h(AlertDialog, { defaultOpen: true }, () =>
        h(AlertDialogContent, null, () => h(AlertDialogCancel, null, () => 'Cancel')),
      ),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    const cancel = document.querySelector('[data-slot="alert-dialog-cancel"]')!
    expect(cancel.tagName).toBe('BUTTON')
    expect(cancel.className).toBe(cn(buttonVariants({ variant: 'outline' })))
  })

  it('Menubar renders its content through the DropdownMenuContent of the dropdown-menu item', async () => {
    const { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } =
      await load('menubar')
    mount(() =>
      h(Menubar, null, () =>
        h(MenubarMenu, { defaultOpen: true }, () => [
          h(MenubarTrigger, null, () => 'File'),
          h(MenubarContent, null, () => h(MenubarItem, null, () => 'New')),
        ]),
      ),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    const content = document.querySelector('[data-slot="menubar-content"]')!
    expect(content.getAttribute('role')).toBe('menu')
    // `max-h-(--available-height)` comes from dropdown-menu's content classes, `min-w-36` from
    // menubar's, merged after them.
    expect(content.className).toContain('max-h-(--available-height)')
    expect(content.className).toContain('min-w-36')
    expect(document.querySelector('[data-slot="menubar-item"]')!.className).toContain('gap-2')
  })

  it('Navigation Menu styles its trigger with the navigationMenuTriggerStyle its index exports', async () => {
    const {
      NavigationMenu,
      NavigationMenuItem,
      NavigationMenuList,
      NavigationMenuTrigger,
      navigationMenuTriggerStyle,
    } = await load('navigation-menu')
    mount(() =>
      h(NavigationMenu, null, () =>
        h(NavigationMenuList, null, () =>
          h(NavigationMenuItem, null, () => h(NavigationMenuTrigger, null, () => 'Docs')),
        ),
      ),
    )
    await nextTick()
    const trigger = document.querySelector('[data-slot="navigation-menu-trigger"]')!
    expect(trigger.className).toContain('h-9')
    expect(navigationMenuTriggerStyle()).toContain('h-9')
  })

  it('Toolbar renders its buttons with the buttonVariants of the button item', async () => {
    const { Toolbar, ToolbarButton } = await load('toolbar')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    mount(() => h(Toolbar, null, () => h(ToolbarButton, null, () => 'Bold')))
    await nextTick()
    const button = document.querySelector('[data-slot="toolbar-button"]')!
    expect(button.className).toBe(cn(buttonVariants({ variant: 'ghost', size: 'sm' })))
    expect(button.className).toContain('h-8')
  })

  it('Scroll Area places its ScrollBar.vue and Tabs re-exports tabsListVariants', async () => {
    expect(written).toContain('src/components/ui/scroll-area/ScrollBar.vue')
    const { Tabs, TabsList, tabsListVariants } = await load('tabs')
    const { cn } = await lib('utils')
    mount(() => h(Tabs, { defaultValue: 'a' }, () => h(TabsList, { variant: 'line' })))
    await nextTick()
    const list = document.querySelector('[data-slot="tabs-list"]')!
    expect(list.className).toBe(cn(tabsListVariants({ variant: 'line' })))
  })

  it('Toast renders its close button as the ghost icon-sm Button of the button item', async () => {
    const { Toaster, createToastManager } = await load('toast')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    const manager = createToastManager()
    mount(() => h(Toaster, { toastManager: manager }))
    await nextTick()
    manager.add({ title: 'Saved' })
    await vi.waitFor(() =>
      expect(document.querySelector('[data-slot="toast-close"]')).not.toBe(null),
    )
    const close = document.querySelector('[data-slot="toast-close"]')!
    expect(close.className).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), toastCloseClassName),
    )
    expect(document.querySelector('[data-slot="toast-title"]')!.textContent).toBe('Saved')
  })

  it('Input OTP places InputOTP.vue and renders an input per slot', async () => {
    expect(written).toContain('src/components/ui/input-otp/InputOTP.vue')
    const { InputOTP, InputOTPGroup, InputOTPSlot } = await load('input-otp')
    mount(() =>
      h(InputOTP, { length: 2 }, () =>
        h(InputOTPGroup, null, () => [h(InputOTPSlot), h(InputOTPSlot)]),
      ),
    )
    await nextTick()
    expect(document.querySelectorAll('input[data-slot="input-otp-slot"]')).toHaveLength(2)
  })

  it('Command renders its input in the Input Group of the input-group item', async () => {
    const { Command, CommandInput } = await load('command')
    mount(() => h(Command, { items: ['Calendar'] }, () => h(CommandInput)))
    await nextTick()
    expect(
      document
        .querySelector('[data-slot="input-group"]')!
        .contains(document.querySelector('[data-slot="command-input"]')),
    ).toBe(true)
  })

  it('Sidebar collapses from its trigger, the Button of the button item, in the emitted files', async () => {
    const { SidebarProvider, Sidebar, SidebarTrigger } = await load('sidebar')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    mount(() =>
      h(SidebarProvider, null, () => [h(Sidebar, { collapsible: 'icon' }), h(SidebarTrigger)]),
    )
    await nextTick()
    const trigger = document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!
    expect(trigger.className).toBe(cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' })))
    const sidebar = document.querySelector('[data-slot="sidebar"]')!
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    trigger.click()
    await nextTick()
    expect(sidebar.getAttribute('data-collapsible')).toBe('icon')
  })

  it('Form shows a FormMessage for the server error of its field, with the label item', async () => {
    const { Form, FormField, FormItem, FormLabel, FormMessage } = await load('form')
    const { Input } = await load('input')
    mount(() =>
      h(Form, { errors: { email: 'Already registered.' } }, () =>
        h(FormField, { name: 'email', render: h(FormItem) }, () => [
          h(FormLabel, null, () => 'Email'),
          h(Input),
          h(FormMessage),
        ]),
      ),
    )
    await nextTick()
    expect(document.querySelector('[data-slot="form-message"]')!.textContent).toBe(
      'Already registered.',
    )
    expect(document.querySelector('label')!.getAttribute('data-slot')).toBe('form-label')
  })
})
