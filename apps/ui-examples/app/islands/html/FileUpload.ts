import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-file-upload class="file-upload" id="files" multiple>
  <hamur-file-upload-dropzone class="file-upload-dropzone">
    Drop files here or click to browse
  </hamur-file-upload-dropzone>
  <hamur-file-upload-list class="file-upload-list">
    <template>
      <hamur-file-upload-item class="file-upload-item">
        <hamur-file-upload-item-name class="file-upload-name"></hamur-file-upload-item-name>
        <hamur-file-upload-item-size class="file-upload-size"></hamur-file-upload-item-size>
        <hamur-file-upload-item-remove class="file-upload-remove">
          <button type="button">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </hamur-file-upload-item-remove>
      </hamur-file-upload-item>
    </template>
  </hamur-file-upload-list>
  <hamur-file-upload-list class="file-upload-list" rejected>
    <template>
      <hamur-file-upload-item class="file-upload-item">
        <hamur-file-upload-item-name class="file-upload-name"></hamur-file-upload-item-name>
        <hamur-file-upload-item-error class="file-upload-error"></hamur-file-upload-item-error>
        <hamur-file-upload-item-remove class="file-upload-remove">
          <button type="button">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </hamur-file-upload-item-remove>
      </hamur-file-upload-item>
    </template>
  </hamur-file-upload-list>
  <hamur-file-upload-clear>
    <button type="button" class="button file-upload-clear">Remove all</button>
  </hamur-file-upload-clear>
</hamur-file-upload>

<style>
  hamur-file-upload-list,
  hamur-file-upload-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/file-upload')
      const document = webDocument(el)

      // Each List renders its template for each file; the files are a property.
      document.querySelector('#files').value = [
        new File(['%PDF-1.7'], 'brief.pdf', { type: 'application/pdf', lastModified: 0 }),
      ]
    })()
  },
})
