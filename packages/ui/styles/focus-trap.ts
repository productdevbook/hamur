// No shadcn item: hamur's Focus Trap, with its component ID as slug
// (docs/design/log/focus-trap.md, decision 54). The region has no look of its own; it takes focus
// (`tabindex="-1"`) only as a fallback, when it holds nothing tabbable, after a touch, or when the
// focused control goes away, so it draws no outline, as Dialog's popup does not.

/** The region: no outline when it holds focus itself. */
export const focusTrapClassName = 'outline-none'
