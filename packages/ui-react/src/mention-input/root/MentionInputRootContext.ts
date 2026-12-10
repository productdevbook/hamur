'use client'
import * as React from 'react'

/** The Root's `inputRef`, which the Input takes. */
export const MentionInputRootContext = React.createContext<
  React.Ref<HTMLTextAreaElement | HTMLInputElement> | undefined
>(undefined)
