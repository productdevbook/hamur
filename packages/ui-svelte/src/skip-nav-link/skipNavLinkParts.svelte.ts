type Props = Record<string | symbol, any>

/** The link's `href` is the target's fragment: an `href` the author passes is left out. */
export function useSkipNavLinkRoot(
  _instance: unknown,
  _uid: string,
  _options: () => Props,
  rest: () => Props,
) {
  return () => {
    const { href: _href, ...others } = rest()
    return others
  }
}
