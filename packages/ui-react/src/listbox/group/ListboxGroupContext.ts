'use client'
import * as React from 'react'

/** Sets the id of the enclosing Listbox.Group's label. */
export const ListboxGroupContext = React.createContext<
  React.Dispatch<React.SetStateAction<string | undefined>> | undefined
>(undefined)
