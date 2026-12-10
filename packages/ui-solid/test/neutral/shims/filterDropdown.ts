function reactMirrorOnly(): never {
  throw new Error(
    'The FilterDropdown test helper renders the filter parts of the React mirror, which Solid does not have.',
  )
}

export {
  reactMirrorOnly as Root,
  reactMirrorOnly as Input,
  reactMirrorOnly as Clear,
  reactMirrorOnly as Empty,
  reactMirrorOnly as Popup,
  reactMirrorOnly as List,
}
