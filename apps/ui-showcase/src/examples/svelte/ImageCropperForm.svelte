<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { ImageCropper } from '@hamur/ui-svelte/image-cropper'
  import photo from '../../assets/image-cropper-photo.jpg'
  import { play } from '../play'

  const HANDLES = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ] as const

  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="cover" class="field">
    <Field.Label>Cover photo</Field.Label>
    <ImageCropper.Root class="image-cropper" aspectRatio={16 / 9} {...play('Root')}>
      <ImageCropper.Viewport class="image-cropper-viewport" {...play('Viewport')}>
        <ImageCropper.Image
          src={photo}
          alt="A lake at sunset below purple mountains"
          {...play('Image')}
        />
        <ImageCropper.Area class="image-cropper-area" {...play('Area')}>
          <ImageCropper.Grid class="image-cropper-grid" {...play('Grid')} />
          {#each HANDLES as position (position)}
            <ImageCropper.Handle class="image-cropper-handle" {position} {...play('Handle')} />
          {/each}
        </ImageCropper.Area>
      </ImageCropper.Viewport>
    </ImageCropper.Root>
    <Field.Description class="muted">The crop is sent as JSON in a hidden input.</Field.Description>
  </Field.Root>
  <div class="row">
    <button class="button" type="submit">Save</button>
  </div>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
