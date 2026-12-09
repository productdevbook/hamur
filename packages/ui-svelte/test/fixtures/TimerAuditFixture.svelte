<script lang="ts">
  import { untrack } from 'svelte'
  import { Timer } from '../../src/timer'

  let {
    root = {},
    value = {},
    trigger = {},
    label = true,
    labelProps = {},
    segments = false,
    valueSnippet = false,
    renderValue = false,
    renderTrigger = false,
    divTrigger = false,
    triggerText = 'toggle',
    attachTrigger = undefined as ((node: HTMLElement) => void) | undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let labelRef = $state<HTMLElement | null>(null)
  let valueRef = $state<HTMLElement | null>(null)
  let triggerRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = { root: rootRef, label: labelRef, value: valueRef, trigger: triggerRef }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet drawn(formatted: string, time: any)}
  <i data-testid="drawn" data-total={time.total}>{formatted}!</i>
{/snippet}

{#snippet valueRendered(props: Record<string, any>, state: any)}
  <time data-rendered-status={state.status} {...props}>{@render props.children?.()}</time>
{/snippet}

{#snippet triggerRendered(props: Record<string, any>, state: any)}
  <button data-rendered-action={state.action} data-rendered-disabled={String(state.disabled)} {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet triggerDiv(props: Record<string, any>)}
  <div {...props}>{@render props.children?.()}</div>
{/snippet}

{#snippet body()}
  {#if label}
    <Timer.Label bind:ref={labelRef} data-testid="label" {...labelProps}>Focus time</Timer.Label>
  {/if}
  {#if segments}
    <Timer.Value bind:ref={valueRef} data-testid="value" {...value}>
      <Timer.Segment unit="minutes" data-testid="segment-minutes" /><Timer.Separator data-testid="separator" /><Timer.Segment unit="seconds" data-testid="segment-seconds" />
      <Timer.SegmentLabel unit="minutes" data-testid="segment-label-minutes" />
      <Timer.SegmentLabel unit="seconds" unitDisplay="short" data-testid="segment-label-seconds" />
    </Timer.Value>
  {:else if valueSnippet}
    <Timer.Value bind:ref={valueRef} data-testid="value" {...value}>
      {#snippet children(formatted: string, time: any)}{@render drawn(formatted, time)}{/snippet}
    </Timer.Value>
  {:else if renderValue}
    <Timer.Value bind:ref={valueRef} data-testid="value" render={valueRendered} {...value} />
  {:else}
    <Timer.Value bind:ref={valueRef} data-testid="value" {...value} />
  {/if}
  {#if divTrigger}
    <Timer.Trigger action="toggle" data-testid="trigger" render={triggerDiv} {...trigger}>{triggerText}</Timer.Trigger>
  {:else if renderTrigger}
    <Timer.Trigger bind:ref={triggerRef} action="toggle" data-testid="trigger" render={triggerRendered} {...trigger}>{triggerText}</Timer.Trigger>
  {:else if attachTrigger}
    <Timer.Trigger action="toggle" data-testid="trigger" {@attach attachTrigger} {...trigger}>{triggerText}</Timer.Trigger>
  {:else}
    <Timer.Trigger bind:ref={triggerRef} action="toggle" data-testid="trigger" {...trigger}>{triggerText}</Timer.Trigger>
  {/if}
  <Timer.Trigger action="reset" data-testid="reset" aria-label="Reset timer" />
  <Timer.Trigger action="add" amount={30000} data-testid="add" />
{/snippet}

<Timer.Root bind:ref={rootRef} data-testid="root" {...root}>
  {@render body()}
</Timer.Root>
