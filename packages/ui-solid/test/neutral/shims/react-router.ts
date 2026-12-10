function notReachable(): never {
  throw new Error('Not reachable in Solid: `react-router` renders React components.')
}

// The real module reads React hooks the neutral `react` does not have, which stops the file loading.
export const MemoryRouter = notReachable
export const Route = notReachable
export const Routes = notReachable
export const Link = notReachable
export const useLocation = notReachable
