export const createModel = <T extends object>(tree: T) => {
  const model = $state({ tree })
  return model
}
