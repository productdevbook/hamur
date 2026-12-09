'use client'
import * as React from 'react'

export const SelectGroupContext = React.createContext<
  React.Dispatch<React.SetStateAction<string | undefined>> | undefined
>(undefined)
