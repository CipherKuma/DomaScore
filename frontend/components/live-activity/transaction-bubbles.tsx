'use client'

import React, { useState, useEffect, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { DollarSign, TrendingUp, Sparkles } from 'lucide-react'
import { type RealTimeEvent } from '@/lib/websocket-client'

interface TransactionBubble extends RealTimeEvent {
  x: number
  y: number
  size: number
  color: string
  icon: React.ReactNode
  lifespan: number
}

interface TransactionBubblesProps {
  events: RealTimeEvent[]
  isConnected: boolean
  maxBubbles?: number
}

const TransactionBubbles = memo(({ events, isConnected, maxBubbles = 20 }: TransactionBubblesProps) => {
  const [bubbles, setBubbles] = useState<TransactionBubble[]>([])

  // Calculate bubble properties based on transaction data
  const createBubbleFromEvent = useCallback((event: RealTimeEvent): TransactionBubble => {
    const price = event.price || Math.random() * 100 + 10

    // Size calculation (logarithmic scale, 40px to 120px)
    const size = Math.max(40, Math.min(120, 40 + Math.log10(price) * 20))

    // Color based on price and type
    let color = 'bg-blue-500/70'
    let icon = <DollarSign className="h-4 w-4" />

    if (price > 100) {
      color = 'bg-amber-500/70'
      icon = <Sparkles className="h-4 w-4" />
    } else if (price > 50) {
      color = 'bg-emerald-500/70'
      icon = <TrendingUp className="h-4 w-4" />
    }

    // Special handling for high-value transactions
    if (event.type === 'TOKEN_PURCHASED' && price > 150) {
      color = 'bg-gradient-to-br from-purple-500/80 to-pink-500/80'
      icon = <Sparkles className="h-5 w-5" />
    }

    return {
      ...event,
      x: Math.random() * 80 + 10, // 10% to 90% of screen width
      y: 100, // Start from bottom
      size,
      color,
      icon,
      lifespan: Date.now() + 15000 // 15 seconds lifespan
    }
  }, [])

  // Add new bubbles when events come in
  useEffect(() => {
    if (!events.length || !isConnected) return

    const latestEvent = events[0]
    if (!latestEvent) return

    setBubbles(prevBubbles => {
      // Remove expired bubbles
      const currentTime = Date.now()
      const activeBubbles = prevBubbles.filter(bubble => bubble.lifespan > currentTime)

      // Check if this event already exists as a bubble
      const existingBubble = activeBubbles.find(bubble => bubble.id === latestEvent.id)
      if (existingBubble) return activeBubbles

      // Create new bubble from event
      const newBubble = createBubbleFromEvent(latestEvent)

      // Limit number of bubbles
      const allBubbles = [newBubble, ...activeBubbles]
      return allBubbles.slice(0, maxBubbles)
    })
  }, [events, isConnected, createBubbleFromEvent, maxBubbles])

  // Cleanup expired bubbles periodically
  useEffect(() => {
    const interval = setInterval(() => {
      setBubbles(prevBubbles => {
        const currentTime = Date.now()
        return prevBubbles.filter(bubble => bubble.lifespan > currentTime)
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  const handleBubbleClick = useCallback((bubble: TransactionBubble) => {
    // Show transaction details in a toast or modal
    const details = `${bubble.domain} - ${bubble.price} ${bubble.currency || 'ETH'}`
    console.log('Transaction details:', details)

    // Remove clicked bubble
    setBubbles(prev => prev.filter(b => b.id !== bubble.id))
  }, [])

  if (!isConnected) {
    return null
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-[1] overflow-hidden">
      <AnimatePresence>
        {bubbles.map((bubble) => (
          <motion.div
            key={bubble.id}
            className={`absolute pointer-events-auto cursor-pointer rounded-full ${bubble.color} backdrop-blur-sm border border-white/20 flex items-center justify-center text-white shadow-lg hover:scale-110 transition-transform`}
            style={{
              width: bubble.size,
              height: bubble.size,
              left: `${bubble.x}%`,
            }}
            initial={{
              y: window.innerHeight + bubble.size,
              opacity: 0,
              scale: 0.5,
              rotate: 0,
            }}
            animate={{
              y: -bubble.size - 100,
              opacity: [0, 1, 1, 0.8, 0],
              scale: [0.5, 1, 1, 0.9, 0.7],
              rotate: [0, 5, -5, 3, 0],
              x: [0, 20, -10, 15, 0], // Slight horizontal drift
            }}
            exit={{
              opacity: 0,
              scale: 0.3,
              transition: { duration: 0.3 }
            }}
            transition={{
              duration: 12 + Math.random() * 6, // 12-18 seconds
              ease: "easeOut",
              times: [0, 0.1, 0.7, 0.9, 1], // Timing for opacity changes
            }}
            onClick={() => handleBubbleClick(bubble)}
            whileHover={{
              scale: 1.2,
              transition: { duration: 0.2 }
            }}
            whileTap={{
              scale: 0.9,
              transition: { duration: 0.1 }
            }}
          >
            {/* Bubble Content */}
            <div className="flex flex-col items-center justify-center text-center">
              <div className="mb-1">
                {bubble.icon}
              </div>
              {bubble.size > 60 && (
                <>
                  <div className="text-xs font-bold truncate max-w-[80px]">
                    {bubble.domain}
                  </div>
                  <div className="text-xs opacity-90">
                    {bubble.price?.toFixed(1)} {bubble.currency || 'ETH'}
                  </div>
                </>
              )}
            </div>

            {/* Bubble Glow Effect */}
            <div className="absolute inset-0 rounded-full bg-white/10 animate-pulse" />

            {/* Special effects for high-value transactions */}
            {(bubble.price || 0) > 100 && (
              <motion.div
                className="absolute inset-0 rounded-full border-2 border-yellow-400/50"
                animate={{
                  scale: [1, 1.3, 1],
                  opacity: [0.7, 0, 0.7],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Connection Status Indicator */}
      {isConnected && bubbles.length === 0 && (
        <motion.div
          className="absolute bottom-8 right-8 bg-black/70 text-white px-4 py-2 rounded-full text-sm backdrop-blur-sm"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Listening for transactions...
          </div>
        </motion.div>
      )}
    </div>
  )
})

TransactionBubbles.displayName = 'TransactionBubbles'

export default TransactionBubbles