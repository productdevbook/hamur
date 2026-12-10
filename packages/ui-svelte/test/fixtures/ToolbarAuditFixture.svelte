<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Switch } from '../../src/switch'
  import { Toggle } from '../../src/toggle'
  import { Toolbar } from '../../src/toolbar'

  let {
    variant = 'toolbar',
    root = {},
    group = {},
    a = {},
    b = {},
    input = {},
    link = {},
    separator = {},
    refs = $bindable({}),
  }: Record<string, any> = $props()
</script>

{#snippet items()}
  <Toolbar.Button data-testid="a" bind:ref={refs.a} {...a}>A</Toolbar.Button>
  <Toolbar.Button data-testid="b" bind:ref={refs.b} {...b}>B</Toolbar.Button>
  <Toolbar.Separator data-testid="separator" bind:ref={refs.separator} {...separator} />
  <Toolbar.Group data-testid="group" bind:ref={refs.group} {...group}>
    <Toolbar.Input data-testid="input" bind:ref={refs.input} {...input} />
    <Toolbar.Link data-testid="link" href="#" bind:ref={refs.link} {...link}>Link</Toolbar.Link>
  </Toolbar.Group>
{/snippet}

{#if variant === 'toolbar'}
  <Toolbar.Root data-testid="root" bind:ref={refs.root} {...root}>
    {@render items()}
  </Toolbar.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <Toolbar.Root data-testid="root" {...root}>
      {@render items()}
    </Toolbar.Root>
  </DirectionProvider>
{:else if variant === 'render'}
  <Toolbar.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.disabled}-${state.orientation}`}>
        <Toolbar.Button data-testid="a" nativeButton={false}>
          {#snippet render(buttonProps: Record<string, any>, buttonState: Record<string, any>)}
            <span {...buttonProps} data-seen={`${buttonState.disabled}-${buttonState.focusable}`}>
              A
            </span>
          {/snippet}
        </Toolbar.Button>
      </section>
    {/snippet}
  </Toolbar.Root>
{:else if variant === 'wrapped'}
  <Toolbar.Root data-testid="root" {...root}>
    <Toolbar.Button data-testid="toggle" {...a}>
      {#snippet render(props: Record<string, any>)}
        <Toggle {...props}>T</Toggle>
      {/snippet}
    </Toolbar.Button>
    <Toolbar.Button data-testid="switch" nativeButton={false} {...b}>
      {#snippet render(props: Record<string, any>)}
        <Switch.Root {...props}><Switch.Thumb /></Switch.Root>
      {/snippet}
    </Toolbar.Button>
    <Toolbar.Link data-testid="link" href="#">Link</Toolbar.Link>
  </Toolbar.Root>
{:else if variant === 'outside'}
  <Toolbar.Button data-testid="a">A</Toolbar.Button>
{/if}
<button type="button" data-testid="after">After</button>
