import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { appDir, typeErrors, writeApp } from '../app.ts'
import { interact, mount, unmountAll } from './mount.ts'

// The emitted items, placed as `npx shadcn add` places them, imported through the app's alias
// (`@/` is `dist/app/svelte/src`, vitest.svelte.config.mts).
const load = (path: string) => import(/* @vite-ignore */ `@/components/ui/${path}`)
const lib = (path: string) => import(/* @vite-ignore */ `@/lib/${path}`)
const src = (path: string) => import(/* @vite-ignore */ `@/${path}`)

// An app's own component using the installed items, type-checked with them.
const demo = `<script lang="ts">
  import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
</script>

<Dialog defaultOpen>
  <DialogContent>
    <DialogTitle>Title</DialogTitle>
  </DialogContent>
</Dialog>
`

// Group 1 uses its parts' props as an app does: variants, `render` snippets, cross-item parts.
const groupDemo = `<script lang="ts">
  import { Badge } from '@/components/ui/badge'
  import { Breadcrumb, BreadcrumbLink, BreadcrumbList } from '@/components/ui/breadcrumb'
  import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '@/components/ui/button-group'
  import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
  import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
  import { Item, ItemContent, ItemTitle } from '@/components/ui/item'
  import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext } from '@/components/ui/pagination'
  import { Spinner } from '@/components/ui/spinner'
  import { AspectRatio } from '@/components/ui/aspect-ratio'
</script>

<Card size="sm">
  <CardHeader><CardTitle>Title</CardTitle></CardHeader>
  <CardContent>
    <Badge variant="secondary">New</Badge>
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbLink href="/">Home</BreadcrumbLink>
      </BreadcrumbList>
    </Breadcrumb>
    <ButtonGroup orientation="vertical">
      <ButtonGroupText>
        {#snippet render(props)}<label {...props} for="url">{@render props.children?.()}</label>{/snippet}
        https://
      </ButtonGroupText>
      <ButtonGroupSeparator />
    </ButtonGroup>
    <InputGroup>
      <InputGroupInput placeholder="Search" />
      <InputGroupAddon align="inline-end">USD</InputGroupAddon>
    </InputGroup>
    <Item variant="outline" size="sm">
      <ItemContent><ItemTitle>Profile</ItemTitle></ItemContent>
    </Item>
    <Pagination>
      <PaginationContent>
        <PaginationItem><PaginationLink href="#1" isActive>1</PaginationLink></PaginationItem>
        <PaginationItem><PaginationNext href="#2" /></PaginationItem>
      </PaginationContent>
    </Pagination>
    <Spinner />
    <AspectRatio ratio={16 / 9} />
  </CardContent>
</Card>
`

// Group 2a as an app uses it: props of the Base UI parts, snippets, the items they depend on.
const formDemo = `<script lang="ts">
  import { Checkbox } from '@/components/ui/checkbox'
  import { CheckboxGroup } from '@/components/ui/checkbox-group'
  import {
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
  } from '@/components/ui/combobox'
  import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
  import { Input } from '@/components/ui/input'
  import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
  import {
    NumberField,
    NumberFieldDecrement,
    NumberFieldGroup,
    NumberFieldIncrement,
    NumberFieldInput,
  } from '@/components/ui/number-field'
  import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
  import { Slider } from '@/components/ui/slider'
  import { Switch } from '@/components/ui/switch'
  import { Toggle } from '@/components/ui/toggle'
  import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

  let checked = $state(false)
</script>

<Field invalid>
  <FieldLabel>Email</FieldLabel>
  <Input />
  <FieldDescription>We never share it.</FieldDescription>
  <FieldError match>Required</FieldError>
</Field>
<Checkbox {checked} onCheckedChange={(next) => (checked = next)} aria-label="Accept" />
<CheckboxGroup defaultValue={['a']}><Checkbox value="a" /></CheckboxGroup>
<RadioGroup defaultValue="a"><RadioGroupItem value="a" /></RadioGroup>
<Switch size="sm" />
<Slider defaultValue={[20, 80]} />
<Toggle variant="outline" size="lg">B</Toggle>
<ToggleGroup variant="outline" spacing={0} defaultValue={['left']}>
  <ToggleGroupItem value="left">L</ToggleGroupItem>
</ToggleGroup>
<Select items={[{ label: 'Apple', value: 'apple' }]}>
  <SelectTrigger size="sm"><SelectValue placeholder="Fruit" /></SelectTrigger>
  <SelectContent alignItemWithTrigger={false}><SelectItem value="apple">Apple</SelectItem></SelectContent>
</Select>
<NativeSelect size="sm"><NativeSelectOption value="a">A</NativeSelectOption></NativeSelect>
<Combobox items={['Apple']}>
  <ComboboxInput placeholder="Fruit" showClear />
  <ComboboxContent>
    <ComboboxList>
      <ComboboxCollection>
        {#snippet children(item: string)}<ComboboxItem value={item}>{item}</ComboboxItem>{/snippet}
      </ComboboxCollection>
    </ComboboxList>
  </ComboboxContent>
</Combobox>
<NumberField defaultValue={5}>
  <NumberFieldGroup>
    <NumberFieldDecrement />
    <NumberFieldInput aria-label="Amount" />
    <NumberFieldIncrement />
  </NumberFieldGroup>
</NumberField>
`

// Group 2b as an app uses it: open overlays and menus, the items they depend on.
const overlayDemo = `<script lang="ts">
  import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogFooter,
    AlertDialogTitle,
  } from '@/components/ui/alert-dialog'
  import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
  import {
    Menubar,
    MenubarCheckboxItem,
    MenubarContent,
    MenubarItem,
    MenubarMenu,
    MenubarTrigger,
  } from '@/components/ui/menubar'
  import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    navigationMenuTriggerStyle,
  } from '@/components/ui/navigation-menu'
  import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
  import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
  import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
  } from '@/components/ui/context-menu'

  let checked = $state(true)
</script>

<AlertDialog defaultOpen>
  <AlertDialogContent size="sm">
    <AlertDialogTitle>Sure?</AlertDialogTitle>
    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel></AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
<Sheet>
  <SheetContent side="left"><SheetTitle>Edit</SheetTitle></SheetContent>
</Sheet>
<Popover>
  <PopoverTrigger>Open</PopoverTrigger>
  <PopoverContent side="top">Body</PopoverContent>
</Popover>
<TooltipProvider>
  <Tooltip><TooltipTrigger>Hover</TooltipTrigger><TooltipContent>Tip</TooltipContent></Tooltip>
</TooltipProvider>
<HoverCard>
  <HoverCardTrigger href="#">@user</HoverCardTrigger>
  <HoverCardContent>Card</HoverCardContent>
</HoverCard>
<ContextMenu>
  <ContextMenuTrigger>Area</ContextMenuTrigger>
  <ContextMenuContent><ContextMenuItem>Back</ContextMenuItem></ContextMenuContent>
</ContextMenu>
<Menubar>
  <MenubarMenu>
    <MenubarTrigger>File</MenubarTrigger>
    <MenubarContent>
      <MenubarItem variant="destructive">Quit</MenubarItem>
      <MenubarCheckboxItem {checked} onCheckedChange={(next) => (checked = next)}>
        Bookmarks
      </MenubarCheckboxItem>
    </MenubarContent>
  </MenubarMenu>
</Menubar>
<NavigationMenu>
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuLink href="#docs" class={navigationMenuTriggerStyle()}>Docs</NavigationMenuLink>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>
`

// Group 2c as an app uses it: disclosure and display parts, Toolbar over the button item.
const displayDemo = `<script lang="ts">
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from '@/components/ui/accordion'
  import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
  import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
  import { Meter, MeterLabel, MeterValue } from '@/components/ui/meter'
  import { Progress, ProgressValue } from '@/components/ui/progress'
  import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area'
  import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
  import {
    Toolbar,
    ToolbarButton,
    ToolbarGroup,
    ToolbarInput,
    ToolbarLink,
    ToolbarSeparator,
  } from '@/components/ui/toolbar'

  let value = $state(['a'])
</script>

<Accordion {value} onValueChange={(next) => (value = next as string[])}>
  <AccordionItem value="a">
    <AccordionTrigger>Shipping</AccordionTrigger>
    <AccordionContent>Two days.</AccordionContent>
  </AccordionItem>
</Accordion>
<Collapsible>
  <CollapsibleTrigger>More</CollapsibleTrigger>
  <CollapsibleContent>Details</CollapsibleContent>
</Collapsible>
<Tabs defaultValue="a" orientation="vertical">
  <TabsList variant="line">
    <TabsTrigger value="a">A</TabsTrigger>
    <TabsTrigger value="b">B</TabsTrigger>
  </TabsList>
  <TabsContent value="a">Panel A</TabsContent>
</Tabs>
<Avatar size="lg">
  <AvatarImage src="https://example.com/a.png" alt="" />
  <AvatarFallback>CN</AvatarFallback>
</Avatar>
<Progress value={40}><ProgressValue /></Progress>
<Meter value={25}><MeterLabel>Storage</MeterLabel><MeterValue /></Meter>
<ScrollArea class="h-24"><p>Content</p><ScrollBar orientation="horizontal" /></ScrollArea>
<Toolbar>
  <ToolbarGroup>
    <ToolbarButton>Bold</ToolbarButton>
    <ToolbarButton variant="outline" size="icon-sm">I</ToolbarButton>
  </ToolbarGroup>
  <ToolbarSeparator />
  <ToolbarLink href="#help">Help</ToolbarLink>
  <ToolbarInput placeholder="Search" />
</Toolbar>
`

// The group 2a form controls (BN-320).
const group2a = [
  'label',
  'checkbox',
  'checkbox-group',
  'radio-group',
  'switch',
  'slider',
  'toggle',
  'toggle-group',
  'select',
  'native-select',
  'combobox',
  'field',
  'number-field',
]

// The group 2b overlays and menus (BN-321).
const group2b = [
  'alert-dialog',
  'sheet',
  'popover',
  'tooltip',
  'hover-card',
  'dropdown-menu',
  'context-menu',
  'menubar',
  'navigation-menu',
]

// The group 2c disclosure and display items (BN-322).
const group2c = [
  'accordion',
  'collapsible',
  'tabs',
  'avatar',
  'progress',
  'meter',
  'scroll-area',
  'toolbar',
]

// Group 2d as an app uses it: the toast manager from anywhere, a drawer, a code input and an
// inline command list over its items.
const libraryDemo = `<script lang="ts">
  import { Button } from '@/components/ui/button'
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
  } from '@/components/ui/command'
  import {
    Drawer,
    DrawerContent,
    DrawerTitle,
    DrawerTrigger,
  } from '@/components/ui/drawer'
  import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
  import { Toaster, toast } from '@/components/ui/toast'

  const groups = [{ value: 'Suggestions', items: ['Calendar', 'Calculator'] }]
</script>

<Toaster />
<Button onclick={() => toast.add({ title: 'Saved', type: 'success' })}>Save</Button>
<Drawer swipeDirection="right" showSwipeHandle>
  <DrawerTrigger>Open</DrawerTrigger>
  <DrawerContent><DrawerTitle>Goal</DrawerTitle></DrawerContent>
</Drawer>
<InputOTP length={2}>
  <InputOTPGroup><InputOTPSlot /><InputOTPSlot /></InputOTPGroup>
</InputOTP>
<Command items={groups}>
  <CommandInput placeholder="Search" />
  <CommandEmpty>No results.</CommandEmpty>
  <CommandList>
    {#snippet children(group: (typeof groups)[number])}
      <CommandGroup items={group.items} heading={group.value}>
        {#each group.items as item (item)}<CommandItem value={item}>{item}</CommandItem>{/each}
      </CommandGroup>
    {/snippet}
  </CommandList>
</Command>
`

// The group 2d replacements (BN-323).
const group2d = ['toast', 'drawer', 'input-otp', 'command']

// Form and Sidebar of group 2e (BN-324).
const group2e = ['form', 'sidebar']

// Group 2e as an app uses it (BN-324): a field checked on submit, with the server's error.
const validationDemo = `<script lang="ts">
  import { Button } from '@/components/ui/button'
  import {
    Form,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
  } from '@/components/ui/form'
  import { Input } from '@/components/ui/input'

  let { errors }: { errors?: Record<string, string> } = $props()
</script>

<Form {errors}>
  <FormField name="username" validate={(value) => (value ? null : 'Enter a username.')}>
    {#snippet render(props)}
      <FormItem {...props} />
    {/snippet}
    <FormLabel>Username</FormLabel>
    <Input />
    <FormDescription>Your public display name.</FormDescription>
    <FormMessage />
  </FormField>
  <Button type="submit">Submit</Button>
</Form>
`

const sidebarDemo = `<script lang="ts">
  import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
  } from '@/components/ui/sidebar'
  import { TooltipProvider } from '@/components/ui/tooltip'
</script>

<TooltipProvider>
  <SidebarProvider>
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Application</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Home" isActive>Home</SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
    <SidebarInset><SidebarTrigger /></SidebarInset>
  </SidebarProvider>
</TooltipProvider>
`

// Every Svelte `registry:ui` item, so the strict type check below covers each emitted file.
const uiItems = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('svelte'))
  .map((entry) => entry.name)

// Roots that `fileNames` names otherwise: Chart's is shadcn-svelte's `chart-container.svelte`.
const root: Record<string, string> = {
  chart: 'chart-container',
  resizable: 'resizable-panel-group',
}

afterEach(unmountAll)

describe('emitted Svelte items in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeApp('svelte', uiItems)
    writeFileSync(join(appDir('svelte'), 'src/ValidationDemo.svelte'), validationDemo)
    writeFileSync(join(appDir('svelte'), 'src/SidebarDemo.svelte'), sidebarDemo)
    writeFileSync(join(appDir('svelte'), 'src/LibraryDemo.svelte'), libraryDemo)
    writeFileSync(join(appDir('svelte'), 'src/DisplayDemo.svelte'), displayDemo)
    writeFileSync(join(appDir('svelte'), 'src/OverlayDemo.svelte'), overlayDemo)
    writeFileSync(join(appDir('svelte'), 'src/FormDemo.svelte'), formDemo)
    writeFileSync(join(appDir('svelte'), 'src/DialogDemo.svelte'), demo)
    writeFileSync(join(appDir('svelte'), 'src/GroupDemo.svelte'), groupDemo)
  })

  it('places the button and dialog folders and utils at shadcn-svelte paths', () => {
    const buttonAndUtils = written.filter(
      (path) => path.startsWith('src/components/ui/button/') || path.startsWith('src/lib/'),
    )
    expect(buttonAndUtils.toSorted()).toEqual([
      'src/components/ui/button/button.svelte',
      'src/components/ui/button/index.ts',
      'src/lib/utils.ts',
    ])
    expect(written).toContain('src/components/ui/dialog/dialog-content.svelte')
    expect(written).toContain('src/components/ui/dialog/index.ts')
  })

  it('places every item in its folder with an index.ts and its root file', () => {
    expect(uiItems).toEqual(expect.arrayContaining(['card', 'input-group', 'aspect-ratio']))
    for (const name of uiItems) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${root[name] ?? name}.svelte`)
    }
  })

  it('type-check with svelte-check under the strict tsconfig of a Vite app', () => {
    expect(typeErrors('svelte')).toEqual([])
  }, 120_000)

  it('Button renders with the variant classes of the buttonVariants its index exports', async () => {
    const { Button, buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    const host = await mount(Button, { variant: 'outline', size: 'sm' })
    const button = host.querySelector('button')!
    expect(button.getAttribute('data-slot')).toBe('button')
    expect(button.className).toBe(cn(buttonVariants({ variant: 'outline', size: 'sm' })))
    expect(button.className).toContain('h-8')
  })

  it('Dialog renders its content with the close Button it imports from the button item', async () => {
    const { default: DialogDemo } = await src('DialogDemo.svelte')
    await mount(DialogDemo)
    await new Promise((resolve) => setTimeout(resolve, 20))
    const popup = document.querySelector('[data-slot="dialog-content"]')!
    expect(popup.hasAttribute('data-open')).toBe(true)
    const close = popup.querySelector('[data-slot="dialog-close"]')!
    expect(close.className).toContain('absolute top-4 right-4')
    expect(close.className).toContain('size-8')
  })

  it('Badge renders through useRender with the badgeVariants its index exports', async () => {
    const { Badge, badgeVariants } = await load('badge')
    const { cn } = await lib('utils')
    const host = await mount(Badge, { variant: 'outline' })
    const badge = host.querySelector('[data-slot="badge"]')!
    expect(badge.tagName).toBe('SPAN')
    expect(badge.getAttribute('data-variant')).toBe('outline')
    expect(badge.className).toBe(cn(badgeVariants({ variant: 'outline' })))
  })

  it('the group parts render from the classes written into their index.ts and script module', async () => {
    const { default: GroupDemo } = await src('GroupDemo.svelte')
    await mount(GroupDemo)
    const { buttonGroupVariants, buttonGroupTextClassName } = await load('button-group')
    const { cn } = await lib('utils')
    const buttonGroup = document.querySelector('[data-slot="button-group"]')!
    expect(buttonGroup.className).toBe(cn(buttonGroupVariants({ orientation: 'vertical' })))
    const text = document.querySelector('[data-slot="button-group-text"]')!
    expect(text.tagName).toBe('LABEL')
    expect(text.className).toBe(buttonGroupTextClassName)
    expect(document.querySelector('[data-slot="spinner"]')!.getAttribute('class')).toBe(
      'size-4 animate-spin',
    )
    const link = document.querySelector('[data-slot="pagination-link"]')!
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(link.className).toContain('size-9')
    expect(document.querySelector('[data-slot="input-group-control"]')!.tagName).toBe('INPUT')
    expect(document.querySelector('[data-slot="item"]')!.getAttribute('data-size')).toBe('sm')
  })

  it('places the group 2a items in their folders with an index.ts', () => {
    expect(uiItems).toEqual(expect.arrayContaining(group2a))
    for (const name of group2a) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${name}.svelte`)
    }
  })

  it('the group 2a parts render and work from the emitted files', async () => {
    const { default: FormDemo } = await src('FormDemo.svelte')
    await mount(FormDemo)
    const { toggleVariants } = await load('toggle')
    const { fieldVariants } = await load('field')
    const { cn } = await lib('utils')
    expect(document.querySelector('[data-slot="toggle"]')!.className).toBe(
      cn(toggleVariants({ variant: 'outline', size: 'lg' })),
    )
    const field = document.querySelector('[data-slot="field"]')!
    expect(field.className).toBe(cn(fieldVariants()))
    expect(field.hasAttribute('data-invalid')).toBe(true)
    expect(document.querySelector('[data-slot="field-error"]')!.textContent).toBe('Required')
    expect(
      document.querySelector('[data-slot="toggle-group-item"]')!.getAttribute('data-variant'),
    ).toBe('outline')
    expect(document.querySelectorAll('[data-slot="slider-thumb"]')).toHaveLength(2)
    expect(document.querySelector('[data-slot="combobox-clear"]')).toBe(null)
    expect(document.querySelector('[data-slot="input-group-button"]')!.tagName).toBe('BUTTON')

    const checkbox = document.querySelector<HTMLElement>('[data-slot="checkbox"]')!
    expect(checkbox.getAttribute('aria-checked')).toBe('false')
    await interact(() => checkbox.click())
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(checkbox.querySelector('[data-slot="checkbox-indicator"]')).not.toBe(null)

    const input = document.querySelector<HTMLInputElement>('[data-slot="number-field-input"]')!
    await interact(() =>
      document.querySelector<HTMLElement>('[data-slot="number-field-increment"]')!.click(),
    )
    expect(input.value).toBe('6')
  })

  it('places the group 2b items in their folders with an index.ts', () => {
    expect(uiItems).toEqual(expect.arrayContaining(group2b))
    for (const name of group2b) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${name}.svelte`)
    }
  })

  it('the group 2b parts render and work from the emitted files', async () => {
    const { default: OverlayDemo } = await src('OverlayDemo.svelte')
    await mount(OverlayDemo)
    await new Promise((resolve) => setTimeout(resolve, 20))
    const { navigationMenuTriggerStyle } = await load('navigation-menu')
    const { buttonVariants } = await load('button')
    const { cn } = await lib('utils')
    const content = document.querySelector('[data-slot="alert-dialog-content"]')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-size')).toBe('sm')
    const cancel = document.querySelector<HTMLElement>('[data-slot="alert-dialog-cancel"]')!
    expect(cancel.className).toBe(cn(buttonVariants({ variant: 'outline' })))
    expect(document.querySelector('[data-slot="navigation-menu-link"]')!.className).toContain(
      navigationMenuTriggerStyle(),
    )
    expect(document.querySelector('[data-slot="menubar"]')!.getAttribute('role')).toBe('menubar')
    expect(document.querySelector('[data-slot="context-menu-trigger"]')!.className).toBe(
      'select-none',
    )
    await interact(() => cancel.click())
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBe(null)

    const trigger = document.querySelector<HTMLElement>('[data-slot="popover-trigger"]')!
    await interact(() => trigger.click())
    expect(document.querySelector('[data-slot="popover-content"]')!.getAttribute('data-side')).toBe(
      'top',
    )
  })

  it('places the group 2c items in their folders with an index.ts', () => {
    expect(uiItems).toEqual(expect.arrayContaining(group2c))
    for (const name of group2c) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${name}.svelte`)
    }
  })

  it('the group 2c parts render and work from the emitted files', async () => {
    const { default: DisplayDemo } = await src('DisplayDemo.svelte')
    await mount(DisplayDemo)
    const { buttonVariants } = await load('button')
    const { tabsListVariants } = await load('tabs')
    const { cn } = await lib('utils')
    const [bold, italic] = document.querySelectorAll<HTMLElement>('[data-slot="toolbar-button"]')
    expect(bold.className).toBe(cn(buttonVariants({ variant: 'ghost', size: 'sm' })))
    expect(bold.className).toContain('h-8')
    expect(italic.className).toBe(cn(buttonVariants({ variant: 'outline', size: 'icon-sm' })))
    expect(document.querySelector('[data-slot="toolbar-link"]')!.tagName).toBe('A')
    expect(document.querySelector('[data-slot="tabs-list"]')!.className).toBe(
      cn(tabsListVariants({ variant: 'line' })),
    )
    expect(document.querySelector('[data-slot="tabs"]')!.getAttribute('data-orientation')).toBe(
      'vertical',
    )
    expect(document.querySelector('[data-slot="avatar"]')!.getAttribute('data-size')).toBe('lg')
    expect(document.querySelector('[data-slot="avatar-fallback"]')!.textContent).toBe('CN')
    expect(
      document.querySelector('[data-slot="progress-indicator"]')!.getAttribute('style'),
    ).toContain('width: 40%')
    expect(document.querySelector('[data-slot="meter"]')!.getAttribute('aria-valuenow')).toBe('25')

    const trigger = document.querySelector<HTMLElement>('[data-slot="accordion-trigger"]')!
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await interact(() => trigger.click())
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    const more = document.querySelector<HTMLElement>('[data-slot="collapsible-trigger"]')!
    await interact(() => more.click())
    expect(document.querySelector('[data-slot="collapsible-content"]')!.textContent).toBe('Details')
  })

  it('places the group 2d items in their folders with an index.ts', () => {
    expect(uiItems).toEqual(expect.arrayContaining(group2d))
    for (const name of group2d) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${name}.svelte`)
    }
  })

  it('the group 2d parts render and work from the emitted files', async () => {
    const { default: LibraryDemo } = await src('LibraryDemo.svelte')
    await mount(LibraryDemo)
    expect(document.querySelector('[data-slot="toast"]')).toBe(null)
    const save = [...document.querySelectorAll<HTMLElement>('[data-slot="button"]')].find(
      (button) => button.textContent === 'Save',
    )!
    await interact(() => save.click())
    expect(document.querySelector('[data-slot="toast-title"]')!.textContent).toBe('Saved')
    expect(document.querySelector('[data-slot="toast-icon"]')).not.toBe(null)

    await interact(() =>
      document.querySelector<HTMLElement>('[data-slot="drawer-trigger"]')!.click(),
    )
    const popup = document.querySelector('[data-slot="drawer-popup"]')!
    expect(popup.getAttribute('data-swipe-axis')).toBe('x')
    expect(popup.querySelector('[data-slot="drawer-swipe-handle"]')).not.toBe(null)

    expect(document.querySelectorAll('input[data-slot="input-otp-slot"]')).toHaveLength(2)
    const commandItems = document.querySelectorAll('[data-slot="command-item"]')
    expect([...commandItems].map((item) => item.textContent!.trim())).toEqual([
      'Calendar',
      'Calculator',
    ])
    expect(commandItems[0].hasAttribute('data-highlighted')).toBe(true)
  })

  it('places the group 2e items in their folders with an index.ts', () => {
    expect(uiItems).toEqual(expect.arrayContaining(group2e))
    for (const name of group2e) {
      expect(written).toContain(`src/components/ui/${name}/index.ts`)
      expect(written).toContain(`src/components/ui/${name}/${name}.svelte`)
    }
  })

  it('the group 2e parts render and work from the emitted files', async () => {
    const { default: ValidationDemo } = await src('ValidationDemo.svelte')
    await mount(ValidationDemo, { errors: { username: 'That username is taken.' } })
    expect(document.querySelector('[data-slot="form-message"]')!.textContent).toBe(
      'That username is taken.',
    )
    unmountAll()

    await mount(ValidationDemo)
    expect(document.querySelector('[data-slot="form-message"]')).toBe(null)
    await interact(() =>
      document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(),
    )
    expect(document.querySelector('[data-slot="form-message"]')!.textContent).toBe(
      'Enter a username.',
    )
    expect(document.querySelector('[data-slot="form-field"]')!.className).toContain('grid')
  })

  it('the emitted sidebar collapses from its trigger', async () => {
    const { default: SidebarDemo } = await src('SidebarDemo.svelte')
    await mount(SidebarDemo)
    const sidebar = document.querySelector('[data-slot="sidebar"]')!
    expect(sidebar.getAttribute('data-state')).toBe('expanded')
    expect(
      document.querySelector('[data-slot="sidebar-menu-button"]')!.hasAttribute('data-active'),
    ).toBe(true)
    await interact(() =>
      document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!.click(),
    )
    expect(sidebar.getAttribute('data-state')).toBe('collapsed')
    expect(sidebar.getAttribute('data-collapsible')).toBe('icon')
  })
})
