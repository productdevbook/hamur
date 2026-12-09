<script lang="ts">
  import { NavigationMenu } from '../../src/navigation-menu'

  let {
    variant = 'main',
    root = {},
    trigger = {},
    content = {},
    link = {},
    portal = {},
    positioner = {},
    popup = {},
    refs = $bindable({}),
  }: Record<string, any> = $props()
</script>

{#snippet nested()}
  <NavigationMenu.Root data-testid="nested-root" defaultValue="inner">
    <NavigationMenu.List data-testid="nested-list">
      <NavigationMenu.Item value="inner">
        <NavigationMenu.Trigger data-testid="nested-trigger">Inner</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="nested-content">
          <NavigationMenu.Link href="#deep" data-testid="deep-link">Deep</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Viewport data-testid="nested-viewport" />
  </NavigationMenu.Root>
{/snippet}

{#if variant === 'main'}
  <NavigationMenu.Root data-testid="root" bind:ref={refs.root} {...root}>
    <NavigationMenu.List data-testid="list" bind:ref={refs.list}>
      <NavigationMenu.Item value="overview" data-testid="item-overview" bind:ref={refs.item}>
        <NavigationMenu.Trigger data-testid="trigger-overview" bind:ref={refs.trigger} {...trigger}>
          Overview
          <NavigationMenu.Icon data-testid="icon" bind:ref={refs.icon} />
        </NavigationMenu.Trigger>
        <NavigationMenu.Content
          data-testid="content-overview"
          bind:ref={refs.content}
          {...content}
        >
          <NavigationMenu.Link href="#quick" data-testid="link-quick" bind:ref={refs.link} {...link}>
            Quick
          </NavigationMenu.Link>
          <NavigationMenu.Link href="#second" data-testid="link-second">Second</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="handbook">
        <NavigationMenu.Trigger data-testid="trigger-handbook">Handbook</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-handbook">
          <NavigationMenu.Link href="#styling" data-testid="link-styling">Styling</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item data-testid="item-plain">
        <NavigationMenu.Link href="#github" data-testid="link-github" active>GitHub</NavigationMenu.Link>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal data-testid="portal" bind:ref={refs.portal} {...portal}>
      <NavigationMenu.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} />
      <NavigationMenu.Positioner
        data-testid="positioner"
        bind:ref={refs.positioner}
        sideOffset={6}
        {...positioner}
      >
        <NavigationMenu.Popup data-testid="popup" bind:ref={refs.popup} {...popup}>
          <NavigationMenu.Arrow data-testid="arrow" bind:ref={refs.arrow} />
          <NavigationMenu.Viewport data-testid="viewport" bind:ref={refs.viewport} />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'inline'}
  <NavigationMenu.Root data-testid="root" {...root}>
    <NavigationMenu.List>
      <NavigationMenu.Item value="a">
        <NavigationMenu.Trigger data-testid="trigger-a">A</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-a">
          <NavigationMenu.Link href="#a1" data-testid="link-a1">A1</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Viewport data-testid="viewport" />
  </NavigationMenu.Root>
{:else if variant === 'kept'}
  <NavigationMenu.Root data-testid="root">
    <NavigationMenu.List>
      <NavigationMenu.Item value="a">
        <NavigationMenu.Trigger data-testid="trigger-a">A</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-a" keepMounted>
          <NavigationMenu.Link href="#a1" data-testid="link-a1">A1</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal keepMounted data-testid="portal">
      <NavigationMenu.Positioner data-testid="positioner">
        <NavigationMenu.Popup data-testid="popup">
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'render'}
  <NavigationMenu.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.open}-${state.nested}`}>
        {@render props.children?.()}
      </section>
    {/snippet}
    <NavigationMenu.List>
      <NavigationMenu.Item value="a">
        <NavigationMenu.Trigger data-testid="trigger-a">
          {#snippet render(props: Record<string, any>, state: Record<string, any>)}
            <a {...props} data-seen={`${state.open}-${state.disabled}`}>
              {@render props.children?.()}
            </a>
          {/snippet}
          A
        </NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-a">
          {#snippet render(props: Record<string, any>, state: Record<string, any>)}
            <section {...props} data-seen={`${state.open}`}>
              {@render props.children?.()}
            </section>
          {/snippet}
          <NavigationMenu.Link href="#a1" data-testid="link-a1">A1</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal>
      <NavigationMenu.Positioner>
        <NavigationMenu.Popup data-testid="popup">
          <NavigationMenu.Viewport />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'styled'}
  <NavigationMenu.Root
    data-testid="root"
    class={(state: any) => (state.open ? 'is-open' : 'is-closed')}
    style={(state: any) => (state.open ? 'color: red' : 'color: blue')}
    {...root}
  >
    <NavigationMenu.List class="list-class" style="margin: 1px" data-testid="list">
      <NavigationMenu.Item value="a">
        <NavigationMenu.Trigger
          data-testid="trigger-a"
          class={(state: any) => (state.open ? 't-open' : 't-closed')}
        >
          A
        </NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-a">
          <NavigationMenu.Link href="#a1">A1</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal>
      <NavigationMenu.Positioner>
        <NavigationMenu.Popup data-testid="popup" class={(s: any) => `popup-${s.open}`}>
          <NavigationMenu.Viewport />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'nested'}
  <NavigationMenu.Root data-testid="root" defaultValue="outer">
    <NavigationMenu.List data-testid="list">
      <NavigationMenu.Item value="outer">
        <NavigationMenu.Trigger data-testid="trigger-outer">Outer</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-outer">
          {@render nested()}
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal>
      <NavigationMenu.Positioner>
        <NavigationMenu.Popup data-testid="popup">
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'strict'}
  <NavigationMenu.List data-testid="strict" />
{:else if variant === 'strict-popup'}
  <NavigationMenu.Root>
    <NavigationMenu.Portal>
      <NavigationMenu.Popup data-testid="strict" />
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{:else if variant === 'strict-item'}
  <NavigationMenu.Root>
    <NavigationMenu.List>
      <NavigationMenu.Trigger data-testid="strict" />
    </NavigationMenu.List>
  </NavigationMenu.Root>
{/if}
