<script lang="ts">
  import { ContextMenu } from '../../src/context-menu'
  import { Menu } from '../../src/menu'

  let {
    variant = 'main',
    root = {},
    trigger = {},
    checkbox = {},
    radioGroup = {},
    submenuRoot = {},
    filter = {},
    refs = $bindable({}),
  }: Record<string, any> = $props()
  const handle = Menu.createHandle<string>()
</script>

{#if variant === 'main'}
  <Menu.Root {...root}>
    <Menu.Trigger data-testid="trigger" bind:ref={refs.trigger} {...trigger}>Open</Menu.Trigger>
    <Menu.Portal data-testid="portal" bind:ref={refs.portal}>
      <Menu.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      <Menu.Positioner data-testid="positioner" bind:ref={refs.positioner}>
        <Menu.Popup data-testid="popup" bind:ref={refs.popup}>
          <Menu.Arrow data-testid="arrow" bind:ref={refs.arrow} />
          <Menu.Item data-testid="item-a" bind:ref={refs['item-a']}>Apple</Menu.Item>
          <Menu.Item data-testid="item-b" bind:ref={refs['item-b']}>Banana</Menu.Item>
          <Menu.Separator data-testid="separator" bind:ref={refs.separator} />
          <Menu.LinkItem href="#docs" data-testid="link" bind:ref={refs.link}>Docs</Menu.LinkItem>
          <Menu.CheckboxItem data-testid="check" bind:ref={refs.check} {...checkbox}>
            Show
            <Menu.CheckboxItemIndicator
              data-testid="check-indicator"
              bind:ref={refs['check-indicator']}>x</Menu.CheckboxItemIndicator
            >
          </Menu.CheckboxItem>
          <Menu.RadioGroup
            defaultValue="r1"
            data-testid="radio-group"
            bind:ref={refs['radio-group']}
            {...radioGroup}
          >
            <Menu.RadioItem value="r1" data-testid="radio-1" bind:ref={refs['radio-1']}>
              R1
              <Menu.RadioItemIndicator
                data-testid="radio-indicator-1"
                bind:ref={refs['radio-indicator-1']}>o</Menu.RadioItemIndicator
              >
            </Menu.RadioItem>
            <Menu.RadioItem value="r2" data-testid="radio-2">
              R2
              <Menu.RadioItemIndicator data-testid="radio-indicator-2">o</Menu.RadioItemIndicator>
            </Menu.RadioItem>
          </Menu.RadioGroup>
          <Menu.Group data-testid="group" bind:ref={refs.group}>
            <Menu.GroupLabel data-testid="group-label" bind:ref={refs['group-label']}
              >More</Menu.GroupLabel
            >
            <Menu.Item data-testid="item-z">Zed</Menu.Item>
          </Menu.Group>
          <Menu.SubmenuRoot {...submenuRoot}>
            <Menu.SubmenuTrigger data-testid="sub-trigger" bind:ref={refs['sub-trigger']}
              >Sub</Menu.SubmenuTrigger
            >
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="sub-popup">
                  <Menu.Item data-testid="sub-item">Nested</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
{:else if variant === 'render'}
  <Menu.Root defaultOpen>
    <Menu.Trigger
      data-testid="trigger"
      class={(state: any) => (state.open ? 'open' : 'shut')}
      style={(state: any) => ({ opacity: state.open ? '1' : '0.5' })}>Open</Menu.Trigger
    >
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup>
          <Menu.Item
            data-testid="item-a"
            class={(state: any) => (state.disabled ? 'off' : 'on')}>a</Menu.Item
          >
          <Menu.Item data-testid="item-b">
            {#snippet render(props: any, state: any)}
              <li {...props} data-seen={String(state.disabled)}>b</li>
            {/snippet}
          </Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
{:else if variant === 'handle'}
  <Menu.Trigger {handle} id="one" payload="first" data-testid="one">One</Menu.Trigger>
  <Menu.Trigger {handle} id="two" payload="second" data-testid="two">Two</Menu.Trigger>
  <Menu.Root {handle}>
    {#snippet children({ payload }: { payload: unknown })}
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Item data-testid="item">{`Item ${payload}`}</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    {/snippet}
  </Menu.Root>
{:else if variant === 'filter'}
  <Menu.FilterProvider {...filter}>
    <Menu.Root {...root}>
      <Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Input data-testid="input" bind:ref={refs.input} />
            <Menu.Clear data-testid="clear" bind:ref={refs.clear}>x</Menu.Clear>
            <Menu.List data-testid="list" bind:ref={refs.list}>
              <Menu.Item data-testid="item-a">Apple</Menu.Item>
              <Menu.Item data-testid="item-b">Banana</Menu.Item>
              <Menu.Item data-testid="item-c">Cherry</Menu.Item>
            </Menu.List>
            <Menu.Empty data-testid="empty" bind:ref={refs.empty}>Nothing</Menu.Empty>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  </Menu.FilterProvider>
{:else if variant === 'context'}
  <ContextMenu.Root {...root}>
    <ContextMenu.Trigger data-testid="area" bind:ref={refs.area}>Area</ContextMenu.Trigger>
    <ContextMenu.Portal>
      <ContextMenu.Positioner data-testid="positioner" bind:ref={refs.positioner}>
        <ContextMenu.Popup data-testid="popup" bind:ref={refs.popup}>
          <ContextMenu.Item data-testid="item-a">Apple</ContextMenu.Item>
          <ContextMenu.CheckboxItem data-testid="check">
            Show
            <ContextMenu.CheckboxItemIndicator data-testid="check-indicator"
              >x</ContextMenu.CheckboxItemIndicator
            >
          </ContextMenu.CheckboxItem>
          <ContextMenu.SubmenuRoot>
            <ContextMenu.SubmenuTrigger data-testid="sub-trigger">Sub</ContextMenu.SubmenuTrigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup data-testid="sub-popup">
                  <ContextMenu.Item data-testid="sub-item">Nested</ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.SubmenuRoot>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>
{:else if variant === 'trigger-outside'}
  <Menu.Trigger>x</Menu.Trigger>
{:else if variant === 'submenu-outside'}
  <Menu.SubmenuRoot><Menu.SubmenuTrigger>x</Menu.SubmenuTrigger></Menu.SubmenuRoot>
{:else if variant === 'positioner-outside'}
  <Menu.Root><Menu.Popup>x</Menu.Popup></Menu.Root>
{:else if variant === 'context-trigger-outside'}
  <ContextMenu.Trigger>x</ContextMenu.Trigger>
{/if}
