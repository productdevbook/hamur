<script lang="ts">
  import { untrack } from 'svelte'
  import { ImageCropper } from '../../src/image-cropper'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  const SOURCE =
    'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22100%22%3E%3Crect width=%22200%22 height=%22100%22 fill=%22teal%22/%3E%3C/svg%3E'

  let {
    variant = 'plain',
    root = {},
    viewport = {},
    image = {},
    area = {},
    grid = {},
    status = {},
    handles = ['top', 'right', 'bottom', 'left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
    handle = {},
    field = {},
    withArea = true,
    withGrid = true,
    withStatus = true,
    renderPart = '',
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = ['root', 'viewport', 'image', 'area', 'grid', 'status']
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.ready ?? state.dragging ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet body()}
  <ImageCropper.Viewport
    data-testid="viewport"
    style="width: 400px; height: 300px"
    bind:ref={refs.viewport}
    render={renderPart === 'viewport' ? custom : undefined}
    {...viewport}
  >
    <ImageCropper.Image
      data-testid="image"
      src={SOURCE}
      alt="Photo"
      bind:ref={refs.image}
      render={renderPart === 'image' ? custom : undefined}
      {...image}
    />
    {#if withArea}
      <ImageCropper.Area
        data-testid="area"
        bind:ref={refs.area}
        render={renderPart === 'area' ? custom : undefined}
        {...area}
      >
        {#if withGrid}
          <ImageCropper.Grid data-testid="grid" bind:ref={refs.grid} {...grid} />
        {/if}
        {#each handles as position (position)}
          <ImageCropper.Handle data-testid={`handle-${position}`} {position} {...handle} />
        {/each}
      </ImageCropper.Area>
    {/if}
  </ImageCropper.Viewport>
  {#if withStatus}
    <ImageCropper.Status data-testid="status" bind:ref={refs.status} {...status} />
  {/if}
{/snippet}

{#if variant === 'plain'}
  <ImageCropper.Root
    data-testid="root"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {@render body()}
  </ImageCropper.Root>
{:else if variant === 'field'}
  <Field.Root name="avatar" {...field}>
    <Field.Label data-testid="label">Avatar</Field.Label>
    <ImageCropper.Root data-testid="root" bind:ref={refs.root} {...root}>
      {@render body()}
    </ImageCropper.Root>
    <Field.Description data-testid="description">Pick the crop</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="avatar">
      <ImageCropper.Root data-testid="root" {...root}>
        {@render body()}
      </ImageCropper.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <ImageCropper.Area data-testid="area" />
{/if}
