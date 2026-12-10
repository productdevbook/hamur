const open = { 'data-open': '' }
const closed = { 'data-closed': '' }

export const triggerOpenStateMapping = {
  open: (value: boolean) => (value ? { 'data-popup-open': '' } : null),
}

export const pressableTriggerOpenStateMapping = {
  open: (value: boolean) => (value ? { 'data-popup-open': '', 'data-pressed': '' } : null),
}

export const popupStateMapping = {
  open: (value: boolean) => (value ? open : closed),
  anchorHidden: (value: boolean) => (value ? { 'data-anchor-hidden': '' } : null),
}

/** Maps the `checked` state of a checkbox or radio item. */
export const checkedItemStateMapping = {
  checked: (value: boolean): Record<string, string> =>
    value ? { 'data-checked': '' } : { 'data-unchecked': '' },
  transitionStatus: (value: string | undefined): Record<string, string> | null => {
    if (value === 'starting') {
      return { 'data-starting-style': '' }
    }
    return value === 'ending' ? { 'data-ending-style': '' } : null
  },
}

export const popupTransitionStateMapping = {
  ...popupStateMapping,
  transitionStatus(value: string | undefined): Record<string, string> | null {
    if (value === 'starting') {
      return { 'data-starting-style': '' }
    }
    return value === 'ending' ? { 'data-ending-style': '' } : null
  },
}

export const dialogStateAttributesMapping = {
  ...popupTransitionStateMapping,
  nestedDialogOpen: (value: boolean) => (value ? { 'data-nested-dialog-open': '' } : null),
}
