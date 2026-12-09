<script lang="ts">
  import { Field } from '../../../src/field'
  import { ImageCropper } from '../../../src/image-cropper'

  const src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
</script>

<Field.Root name="avatar">
  <Field.Label>Avatar</Field.Label>
  <ImageCropper.Root defaultValue={{ x: 10, y: 20, width: 300, height: 200 }}>
    <ImageCropper.Viewport style="width: 400px; height: 300px">
      <ImageCropper.Image {src} alt="A photo" crossOrigin="anonymous" />
      <ImageCropper.Area>
        <ImageCropper.Grid />
        <ImageCropper.Handle position="top" />
        <ImageCropper.Handle position="bottom-right" />
      </ImageCropper.Area>
    </ImageCropper.Viewport>
    <ImageCropper.Status />
  </ImageCropper.Root>
</Field.Root>
<ImageCropper.Root name="cover" fixedArea aspectRatio={16 / 9}>
  <ImageCropper.Viewport>
    <ImageCropper.Image {src} alt="" />
    <ImageCropper.Area />
  </ImageCropper.Viewport>
</ImageCropper.Root>
<p>after</p>
