import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { ImageCropper } from '@hamur/ui-angular/image-cropper'
import photo from '../../assets/image-cropper-photo.jpg'

@Component({
  selector: 'image-cropper-form-example',
  imports: [Field, Form, ImageCropper],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="cover" class="field">
        <label hamurFieldLabel>Cover photo</label>
        <div hamurImageCropperRoot class="image-cropper" [aspectRatio]="16 / 9">
          <div hamurImageCropperViewport class="image-cropper-viewport">
            <img
              hamurImageCropperImage
              [src]="photo"
              alt="A lake at sunset below purple mountains"
            />
            <div hamurImageCropperArea class="image-cropper-area">
              <div hamurImageCropperGrid class="image-cropper-grid"></div>
              @for (position of handles; track position) {
                <div
                  hamurImageCropperHandle
                  class="image-cropper-handle"
                  [position]="position"
                ></div>
              }
            </div>
          </div>
        </div>
        <p hamurFieldDescription class="muted">The crop is sent as JSON in a hidden input.</p>
      </div>
      <div class="row">
        <button class="button" type="submit">Save</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  photo = photo
  handles = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ] as const
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
