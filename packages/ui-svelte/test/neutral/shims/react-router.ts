function notReachable(): never {
  throw new Error('Not reachable in Svelte: `react-router` renders React components.')
}

// The real module reads React hooks the neutral `react` does not have (`useOptimistic`), which
// stops the whole `MenuLinkItem` test file loading in the browser. Its router test is a divergence.
export const MemoryRouter = notReachable
export const Route = notReachable
export const Routes = notReachable
export const Link = notReachable
export const useLocation = notReachable
