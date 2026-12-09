<script lang="ts">
  import { untrack } from 'svelte'
  import { Field } from '../../src/field'
  import { FileUpload } from '../../src/file-upload'

  let {
    root = {},
    dropzone = {},
    trigger = {},
    list = {},
    rejectedList = {},
    item = {},
    preview = {},
    name = {},
    size = {},
    error = {},
    remove = {},
    clear = {},
    initial = [] as File[],
    controlled = false,
    withField = false,
    triggerAt = null as 'inside' | 'outside' | null,
    showClear = true,
    showPreview = false,
    renderRoot = false,
    renderItem = false,
    sizeText = false,
    errorText = false,
    nameText = false,
    divTrigger = false,
    divRemove = false,
    divClear = false,
    nativeZone = false,
    attachItem = undefined as ((node: HTMLElement) => void) | undefined,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let files = $state.raw<File[]>(untrack(() => [...initial]))
  let rootRef = $state<HTMLElement | null>(null)
  let dropzoneRef = $state<HTMLElement | null>(null)
  let triggerRef = $state<HTMLElement | null>(null)
  let listRef = $state<HTMLElement | null>(null)
  let itemRef = $state<HTMLElement | null>(null)
  let previewRef = $state<HTMLElement | null>(null)
  let nameRef = $state<HTMLElement | null>(null)
  let sizeRef = $state<HTMLElement | null>(null)
  let errorRef = $state<HTMLElement | null>(null)
  let removeRef = $state<HTMLElement | null>(null)
  let clearRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = {
      root: rootRef,
      dropzone: dropzoneRef,
      trigger: triggerRef,
      list: listRef,
      item: itemRef,
      preview: previewRef,
      name: nameRef,
      size: sizeRef,
      error: errorRef,
      remove: removeRef,
      clear: clearRef,
    }
    untrack(() => record('refs', refs))
  })
  const change = (next: File[], details: any) => {
    root.onValueChange?.(next, details)
    if (details.isCanceled) return
    files = next
  }
  const valueProps = $derived(controlled ? { value: files } : { defaultValue: untrack(() => initial) })
</script>

{#snippet rootRendered(props: Record<string, any>, state: any)}
  <section data-rendered-dragging={String(state.dragging)} {...props}>{@render props.children?.()}</section>
{/snippet}

{#snippet itemRendered(props: Record<string, any>, state: any)}
  <article data-rendered-name={state.name} {...props}>{@render props.children?.()}</article>
{/snippet}

{#snippet divRender(props: Record<string, any>)}
  <div {...props}>{@render props.children?.()}</div>
{/snippet}

{#snippet sizeChildren(formatted: string, bytes: number)}{formatted}|{bytes}{/snippet}
{#snippet errorChildren(errors: readonly { code: string }[])}{errors.map((entry) => entry.code).join(',')}{/snippet}
{#snippet nameChildren()}custom{/snippet}

{#snippet rows(file: File)}
  {#if showPreview}
    <FileUpload.ItemPreview bind:ref={previewRef} data-testid={`preview-${file.name}`} {...preview} />
  {/if}
  {#if nameText}
    <FileUpload.ItemName bind:ref={nameRef} data-testid={`name-${file.name}`} {...name}>{@render nameChildren()}</FileUpload.ItemName>
  {:else}
    <FileUpload.ItemName bind:ref={nameRef} data-testid={`name-${file.name}`} {...name} />
  {/if}
  {#if sizeText}
    <FileUpload.ItemSize bind:ref={sizeRef} data-testid={`size-${file.name}`} {...size}>{#snippet children(formatted: string, bytes: number)}{@render sizeChildren(formatted, bytes)}{/snippet}</FileUpload.ItemSize>
  {:else}
    <FileUpload.ItemSize bind:ref={sizeRef} data-testid={`size-${file.name}`} {...size} />
  {/if}
  <FileUpload.ItemRemove bind:ref={removeRef} data-testid={`remove-${file.name}`} render={divRemove ? divRender : undefined} {...remove} />
{/snippet}

{#snippet parts()}
  <FileUpload.Dropzone bind:ref={dropzoneRef} data-testid="dropzone" nativeButton={nativeZone || undefined} {...dropzone}>
    Drag files here
    {#if triggerAt === 'inside'}
      <FileUpload.Trigger bind:ref={triggerRef} data-testid="trigger" render={divTrigger ? divRender : undefined} {...trigger}>Browse</FileUpload.Trigger>
    {/if}
  </FileUpload.Dropzone>
  {#if triggerAt === 'outside'}
    <FileUpload.Trigger bind:ref={triggerRef} data-testid="trigger" render={divTrigger ? divRender : undefined} {...trigger}>Browse</FileUpload.Trigger>
  {/if}
  <FileUpload.List bind:ref={listRef} data-testid="list" {...list}>
    {#snippet children(file: File, index: number)}
      {#if renderItem}
        <FileUpload.Item bind:ref={itemRef} {file} data-testid={`item-${file.name}`} data-index={index} render={itemRendered} {...item}>{@render rows(file)}</FileUpload.Item>
      {:else if attachItem}
        <FileUpload.Item {file} data-testid={`item-${file.name}`} data-index={index} {@attach attachItem} {...item}>{@render rows(file)}</FileUpload.Item>
      {:else}
        <FileUpload.Item bind:ref={itemRef} {file} data-testid={`item-${file.name}`} data-index={index} {...item}>{@render rows(file)}</FileUpload.Item>
      {/if}
    {/snippet}
  </FileUpload.List>
  <FileUpload.List rejected data-testid="rejected" {...rejectedList}>
    {#snippet children(file: File)}
      <FileUpload.Item {file} data-testid={`rejected-item-${file.name}`}>
        <FileUpload.ItemName data-testid={`rejected-name-${file.name}`} />
        {#if errorText}
          <FileUpload.ItemError bind:ref={errorRef} data-testid={`rejected-error-${file.name}`} {...error}>{#snippet children(errors: readonly { code: string }[])}{@render errorChildren(errors)}{/snippet}</FileUpload.ItemError>
        {:else}
          <FileUpload.ItemError bind:ref={errorRef} data-testid={`rejected-error-${file.name}`} {...error} />
        {/if}
        <FileUpload.ItemRemove data-testid={`rejected-remove-${file.name}`} />
      </FileUpload.Item>
    {/snippet}
  </FileUpload.List>
  {#if showClear}
    <FileUpload.Clear bind:ref={clearRef} data-testid="clear" render={divClear ? divRender : undefined} {...clear}>Clear</FileUpload.Clear>
  {/if}
{/snippet}

{#snippet rootBody()}
  {#if renderRoot}
    <FileUpload.Root bind:ref={rootRef} {...valueProps} data-testid="root" render={rootRendered} {...root} onValueChange={change}>
      {@render parts()}
    </FileUpload.Root>
  {:else}
    <FileUpload.Root bind:ref={rootRef} {...valueProps} data-testid="root" {...root} onValueChange={change}>
      {@render parts()}
    </FileUpload.Root>
  {/if}
{/snippet}

{#if withField}
  <Field.Root name="docs" data-testid="field">
    <Field.Label data-testid="label">Documents</Field.Label>
    {@render rootBody()}
    <Field.Description data-testid="description">Attach some</Field.Description>
  </Field.Root>
{:else}
  {@render rootBody()}
{/if}
