<script lang="ts">
  import { untrack } from 'svelte'
  import { Tour } from '../../src/tour'

  let {
    root = {},
    trigger = {},
    portal = {},
    backdrop = {},
    spotlight = {},
    positioner = {},
    popup = {},
    arrow = {},
    title = {},
    description = {},
    progress = {},
    previous = {},
    next = {},
    skip = {},
    close = {},
    steps = [
      { id: 'one', target: '#target-one', data: { title: 'Welcome' } },
      { id: 'two', target: '#target-two', data: { title: 'Search' } },
      { id: 'three', target: '#target-three', data: { title: 'Settings' } },
    ],
    renderPart = '',
    withTrigger = true,
    detached = undefined,
    handle = undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const rendered = (name: string) => (renderPart === name ? { nativeButton: false } : {})
  const names = [
    'trigger', 'portal', 'backdrop', 'spotlight', 'positioner', 'popup', 'arrow', 'title',
    'description', 'progress', 'previous', 'next', 'skip', 'close',
  ]
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={JSON.stringify(state)} {...props}>{@render props.children?.()}</i>
{/snippet}

<button type="button" id="target-one" data-testid="target-one">One</button>
<button type="button" id="target-two" data-testid="target-two">Two</button>
<button type="button" id="target-three" data-testid="target-three">Three</button>
{#if detached}
  <Tour.Trigger data-testid="detached" handle={detached.handle} step={detached.step}>Detached</Tour.Trigger>
{/if}
<Tour.Root {steps} {handle} {...root}>
  {#snippet children(args)}
    <span hidden data-testid="child-probe">{record('child', { ...args })}</span>
    {#if withTrigger}
      <Tour.Trigger data-testid="trigger" bind:ref={refs.trigger} render={renderPart === 'trigger' ? custom : undefined} {...rendered('trigger')} {...trigger}>Start</Tour.Trigger>
    {/if}
    <Tour.Portal data-testid="portal" bind:ref={refs.portal} {...portal}>
      <Tour.Backdrop data-testid="backdrop" bind:ref={refs.backdrop} {...backdrop} />
      <Tour.Spotlight data-testid="spotlight" bind:ref={refs.spotlight} {...spotlight} />
      <Tour.Positioner data-testid="positioner" bind:ref={refs.positioner} {...positioner}>
        <Tour.Popup data-testid="popup" bind:ref={refs.popup} {...popup}>
          <Tour.Arrow data-testid="arrow" bind:ref={refs.arrow} {...arrow} />
          <Tour.Title data-testid="title" bind:ref={refs.title} {...title}>{args.step?.data?.title}</Tour.Title>
          <Tour.Description data-testid="description" bind:ref={refs.description} {...description}>Body</Tour.Description>
          <Tour.Progress data-testid="progress" bind:ref={refs.progress} render={renderPart === 'progress' ? custom : undefined} {...progress} />
          <Tour.Previous data-testid="previous" bind:ref={refs.previous} {...previous} />
          <Tour.Next data-testid="next" bind:ref={refs.next} render={renderPart === 'next' ? custom : undefined} {...rendered('next')} {...next} />
          <Tour.Skip data-testid="skip" bind:ref={refs.skip} {...skip} />
          <Tour.Close data-testid="close" bind:ref={refs.close} {...close} />
        </Tour.Popup>
      </Tour.Positioner>
    </Tour.Portal>
  {/snippet}
</Tour.Root>
<button type="button" data-testid="outside">Outside</button>
