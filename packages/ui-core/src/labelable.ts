import type { Props } from './props'

type LabelSource = HTMLElement & { labels?: NodeListOf<HTMLLabelElement> | null | undefined }

function findAssociatedLabel(labelSource?: LabelSource | null) {
  if (!labelSource) {
    return undefined
  }

  // Fast path before the expensive `.labels` read.
  const parent = labelSource.parentElement
  if (parent && parent.tagName === 'LABEL') {
    return parent as HTMLLabelElement
  }

  const controlId = labelSource.id
  if (controlId) {
    const nextSibling = labelSource.nextElementSibling as HTMLLabelElement | null
    if (nextSibling && nextSibling.htmlFor === controlId) {
      return nextSibling
    }
  }

  // Reading `labels[0]` walks the whole tree for `<label>` elements, once per control: mounting
  // 1000 switches spent three quarters of its time here. A label is only associated through an
  // ancestor `<label>` or a `for` attribute naming the control's id, so look for those directly
  // and only read `labels` (which orders several matches) when one exists.
  const root = labelSource.getRootNode() as Partial<ParentNode>
  const hasAncestorLabel = labelSource.closest?.('label') != null
  const hasLabelFor =
    controlId !== '' &&
    root.querySelector?.(`label[for="${controlId.replace(/["\\]/g, '\\$&')}"]`) != null
  if (!hasAncestorLabel && !hasLabelFor) {
    return undefined
  }

  return labelSource.labels?.[0]
}

export function getAriaLabelledBy(labelSource?: LabelSource | null, generatedLabelId?: string) {
  const label = findAssociatedLabel(labelSource)
  if (!label) {
    return undefined
  }
  if (!label.id && generatedLabelId) {
    label.id = generatedLabelId
  }
  return label.id || undefined
}

export function pickControlId(
  registrations: Map<symbol, string | null>,
  previous: string | null | undefined,
) {
  if (registrations.size === 0) {
    return previous
  }
  let next: string | null | undefined
  for (const id of registrations.values()) {
    // Keep the current selection while it is still registered.
    if (id === previous) {
      return previous
    }
    if (next === undefined) {
      next = id
    }
  }
  return next
}

export function mergeDescribedBy(
  externalProps: Props,
  parentMessageIds: string[],
  messageIds: string[],
) {
  const external = externalProps['aria-describedby']
  const ids: string[] = external ? external.split(' ') : []
  ids.push(...parentMessageIds, ...messageIds)
  return { ...externalProps, 'aria-describedby': Array.from(new Set(ids)).join(' ') || undefined }
}
