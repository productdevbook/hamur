/**
 * A pressable part's state key, out of its public state, that holds its user handlers while its
 * `disabled` does not (an InfiniteScroll Trigger while its side loads, a Button while its click
 * action is pending).
 */
export const HELD: unique symbol = Symbol.for('hamur.held')
