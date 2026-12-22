/** The URL the handler with `id` answers. */
export function functionURL(baseURL: string, id: string): string {
  return `${baseURL.replace(/\/*$/, "/")}_hamur/fn/${id}`
}
