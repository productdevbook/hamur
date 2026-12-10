import { Component } from '@angular/core'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@hamur/ui/angular/attachment/attachment'

@Component({
  selector: 'ui-attachment-demo',
  imports: [
    Attachment,
    AttachmentAction,
    AttachmentActions,
    AttachmentContent,
    AttachmentDescription,
    AttachmentMedia,
    AttachmentTitle,
  ],
  template: `
    <div class="flex w-md max-w-full flex-col gap-4">
      <div uiAttachment state="uploading">
        <div uiAttachmentMedia>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
            <path d="M16 13H8" />
            <path d="M16 17H8" />
          </svg>
        </div>
        <div uiAttachmentContent>
          <span uiAttachmentTitle>report.pdf</span>
          <span uiAttachmentDescription>Uploading, 2.4 MB</span>
        </div>
        <div uiAttachmentActions>
          <button uiAttachmentAction aria-label="Remove report.pdf">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>
      <div uiAttachment>
        <div uiAttachmentMedia variant="image">
          <img src="https://github.com/shadcn.png" alt="" />
        </div>
        <div uiAttachmentContent>
          <span uiAttachmentTitle>avatar.png</span>
          <span uiAttachmentDescription>128 kB</span>
        </div>
        <div uiAttachmentActions>
          <button uiAttachmentAction aria-label="Remove avatar.png">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
