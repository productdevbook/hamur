import { getContext, setContext } from 'svelte'

type Props = Record<string, any>

const SOURCE = Symbol('CitationSource')

export function useCitationRootOptions(_options: unknown, uid: string) {
  const baseId = `base-ui-${uid}`
  return () => ({ baseId })
}

const labelling = (rest: Props) => ({
  'aria-label': rest['aria-label'],
  'aria-labelledby': rest['aria-labelledby'],
})

export function useCitationPager(slotProps: () => Props, restProps: () => Props) {
  return { slot: () => ({ ...slotProps(), ...labelling(restProps()) }), rest: restProps }
}

export function useCitationNoteRef(slotProps: () => Props, restProps: () => Props, uid: string) {
  return {
    slot: () => {
      const rest = restProps()
      return {
        ...slotProps(),
        ...labelling(rest),
        id: rest.id,
        key: (rest.id as string | undefined) ?? `base-ui-${uid}`,
      }
    },
    rest: restProps,
  }
}

export function useCitationPage(slotProps: () => Props, restProps: () => Props, uid: string) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest: restProps }
}

export function useCitationListItem(slotProps: () => Props, restProps: () => Props, uid: string) {
  setContext(SOURCE, () => slotProps().source)
  return useCitationPage(slotProps, restProps, uid)
}

export function useCitationSource(): () => string {
  const source = getContext<(() => string) | undefined>(SOURCE)
  if (!source) {
    throw new Error('Base UI: <Citation.BackLink> must be placed within <Citation.ListItem>.')
  }
  return source
}

export function useCitationBackLink(slotProps: () => Props, restProps: () => Props, uid: string) {
  const source = useCitationSource()
  return {
    slot: () => ({
      ...slotProps(),
      ...labelling(restProps()),
      source: source(),
      key: uid,
    }),
    rest: restProps,
  }
}
