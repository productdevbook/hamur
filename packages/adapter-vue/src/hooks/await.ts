export function useDeferred<T>(promise: T): Promise<Awaited<T>> {
  return Promise.resolve(promise) as Promise<Awaited<T>>
}
