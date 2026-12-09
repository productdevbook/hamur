<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Menu } from '../../src/menu'

  type Props = Record<string, any>
  let {
    variant = 'items',
    rtl = false,
    root = {},
    trigger = {},
    portal = {},
    positioner = {},
    popup = {},
    first = {},
    second = {},
    submenuRoot = {},
    submenuTrigger = {},
    checkbox = {},
    radioGroup = {},
  }: {
    variant?: string
    rtl?: boolean
    root?: Props
    trigger?: Props
    portal?: Props
    positioner?: Props
    popup?: Props
    first?: Props
    second?: Props
    submenuRoot?: Props
    submenuTrigger?: Props
    checkbox?: Props
    radioGroup?: Props
  } = $props()
</script>

{#snippet submenu()}
  <Menu.SubmenuRoot {...submenuRoot}>
    <Menu.SubmenuTrigger data-testid="submenu-trigger" {...submenuTrigger}>More</Menu.SubmenuTrigger>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup data-testid="submenu-popup">
          <Menu.Item data-testid="Nested one">Nested one</Menu.Item>
          <Menu.Item data-testid="Nested two">Nested two</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.SubmenuRoot>
{/snippet}

{#snippet content()}
  {#if variant === 'submenu'}
    <Menu.Item data-testid="Apple">Apple</Menu.Item>
    {@render submenu()}
  {:else if variant === 'submenu-only'}
    {@render submenu()}
  {:else if variant === 'checkbox'}
    <Menu.CheckboxItem data-testid="check" {...checkbox}>
      Show
      <Menu.CheckboxItemIndicator data-testid="indicator">x</Menu.CheckboxItemIndicator>
    </Menu.CheckboxItem>
  {:else if variant === 'radio'}
    <Menu.RadioGroup defaultValue="a" {...radioGroup}>
      <Menu.RadioItem value="a" data-testid="radio-a">
        A
        <Menu.RadioItemIndicator data-testid="radio-indicator">r</Menu.RadioItemIndicator>
      </Menu.RadioItem>
      <Menu.RadioItem value="b" data-testid="radio-b">B</Menu.RadioItem>
    </Menu.RadioGroup>
  {:else if variant === 'group'}
    <Menu.Group data-testid="group">
      <Menu.GroupLabel data-testid="group-label">Fruit</Menu.GroupLabel>
      <Menu.Item data-testid="Apple">Apple</Menu.Item>
    </Menu.Group>
  {:else if variant === 'link'}
    <Menu.LinkItem href="#link" data-testid="link">Docs</Menu.LinkItem>
  {:else if variant === 'list'}
    <Menu.List data-testid="list">
      <Menu.Item data-testid="Apple">Apple</Menu.Item>
    </Menu.List>
  {:else if variant === 'viewport'}
    <Menu.Viewport data-testid="viewport">
      <Menu.Item data-testid="Apple">Apple</Menu.Item>
    </Menu.Viewport>
  {:else if variant === 'arrow'}
    <Menu.Arrow data-testid="arrow" />
    <Menu.Item data-testid="Apple">Apple</Menu.Item>
  {:else}
    <Menu.Item data-testid="Apple" {...first}>Apple</Menu.Item>
    <Menu.Item data-testid="Banana" {...second}>Banana</Menu.Item>
    <Menu.Item data-testid="Cherry">Cherry</Menu.Item>
  {/if}
{/snippet}

{#snippet menu()}
  <Menu.Root {...root}>
    <Menu.Trigger data-testid="trigger" {...trigger}>Open</Menu.Trigger>
    <Menu.Portal {...portal}>
      {#if variant === 'list'}
        <Menu.Backdrop data-testid="backdrop" />
      {/if}
      <Menu.Positioner data-testid="positioner" {...positioner}>
        <Menu.Popup data-testid="popup" {...popup}>
          {@render content()}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
{/snippet}

<div style={variant === 'arrow' ? 'padding: 100px' : undefined}>
  <button data-testid="outside">outside</button>
  {#if rtl}
    <DirectionProvider direction="rtl">{@render menu()}</DirectionProvider>
  {:else}
    {@render menu()}
  {/if}
</div>
