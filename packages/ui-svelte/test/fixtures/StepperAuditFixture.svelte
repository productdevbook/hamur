<script lang="ts">
  import { untrack } from 'svelte'
  import { Stepper } from '../../src/stepper'

  let {
    root = {},
    list = {},
    items = {},
    trigger = {},
    panel = {},
    steps = ['address', 'shipping', 'payment'],
    renderTrigger = false,
    renderPanel = false,
    attachTrigger = undefined as ((node: HTMLElement) => void) | undefined,
    valueSnippet = false,
    indicatorChildren = false,
    descriptions = true,
    outsideTrigger = false,
    panelsOutside = false,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let listRef = $state<HTMLElement | null>(null)
  let itemRef = $state<HTMLElement | null>(null)
  let triggerRef = $state<HTMLElement | null>(null)
  let panelRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = {
      root: rootRef,
      list: listRef,
      item: itemRef,
      trigger: triggerRef,
      panel: panelRef,
    }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet triggerRendered(props: Record<string, any>, state: any)}
  <button data-rendered-current={String(state.current)} data-rendered-index={String(state.index)} {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet panelRendered(props: Record<string, any>, state: any)}
  <section data-rendered-hidden={String(state.hidden)} {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet shown(values: any)}
  <b data-testid="values">{values.index}/{values.count}:{values.value}:{values.title}</b>
{/snippet}

{#snippet marker()}<i data-testid="marker">*</i>{/snippet}

<Stepper.Root bind:ref={rootRef} data-testid="root" {...root}>
  <Stepper.List bind:ref={listRef} aria-label="Checkout" data-testid="list" {...list}>
    {#each steps as step, index (step)}
      <Stepper.Item
        bind:ref={itemRef}
        value={step}
        data-testid={`item-${step}`}
        {...(items[step] ?? {})}
      >
        {#if renderTrigger && index === 0}
          <Stepper.Trigger bind:ref={triggerRef} data-testid={`trigger-${step}`} render={triggerRendered} {...trigger}>
            <Stepper.Indicator data-testid={`indicator-${step}`} />
            <Stepper.Title data-testid={`title-${step}`}>{step}</Stepper.Title>
          </Stepper.Trigger>
        {:else if attachTrigger && index === 0}
          <Stepper.Trigger data-testid={`trigger-${step}`} {@attach attachTrigger} {...trigger}>
            <Stepper.Indicator data-testid={`indicator-${step}`} />
            <Stepper.Title data-testid={`title-${step}`}>{step}</Stepper.Title>
          </Stepper.Trigger>
        {:else}
          <Stepper.Trigger bind:ref={triggerRef} data-testid={`trigger-${step}`} {...trigger}>
            {#if indicatorChildren}
              <Stepper.Indicator data-testid={`indicator-${step}`}>{@render marker()}</Stepper.Indicator>
            {:else}
              <Stepper.Indicator data-testid={`indicator-${step}`} />
            {/if}
            <Stepper.Title data-testid={`title-${step}`}>{step}</Stepper.Title>
            {#if descriptions && index === 1}
              <Stepper.Description data-testid="description">About {step}</Stepper.Description>
            {/if}
          </Stepper.Trigger>
        {/if}
        {#if index < steps.length - 1}
          <Stepper.Separator data-testid={`separator-${step}`} />
        {/if}
        {#if panelsOutside}{:else if renderPanel && index === 0}
          <Stepper.Panel bind:ref={panelRef} value={step} data-testid={`panel-${step}`} render={panelRendered} {...panel}>
            Panel {step}
          </Stepper.Panel>
        {:else}
          <Stepper.Panel bind:ref={panelRef} value={step} data-testid={`panel-${step}`} {...panel}>
            Panel {step}
          </Stepper.Panel>
        {/if}
      </Stepper.Item>
    {/each}
  </Stepper.List>
  {#if panelsOutside}
    {#each steps as step (step)}
      <Stepper.Panel value={step} data-testid={`panel-${step}`} {...panel}>Panel {step}</Stepper.Panel>
    {/each}
  {/if}
  <Stepper.Previous data-testid="previous">Back</Stepper.Previous>
  <Stepper.Next data-testid="next">Next</Stepper.Next>
  {#if valueSnippet}
    <Stepper.Value data-testid="value">
      {#snippet children(values: any)}{@render shown(values)}{/snippet}
    </Stepper.Value>
  {:else}
    <Stepper.Value data-testid="value" />
  {/if}
  {#if outsideTrigger}
    <Stepper.Trigger data-testid="loose">loose</Stepper.Trigger>
  {/if}
</Stepper.Root>
