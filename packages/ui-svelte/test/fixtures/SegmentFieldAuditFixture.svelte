<script lang="ts">
  import { untrack } from 'svelte'
  import { DateField } from '../../src/date-field'
  import { DateTimeField } from '../../src/date-time-field'
  import { MonthField } from '../../src/month-field'
  import { TimeField } from '../../src/time-field'
  import { YearField } from '../../src/year-field'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { DirectionProvider } from '../../src/direction-provider'

  let {
    kind = 'date',
    variant = 'plain',
    root = {},
    input = {},
    segment: segmentProps = {},
    clear = {},
    field = {},
    named = true,
    direction = undefined,
    snippet = false,
    renderPart = '',
    controlled = false,
    keep = false,
    value: valueProp = null,
    onValueChange,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()

  const namespaces: Record<string, any> = {
    date: DateField,
    time: TimeField,
    datetime: DateTimeField,
    month: MonthField,
    year: YearField,
  }
  // svelte-ignore state_referenced_locally
  const P = namespaces[kind]
  const names = ['root', 'input', 'segment', 'clear']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
  // svelte-ignore state_referenced_locally
  let value = $state<string | null>(valueProp)
  function handleChange(next: string | null, details: any) {
    onValueChange?.(next, details)
    if (!keep) value = next
  }
  const label = $derived(named ? { 'aria-label': 'Audit' } : {})
</script>

{#snippet customRoot(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.empty}-${state.incomplete}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet customInput(props: Record<string, any>, state: any)}
  <section data-rendered={`${state.focused}-${state.invalid}`} {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet customSegment(props: Record<string, any>, state: any)}
  <input data-rendered={`${state.type}-${state.placeholder}`} {...props} />
{/snippet}

{#snippet customClear(props: Record<string, any>, state: any)}
  <button type="button" data-rendered={`${state.empty}-${state.disabled}`} {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet body()}
  {#if snippet}
    <P.Input
      data-testid="input"
      bind:ref={refs.input}
      render={renderPart === 'input' ? customInput : undefined}
      {...input}
    >
      {#snippet children({ segments }: { segments: any[] })}
        {#each segments as segment (segment.index)}
          {#if segment.index === 0}
            <P.Segment
              {segment}
              data-testid="segment"
              bind:ref={refs.segment}
              render={renderPart === 'segment' ? customSegment : undefined}
              {...segmentProps}
            />
          {:else}
            <P.Segment {segment} data-testid={`segment-${segment.index}`} {...segmentProps} />
          {/if}
        {/each}
      {/snippet}
    </P.Input>
  {:else}
    <P.Input
      data-testid="input"
      bind:ref={refs.input}
      render={renderPart === 'input' ? customInput : undefined}
      {...input}
    />
  {/if}
  <P.Clear
    data-testid="clear"
    bind:ref={refs.clear}
    render={renderPart === 'clear' ? customClear : undefined}
    {...clear}
  />
{/snippet}

{#snippet field_root()}
  <P.Root
    data-testid="root"
    {...label}
    bind:ref={refs.root}
    render={renderPart === 'root' ? customRoot : undefined}
    {...root}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    {@render body()}
  </P.Root>
{/snippet}

{#if variant === 'plain'}
  {#if direction}
    <DirectionProvider {direction}>{@render field_root()}</DirectionProvider>
  {:else}
    {@render field_root()}
  {/if}
{:else if variant === 'field'}
  <Field.Root name="d" {...field}>
    <Field.Label data-testid="label">Audit</Field.Label>
    <P.Root data-testid="root" bind:ref={refs.root} {...root} {onValueChange}>
      <P.Input data-testid="input" />
      <P.Clear data-testid="clear" />
    </P.Root>
    <Field.Description data-testid="description">Pick it</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="d">
      <P.Root data-testid="root" aria-label="Audit" {...root} {onValueChange}>
        <P.Input data-testid="input" />
      </P.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <P.Input data-testid="input" />
{:else if variant === 'orphan-clear'}
  <P.Clear data-testid="clear" />
{:else if variant === 'orphan-segment'}
  <P.Segment
    data-testid="segment"
    segment={{
      index: 0,
      type: 'literal',
      text: '/',
      placeholder: '',
      value: null,
      min: 0,
      max: 0,
      editable: false,
    }}
  />
{/if}
<span data-testid="value">{value ?? ''}</span>
