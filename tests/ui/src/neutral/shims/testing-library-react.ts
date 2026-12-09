/**
 * `@testing-library/react` for the neutral layer: the upstream files that import it only use its
 * queries (`screen`). The real module loads `react-dom`, which reads React internals the neutral
 * `react` does not have (in the browser the import fails).
 */
export * from '@testing-library/dom'
