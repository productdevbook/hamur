import { DISABLE_SCROLLBAR_CLASS_NAME, DISABLE_SCROLLBAR_CSS } from '@hamur/ui-core'

export const styleDisableScrollbar = {
  className: DISABLE_SCROLLBAR_CLASS_NAME,
  getElement(nonce?: string) {
    return (
      <style nonce={nonce} href={DISABLE_SCROLLBAR_CLASS_NAME} precedence="base-ui:low">
        {DISABLE_SCROLLBAR_CSS}
      </style>
    )
  },
}
