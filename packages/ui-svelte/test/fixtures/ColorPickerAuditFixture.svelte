<script lang="ts">
  import { untrack } from 'svelte'
  import { ColorPicker } from '../../src/color-picker'
  import { DirectionProvider } from '../../src/direction-provider'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    variant = 'inline',
    root = {},
    area = {},
    areaThumb = {},
    slider = {},
    sliderThumb = {},
    wheel = {},
    wheelThumb = {},
    input = {},
    channelInput = {},
    swatch = {},
    value = {},
    eyeDropper = {},
    trigger = {},
    popup = {},
    close = {},
    field = {},
    renderPart = '',
    snippetValue = false,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'root',
    'area',
    'areaThumb',
    'slider',
    'sliderThumb',
    'wheel',
    'wheelThumb',
    'input',
    'channelInput',
    'swatch',
    'value',
    'eyeDropper',
    'trigger',
    'popup',
    'close',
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
  <i data-rendered={`${state.dragging ?? state.empty ?? state.disabled}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet customButton(props: Record<string, any>, state: any)}
  <button type="button" data-rendered={`${state.disabled}`} {...props}>{@render props.children?.()}</button>
{/snippet}

{#snippet editor()}
  <ColorPicker.Area data-testid="area" bind:ref={refs.area} render={renderPart === 'area' ? custom : undefined} {...area}>
    <ColorPicker.AreaThumb data-testid="area-thumb" bind:ref={refs.areaThumb} render={renderPart === 'areaThumb' ? custom : undefined} {...areaThumb} />
  </ColorPicker.Area>
  <ColorPicker.ChannelSlider channel="hue" data-testid="slider" bind:ref={refs.slider} render={renderPart === 'slider' ? custom : undefined} {...slider}>
    <ColorPicker.ChannelSliderThumb data-testid="slider-thumb" bind:ref={refs.sliderThumb} render={renderPart === 'sliderThumb' ? custom : undefined} {...sliderThumb} />
  </ColorPicker.ChannelSlider>
  <ColorPicker.Wheel data-testid="wheel" bind:ref={refs.wheel} render={renderPart === 'wheel' ? custom : undefined} {...wheel}>
    <ColorPicker.WheelThumb data-testid="wheel-thumb" bind:ref={refs.wheelThumb} render={renderPart === 'wheelThumb' ? custom : undefined} {...wheelThumb} />
  </ColorPicker.Wheel>
  <ColorPicker.Input data-testid="input" bind:ref={refs.input} render={renderPart === 'input' ? custom : undefined} {...input} />
  <ColorPicker.ChannelInput channel="red" data-testid="channel-input" bind:ref={refs.channelInput} {...channelInput} />
  <ColorPicker.Swatch data-testid="swatch" bind:ref={refs.swatch} render={renderPart === 'swatch' ? custom : undefined} {...swatch} />
  {#if snippetValue}
    <ColorPicker.Value data-testid="value" bind:ref={refs.value} {...value}>
      {#snippet children(text: string | null, color: any)}<b>{text}|{color?.space}</b>{/snippet}
    </ColorPicker.Value>
  {:else}
    <ColorPicker.Value data-testid="value" bind:ref={refs.value} render={renderPart === 'value' ? custom : undefined} {...value} />
  {/if}
  <ColorPicker.EyeDropper data-testid="eye-dropper" bind:ref={refs.eyeDropper} render={renderPart === 'eyeDropper' ? customButton : undefined} {...eyeDropper}>Pick</ColorPicker.EyeDropper>
{/snippet}

{#if variant === 'inline'}
  <ColorPicker.Root data-testid="root" aria-label="Color" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root}>
    {@render editor()}
  </ColorPicker.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <ColorPicker.Root data-testid="root" aria-label="Color" {...root}>
      {@render editor()}
    </ColorPicker.Root>
  </DirectionProvider>
{:else if variant === 'popup'}
  <ColorPicker.Root data-testid="root" aria-label="Color" bind:ref={refs.root} {...root}>
    <ColorPicker.Trigger data-testid="trigger" bind:ref={refs.trigger} render={renderPart === 'trigger' ? customButton : undefined} {...trigger}>{trigger.label ?? ''}</ColorPicker.Trigger>
    <ColorPicker.Portal>
      <ColorPicker.Positioner>
        <ColorPicker.Popup data-testid="popup" bind:ref={refs.popup} {...popup}>
          {@render editor()}
          <ColorPicker.Close data-testid="close" bind:ref={refs.close} {...close}>Done</ColorPicker.Close>
        </ColorPicker.Popup>
      </ColorPicker.Positioner>
    </ColorPicker.Portal>
  </ColorPicker.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'field'}
  <Field.Root name="background" {...field}>
    <Field.Label data-testid="label">Background</Field.Label>
    <ColorPicker.Root data-testid="root" bind:ref={refs.root} {...root}>
      {@render editor()}
    </ColorPicker.Root>
    <Field.Description data-testid="description">Any color</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'fieldPopup'}
  <Field.Root name="background" {...field}>
    <Field.Label data-testid="label">Background</Field.Label>
    <ColorPicker.Root data-testid="root" {...root}>
      <ColorPicker.Trigger data-testid="trigger" {...trigger} />
      <ColorPicker.Portal>
        <ColorPicker.Positioner>
          <ColorPicker.Popup data-testid="popup" {...popup}>
            {@render editor()}
          </ColorPicker.Popup>
        </ColorPicker.Positioner>
      </ColorPicker.Portal>
    </ColorPicker.Root>
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="background">
      <ColorPicker.Root data-testid="root" aria-label="Color" {...root}>
        {@render editor()}
      </ColorPicker.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
    <button type="reset" data-testid="reset">Reset</button>
  </Form>
{:else if variant === 'orphan'}
  <ColorPicker.Area data-testid="area" />
{:else if variant === 'orphanThumb'}
  <ColorPicker.Root aria-label="Color">
    <ColorPicker.AreaThumb data-testid="area-thumb" />
  </ColorPicker.Root>
{/if}
