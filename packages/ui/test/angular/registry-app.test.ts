import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { angularTypeErrors, angularUiItems, writeAngularApp } from './app.ts'
import { flush, render, unmountAll } from './render.ts'

// The emitted items, placed as `npx shadcn add` places them, imported through the app's alias
// (`@/` is `dist/app/angular/src`, vitest.angular.config.mts).
const load = (path: string) => import(/* @vite-ignore */ `@/components/ui/${path}`)
const lib = (path: string) => import(/* @vite-ignore */ `@/lib/${path}`)

afterEach(unmountAll)

/**
 * A host component compiled just in time. The parts are imported at run time, which `ngc` (the
 * check of `bun run check`) cannot read from a decorator, so `Component` is called directly.
 */
function jit(imports: Type<unknown>[], template: string): Type<object> {
  return Component({ imports, template })(class {}) as Type<object>
}

describe('emitted Angular items in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeAngularApp(angularUiItems())
  })

  it('places every item and utils at components/ui/<name>/<name>.ts', () => {
    expect(angularUiItems()).toHaveLength(134)
    expect(written.toSorted()).toEqual(
      [
        ...angularUiItems().map((name) => `src/components/ui/${name}/${name}.ts`),
        'src/components/ui/chart/chart-unovis.client.ts',
        'src/lib/utils.ts',
      ].toSorted(),
    )
  })

  it("type-check with ngc under the strict tsconfig of the Angular CLI's new app", () => {
    expect(angularTypeErrors()).toEqual([])
  }, 120_000)

  it('Button renders with the variant classes of the buttonVariants its file exports', async () => {
    const { Button, buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    const Host = jit([Button], `<button uiButton [variant]="'outline'" [size]="'sm'">Save</button>`)
    const { host } = await render(Host)
    const button = host.querySelector('button')!
    expect(button.getAttribute('data-slot')).toBe('button')
    expect([...button.classList].toSorted()).toEqual(
      cn(buttonVariants({ variant: 'outline', size: 'sm' }))
        .split(' ')
        .toSorted(),
    )
    expect(button.className).toContain('h-8')
  })

  it('Dialog renders its content with the close Button it imports from the button item', async () => {
    const dialog = await load('dialog/dialog')
    const Host = jit(
      [dialog.Dialog, dialog.DialogPortal, dialog.DialogContent, dialog.DialogTitle],
      `<ng-container uiDialog defaultOpen>
        <ng-template uiDialogPortal>
          <div uiDialogContent><h2 uiDialogTitle>Title</h2></div>
        </ng-template>
      </ng-container>`,
    )
    await render(Host)
    const popup = await vi.waitFor(async () => {
      await flush()
      const element = document.querySelector('[data-slot="dialog-content"]')
      expect(element).not.toBeNull()
      return element!
    })
    expect(popup.hasAttribute('data-open')).toBe(true)
    const close = popup.querySelector('[data-slot="dialog-close"]')!
    expect(close.classList).toContain('absolute')
    expect(close.classList).toContain('top-4')
    expect(close.classList).toContain('size-8')
  })

  it('Pagination links are styled by the buttonVariants of the button item', async () => {
    const { PaginationLink, PaginationNext } = await load('pagination/pagination')
    const { buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    const Host = jit(
      [PaginationLink, PaginationNext],
      `<a uiPaginationLink href="#1" [isActive]="true">1</a><a uiPaginationNext href="#2"></a>`,
    )
    const { host } = await render(Host)
    const [link, next] = host.querySelectorAll('a')
    expect([...link.classList].toSorted()).toEqual(
      cn(buttonVariants({ variant: 'outline', size: 'icon' }))
        .split(' ')
        .toSorted(),
    )
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(next.getAttribute('aria-label')).toBe('Go to next page')
  })

  it('Item and Button Group separators extend the Separator item', async () => {
    const { ItemSeparator } = await load('item/item')
    const { ButtonGroupSeparator } = await load('button-group/button-group')
    const Host = jit(
      [ItemSeparator, ButtonGroupSeparator],
      `<div uiItemSeparator></div><div uiButtonGroupSeparator></div>`,
    )
    const { host } = await render(Host)
    const item = host.querySelector('[data-slot="item-separator"]')!
    const group = host.querySelector('[data-slot="button-group-separator"]')!
    expect(item.getAttribute('data-orientation')).toBe('horizontal')
    expect(group.getAttribute('data-orientation')).toBe('vertical')
    expect(item.classList).toContain('bg-border')
    expect(group.classList).toContain('bg-input')
    expect(group.classList).not.toContain('bg-border')
  })

  it('Input Group composes the Input, Textarea and Button items', async () => {
    const { InputGroup, InputGroupInput, InputGroupTextarea, InputGroupButton } =
      await load('input-group/input-group')
    const Host = jit(
      [InputGroup, InputGroupInput, InputGroupTextarea, InputGroupButton],
      `<div uiInputGroup>
        <input uiInputGroupInput disabled />
        <textarea uiInputGroupTextarea></textarea>
        <button uiInputGroupButton>Go</button>
      </div>`,
    )
    const { host } = await render(Host)
    const [input, textarea] = host.querySelectorAll('[data-slot="input-group-control"]')
    expect(input.tagName).toBe('INPUT')
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(input.classList).toContain('border-0')
    expect(input.classList).not.toContain('border')
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(host.querySelector('[data-slot="button"]')!.getAttribute('data-size')).toBe('xs')
  })

  it('Toggle Group items extend the Toggle item and take the toggleVariants it exports', async () => {
    const { ToggleGroup, ToggleGroupItem } = await load('toggle-group/toggle-group')
    const { toggleVariants } = await load('toggle/toggle')
    const Host = jit(
      [ToggleGroup, ToggleGroupItem],
      `<div uiToggleGroup [variant]="'outline'"><button uiToggleGroupItem value="a"></button></div>`,
    )
    const { host } = await render(Host)
    const item = host.querySelector('[data-slot="toggle-group-item"]')!
    for (const name of toggleVariants({ variant: 'outline' }).split(' ')) {
      expect(item.classList).toContain(name)
    }
    expect(item.getAttribute('aria-pressed')).toBe('false')
  })

  it('Field composes the Label and Separator items', async () => {
    const { Field, FieldLabel, FieldSeparator } = await load('field/field')
    const Host = jit(
      [Field, FieldLabel, FieldSeparator],
      `<div uiField disabled><label uiFieldLabel>Email</label></div><div uiFieldSeparator>Or</div>`,
    )
    const { host } = await render(Host)
    const label = host.querySelector('[data-slot="field-label"]')!
    expect(label.classList).toContain('peer-disabled:opacity-50')
    expect(label.classList).toContain('group/field-label')
    expect(label.hasAttribute('data-disabled')).toBe(true)
    const line = host.querySelector('[data-slot="separator"]')!
    expect(line.getAttribute('role')).toBe('separator')
    expect(line.classList).toContain('bg-border')
  })

  it('Combobox composes the Input Group and Button items', async () => {
    const combobox = await load('combobox/combobox')
    const Host = jit(
      [combobox.Combobox, combobox.ComboboxInput, combobox.ComboboxChips, combobox.ComboboxChip],
      `<ng-container uiCombobox [items]="['Apple']" [multiple]="true" [defaultValue]="['Apple']">
        <div uiComboboxInput showClear></div>
        <div uiComboboxChips><div uiComboboxChip>Apple</div></div>
      </ng-container>`,
    )
    const { host } = await render(Host)
    const group = host.querySelector('[data-slot="input-group"]')!
    expect(group.classList).toContain('w-auto')
    expect(group.classList).not.toContain('w-full')
    expect(group.querySelector('input')!.getAttribute('role')).toBe('combobox')
    expect(host.querySelector('[data-slot="combobox-clear"]')!.classList).toContain('size-6')
    expect(host.querySelector('[data-slot="combobox-chip-remove"]')!.classList).toContain('size-6')
  })

  it('Alert Dialog renders its action and cancel as Button items', async () => {
    const alert = await load('alert-dialog/alert-dialog')
    const { buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    const Host = jit(
      [
        alert.AlertDialog,
        alert.AlertDialogPortal,
        alert.AlertDialogContent,
        alert.AlertDialogAction,
        alert.AlertDialogCancel,
      ],
      `<ng-container uiAlertDialog [defaultOpen]="true">
        <ng-template uiAlertDialogPortal>
          <div uiAlertDialogContent>
            <button uiAlertDialogCancel>Cancel</button>
            <button uiAlertDialogAction>Continue</button>
          </div>
        </ng-template>
      </ng-container>`,
    )
    await render(Host)
    const cancel = await vi.waitFor(() => {
      const element = document.querySelector('[data-slot="alert-dialog-cancel"]')
      expect(element).not.toBe(null)
      return element!
    })
    expect([...cancel.classList].toSorted()).toEqual(
      cn(buttonVariants({ variant: 'outline' }))
        .split(' ')
        .toSorted(),
    )
    const action = document.querySelector('[data-slot="alert-dialog-action"]')!
    expect([...action.classList].toSorted()).toEqual(cn(buttonVariants()).split(' ').toSorted())
  })

  it('Menubar parts extend the Dropdown Menu items and merge their classes after them', async () => {
    const menubar = await load('menubar/menubar')
    const menu = await load('dropdown-menu/dropdown-menu')
    expect(Object.getPrototypeOf(menubar.MenubarItem)).toBe(menu.DropdownMenuItem)
    const Host = jit(
      [menubar.Menubar, menubar.MenubarMenu, menubar.MenubarTrigger],
      `<div uiMenubar><ng-container uiMenubarMenu><button uiMenubarTrigger>File</button></ng-container></div>`,
    )
    const { host } = await render(Host)
    expect(host.querySelector('[data-slot="menubar"]')!.getAttribute('role')).toBe('menubar')
    const trigger = host.querySelector('[data-slot="menubar-trigger"]')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.classList).toContain('rounded-sm')
  })

  it('Toolbar renders its buttons with the buttonVariants of the button item', async () => {
    const { Toolbar, ToolbarButton } = await load('toolbar/toolbar')
    const { buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    const Host = jit(
      [Toolbar, ToolbarButton],
      `<div uiToolbar><button uiToolbarButton>Bold</button></div>`,
    )
    const { host } = await render(Host)
    const button = host.querySelector('[data-slot="toolbar-button"]')!
    expect([...button.classList].toSorted()).toEqual(
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }))
        .split(' ')
        .toSorted(),
    )
    expect(button.classList).toContain('h-8')
  })

  it("Toaster shows a toast of the file's toast manager, its close a Button of the button item", async () => {
    const { Toaster, toast } = await load('toast/toast')
    const { buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    await render(jit([Toaster], `<div uiToaster></div>`))
    toast.add({ title: 'Saved' })
    const close = await vi.waitFor(async () => {
      await flush()
      const element = document.querySelector('[data-slot="toast-close"]')
      expect(element).not.toBe(null)
      return element!
    })
    expect(document.querySelector('[data-slot="toast-title"]')!.textContent).toBe('Saved')
    for (const name of cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' })).split(' ')) {
      expect(close.classList).toContain(name)
    }
    expect(close.classList).toContain('size-8')
    toast.close()
    await flush()
  })

  it('Command shows its items inline, the first highlighted, with the input group it imports', async () => {
    const command = await load('command/command')
    await render(
      jit(
        [command.Command, command.CommandInput, command.CommandList, command.CommandItem],
        `<div uiCommand [items]="['Calendar', 'Calculator']">
          <div uiCommandInput></div>
          <div uiCommandList>
            <ng-template let-item><div uiCommandItem [value]="item">{{ item }}</div></ng-template>
          </div>
        </div>`,
      ),
    )
    const items = await vi.waitFor(async () => {
      await flush()
      const elements = document.querySelectorAll('[data-slot="command-item"]')
      expect(elements).toHaveLength(2)
      return elements
    })
    expect(document.querySelector('[data-slot="input-group"]')).not.toBe(null)
    await vi.waitFor(async () => {
      await flush()
      expect(items[0].hasAttribute('data-highlighted')).toBe(true)
    })
  })

  it('Sidebar collapses from its trigger, the Button of the button item, in the emitted files', async () => {
    const sidebar = await load('sidebar/sidebar')
    const { buttonVariants } = await load('button/button')
    const { cn } = await lib('utils')
    await render(
      jit(
        [sidebar.SidebarProvider, sidebar.Sidebar, sidebar.SidebarTrigger],
        `<div uiSidebarProvider>
          <div uiSidebar></div>
          <div uiSidebarTrigger></div>
        </div>`,
      ),
    )
    const trigger = document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!
    expect([...trigger.classList].toSorted()).toEqual(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }))
        .split(' ')
        .toSorted(),
    )
    const element = document.querySelector('[data-slot="sidebar-panel"]')!
    expect(element.hasAttribute('data-collapsed')).toBe(false)
    trigger.click()
    await flush()
    expect(element.getAttribute('data-collapsed')).toBe('rail')
  })
})
