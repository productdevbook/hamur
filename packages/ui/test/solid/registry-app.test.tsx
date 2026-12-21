import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { typeErrors, writeApp } from '../app.ts'
import { cleanup, interact, render } from './render.tsx'

// The emitted items, placed as `npx shadcn add` places them, imported through the app's alias
// (`@/` is `dist/app/solid/src`, vitest.solid.config.mts).
const load = (path: string) => import(/* @vite-ignore */ `@/components/ui/${path}`)
const lib = (path: string) => import(/* @vite-ignore */ `@/lib/${path}`)

afterEach(cleanup)

// Every Solid `registry:ui` item, so the strict type check below covers each emitted file.
const uiItems = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('solid'))
  .map((entry) => entry.name)

describe('emitted Solid items in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeApp('solid', uiItems)
  })

  it('places every item and utils at shadcn paths', () => {
    expect(uiItems).toEqual(
      expect.arrayContaining([
        'button',
        'dialog',
        'card',
        'input-group',
        'select',
        'field',
        'number-field',
        'alert-dialog',
        'sheet',
        'popover',
        'tooltip',
        'hover-card',
        'dropdown-menu',
        'context-menu',
        'menubar',
        'navigation-menu',
        'accordion',
        'collapsible',
        'tabs',
        'avatar',
        'progress',
        'meter',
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
    expect(written.toSorted()).toEqual(
      [
        ...uiItems.map((name) => `src/components/ui/${name}.tsx`),
        'src/components/ui/chart-unovis.client.ts',
        'src/lib/utils.ts',
      ].toSorted(),
    )
  })

  it("type-check under the strict tsconfig of Vite's solid-ts template", () => {
    expect(typeErrors('solid')).toEqual([])
  }, 60_000)

  it('Button renders with the variant classes of the buttonVariants it exports', async () => {
    const { Button, buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    const container = await render(() => (
      <Button variant="outline" size="sm">
        Save
      </Button>
    ))
    const button = container.querySelector('button')!
    expect(button.getAttribute('data-slot')).toBe('button')
    expect(button.className).toBe(cn(buttonVariants({ variant: 'outline', size: 'sm' })))
    expect(button.className).toContain('h-8')
  })

  it('Dialog renders its content with the close Button it imports from the button item', async () => {
    const { Dialog, DialogContent, DialogTitle } = await load('dialog')
    await render(() => (
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
        </DialogContent>
      </Dialog>
    ))
    const popup = document.querySelector('[data-slot="dialog-content"]')!
    expect(popup.hasAttribute('data-open')).toBe(true)
    const close = popup.querySelector('[data-slot="dialog-close"]')!
    expect(close.className).toContain('absolute top-4 right-4')
    expect(close.className).toContain('size-8')
  })

  it('Input Group renders the Input it imports from the input item as its control', async () => {
    const { InputGroup, InputGroupInput } = await load('input-group')
    await render(() => (
      <InputGroup>
        <InputGroupInput placeholder="Search" />
      </InputGroup>
    ))
    const control = document.querySelector('[data-slot="input-group-control"]')!
    expect(control.tagName).toBe('INPUT')
    expect(control.className).toContain('border-0')
    expect(control.className).toContain('h-9')
  })

  it('Badge renders through the useRender of @hamur/ui-solid in the app', async () => {
    const { Badge } = await load('badge')
    await render(() => <Badge variant="secondary">New</Badge>)
    const badge = document.querySelector('[data-slot="badge"]')!
    expect(badge.tagName).toBe('SPAN')
    expect(badge.getAttribute('data-variant')).toBe('secondary')
    expect(badge.className).toContain('bg-secondary')
  })

  it('Field renders its label through the Label it imports from the label item', async () => {
    const { Field, FieldLabel } = await load('field')
    const { Input } = await load('input')
    await render(() => (
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
      </Field>
    ))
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
    await render(() => (
      <ToggleGroup size="sm">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
      </ToggleGroup>
    ))
    const item = document.querySelector('[data-slot="toggle-group-item"]')!
    expect(item.className).toContain('h-8')
    expect(toggleVariants({ size: 'sm' })).toContain('h-8')
  })

  it('Menubar opens its menus with the content classes of the dropdown-menu item', async () => {
    const { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } =
      await load('menubar')
    await render(() => (
      <Menubar>
        <MenubarMenu defaultOpen>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>New Tab</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    ))
    const content = document.querySelector('[data-slot="menubar-content"]')!
    expect(content.hasAttribute('data-open')).toBe(true)
    // `max-h-(--available-height)` is dropdown-menu's; `min-w-36` replaces its `min-w-32`.
    expect(content.className).toContain('max-h-(--available-height)')
    expect(content.className).toContain('min-w-36')
    expect(content.className).not.toContain('min-w-32')
  })

  it('Alert Dialog and Sheet render their buttons with the Button of the button item', async () => {
    const { AlertDialog, AlertDialogCancel, AlertDialogContent } = await load('alert-dialog')
    const { Sheet, SheetContent } = await load('sheet')
    await render(() => (
      <>
        <AlertDialog defaultOpen>
          <AlertDialogContent>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
        <Sheet defaultOpen>
          <SheetContent />
        </Sheet>
      </>
    ))
    const cancel = document.querySelector('[data-slot="alert-dialog-cancel"]')!
    expect(cancel.className).toContain('border-border')
    const close = document.querySelector('[data-slot="sheet-content"] > [data-slot="sheet-close"]')!
    expect(close.className).toContain('size-8')
  })

  it('Toolbar renders its buttons with the buttonVariants of the button item', async () => {
    const { Toolbar, ToolbarButton } = await load('toolbar')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    await render(() => (
      <Toolbar>
        <ToolbarButton>Bold</ToolbarButton>
      </Toolbar>
    ))
    const button = document.querySelector('[data-slot="toolbar-button"]')!
    expect(button.className).toBe(cn(buttonVariants({ variant: 'ghost', size: 'sm' })))
    expect(button.className).toContain('h-8')
  })

  it('Toast renders its close and action buttons with the Button of the button item', async () => {
    const { Toaster, createToastManager } = await load('toast')
    const manager = createToastManager()
    await render(() => <Toaster toastManager={manager} />)
    await interact(() => manager.add({ title: 'Saved', actionProps: { children: 'Undo' } }))
    const close = document.querySelector('[data-slot="toast-close"]')!
    expect(close.getAttribute('aria-label')).toBe('Close toast')
    expect(close.className).toContain('size-8')
    expect(document.querySelector('[data-slot="toast-action"]')!.className).toContain(
      'border-border',
    )
  })

  it('Command renders its input in the Input Group of the input-group item', async () => {
    const { Command, CommandInput, CommandItem, CommandList } = await load('command')
    await render(() => (
      <Command items={['Calendar']}>
        <CommandInput />
        <CommandList>
          {(item: string) => <CommandItem value={item}>{item}</CommandItem>}
        </CommandList>
      </Command>
    ))
    const group = document.querySelector('[data-slot="input-group"]')!
    expect(group.contains(document.querySelector('[data-slot="command-input"]'))).toBe(true)
    expect(group.className).toContain('h-8!')
    const item = document.querySelector('[data-slot="command-item"]')!
    expect(item.hasAttribute('data-highlighted')).toBe(true)
  })

  it('Sidebar collapses from its trigger, the Button of the button item, in the emitted files', async () => {
    const { SidebarProvider, Sidebar, SidebarTrigger } = await load('sidebar')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    await render(() => (
      <SidebarProvider collapsible="icon">
        <Sidebar />
        <SidebarTrigger />
      </SidebarProvider>
    ))
    const trigger = document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!
    expect(trigger.className).toBe(cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' })))
    const sidebar = document.querySelector('[data-slot="sidebar-panel"]')!
    expect(sidebar.hasAttribute('data-collapsed')).toBe(false)
    await interact(() => trigger.click())
    expect(sidebar.getAttribute('data-collapsed')).toBe('rail')
  })

  it('Form shows a FormMessage for the server error of its field, with the label item', async () => {
    const { Form, FormField, FormItem, FormLabel, FormMessage } = await load('form')
    const { Input } = await load('input')
    await render(() => (
      <Form errors={{ email: 'Already registered.' }}>
        <FormField name="email" render={(itemProps: object) => <FormItem {...itemProps} />}>
          <FormLabel>Email</FormLabel>
          <Input />
          <FormMessage />
        </FormField>
      </Form>
    ))
    expect(document.querySelector('[data-slot="form-message"]')!.textContent).toBe(
      'Already registered.',
    )
    expect(document.querySelector('label')!.getAttribute('data-slot')).toBe('form-label')
  })
})
