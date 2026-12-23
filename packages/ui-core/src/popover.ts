/** An `announce` popup keeps focus on its trigger and speaks its text, so a control inside is lost. */
export function getPopoverAnnounceControlWarning() {
  return (
    'Base UI: A Popover with `announce` opened with a focusable element inside its popup. Focus ' +
    'stays on the trigger and only the text is spoken, so screen reader users are not told of the ' +
    'element. Remove `announce` from <Popover.Root>, or keep the popup to text.'
  )
}

/** An `announce` popup never takes focus, which a modal one has to. */
export function getPopoverAnnounceModalWarning() {
  return (
    'Base UI: <Popover.Root> has both `announce` and `modal`. A modal popup takes focus and an ' +
    'announced one leaves it on the trigger, so keyboard users are kept away from the page with ' +
    'nothing to focus. Remove one of the two props.'
  )
}
