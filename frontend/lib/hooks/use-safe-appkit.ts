'use client'

import { useEffect, useState } from 'react'
import { useAppKit } from '@reown/appkit/react'

/**
 * Safe wrapper for useAppKit that handles initialization timing
 */
export function useSafeAppKit() {
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    // Check if we're on client side and AppKit is available
    if (typeof window !== 'undefined') {
      setIsReady(true)
    }
  }, [])

  let appKit
  try {
    appKit = useAppKit()
  } catch (error) {
    // AppKit not yet initialized, return safe defaults
    appKit = {
      open: () => console.warn('AppKit not yet initialized'),
      close: () => console.warn('AppKit not yet initialized')
    }
  }

  return {
    ...appKit,
    isReady
  }
}