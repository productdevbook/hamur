<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { ImageCropper } from '@hamur/ui-vue/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'
import { play } from './_play'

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

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="cover" class="field">
      <Field.Label>Cover photo</Field.Label>
      <ImageCropper.Root class="image-cropper" :aspect-ratio="16 / 9" v-bind="play('Root')">
        <ImageCropper.Viewport class="image-cropper-viewport" v-bind="play('Viewport')">
          <ImageCropper.Image
            :src="photo"
            alt="A lake at sunset below purple mountains"
            v-bind="play('Image')"
          />
          <ImageCropper.Area class="image-cropper-area" v-bind="play('Area')">
            <ImageCropper.Grid class="image-cropper-grid" v-bind="play('Grid')" />
            <ImageCropper.Handle
              v-for="position in HANDLES"
              :key="position"
              class="image-cropper-handle"
              :position="position"
              v-bind="play('Handle')"
            />
          </ImageCropper.Area>
        </ImageCropper.Viewport>
      </ImageCropper.Root>
      <Field.Description class="muted"
        >The crop is sent as JSON in a hidden input.</Field.Description
      >
    </Field.Root>
    <div class="row">
      <button class="button" type="submit">Save</button>
    </div>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
