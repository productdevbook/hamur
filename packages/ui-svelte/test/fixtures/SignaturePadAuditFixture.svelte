<script lang="ts">
  import { untrack } from 'svelte'
  import { SignaturePad } from '../../src/signature-pad'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    variant = 'plain',
    root = {},
    control = {},
    strokes = {},
    guide = {},
    clear = {},
    undo = {},
    redo = {},
    field = {},
    named = true,
    withStrokes = true,
    renderPart = '',
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'control', 'strokes', 'guide', 'clear', 'undo', 'redo']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.empty ?? state.disabled}-${state.drawing ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet customButton(props: Record<string, any>, state: any)}
  <button type="button" data-rendered={`${state.disabled}-`} {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet body()}
  <SignaturePad.Control
    data-testid="control"
    aria-label={named ? 'Signature' : undefined}
    bind:ref={refs.control}
    render={renderPart === 'control' ? custom : undefined}
    {...control}
  >
    <SignaturePad.Guide data-testid="guide" bind:ref={refs.guide} render={renderPart === 'guide' ? custom : undefined} {...guide} />
    {#if withStrokes}
      <SignaturePad.Strokes data-testid="strokes" bind:ref={refs.strokes} render={renderPart === 'strokes' ? custom : undefined} {...strokes} />
    {/if}
  </SignaturePad.Control>
  <SignaturePad.Clear data-testid="clear" bind:ref={refs.clear} render={renderPart === 'clear' ? customButton : undefined} {...clear} />
  <SignaturePad.Undo data-testid="undo" bind:ref={refs.undo} render={renderPart === 'undo' ? customButton : undefined} {...undo} />
  <SignaturePad.Redo data-testid="redo" bind:ref={refs.redo} render={renderPart === 'redo' ? customButton : undefined} {...redo} />
{/snippet}

{#if variant === 'plain'}
  <SignaturePad.Root data-testid="root" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root}>
    {@render body()}
  </SignaturePad.Root>
{:else if variant === 'field'}
  <Field.Root name="sig" {...field}>
    <Field.Label data-testid="label">Signature</Field.Label>
    <SignaturePad.Root data-testid="root" bind:ref={refs.root} {...root}>
      <SignaturePad.Control data-testid="control" bind:ref={refs.control} {...control}>
        <SignaturePad.Strokes data-testid="strokes" />
      </SignaturePad.Control>
      <SignaturePad.Clear data-testid="clear" />
    </SignaturePad.Root>
    <Field.Description data-testid="description">Sign here</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="sig">
      <SignaturePad.Root data-testid="root" {...root}>
        {@render body()}
      </SignaturePad.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <SignaturePad.Control data-testid="control" aria-label="Orphan">
    <SignaturePad.Strokes data-testid="strokes" />
    <SignaturePad.Guide data-testid="guide" />
  </SignaturePad.Control>
  <SignaturePad.Clear data-testid="clear" />
  <SignaturePad.Undo data-testid="undo" />
  <SignaturePad.Redo data-testid="redo" />
{/if}
