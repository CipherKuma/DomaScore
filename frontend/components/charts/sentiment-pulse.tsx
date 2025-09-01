'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { motion, AnimatePresence } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus, Zap, Target, Sparkles } from 'lucide-react'
import CountUp from 'react-countup'

interface SentimentData {
  sentiment: 'bullish' | 'bearish' | 'neutral'
  confidence: number
  score: number
  prediction: string
  factors: Array<{
    name: string
    impact: number
    positive: boolean
  }>
  socialMentions: number
  newsScore: number
  technicalScore: number
  timestamp: string
}

interface SentimentPulseProps {
  domain: string
  className?: string
  size?: number
}

// Particle component for the pulse effect
const Particle = ({
  angle,
  distance,
  sentiment,
  delay
}: {
  angle: number
  distance: number
  sentiment: 'bullish' | 'bearish' | 'neutral'
  delay: number
}) => {
  const x = Math.cos(angle) * distance
  const y = Math.sin(angle) * distance

  const color = sentiment === 'bullish' ? '#10b981' : sentiment === 'bearish' ? '#ef4444' : '#f59e0b'

  return (
    <motion.div
      className="absolute w-2 h-2 rounded-full"
      style={{
        backgroundColor: color,
        left: '50%',
        top: '50%',
        marginLeft: x,
        marginTop: y,
      }}
      initial={{ scale: 0, opacity: 0 }}
      animate={{
        scale: [0, 1, 0],
        opacity: [0, 1, 0],
        x: [0, x * 1.5],
        y: [0, y * 1.5],
      }}
      transition={{
        duration: 3,
        repeat: Infinity,
        delay: delay,
        ease: "easeOut"
      }}
    />
  )
}

// Generate mock sentiment data
const generateSentimentData = (): SentimentData => {
  const sentiments: ('bullish' | 'bearish' | 'neutral')[] = ['bullish', 'bearish', 'neutral']
  const sentiment = sentiments[Math.floor(Math.random() * sentiments.length)]

  const factors = [
    { name: 'Social Media', impact: Math.random() * 30 + 20, positive: Math.random() > 0.4 },
    { name: 'News Coverage', impact: Math.random() * 25 + 15, positive: Math.random() > 0.3 },
    { name: 'Technical Analysis', impact: Math.random() * 20 + 10, positive: Math.random() > 0.5 },
    { name: 'Market Volume', impact: Math.random() * 35 + 25, positive: Math.random() > 0.4 },
    { name: 'Community Growth', impact: Math.random() * 30 + 20, positive: Math.random() > 0.6 },
  ]

  const confidence = Math.random() * 40 + 60 // 60-100%
  const score = sentiment === 'bullish' ? Math.random() * 30 + 70 :
                sentiment === 'bearish' ? Math.random() * 30 + 10 :
                Math.random() * 20 + 40

  return {
    sentiment,
    confidence,
    score,
    prediction: sentiment === 'bullish' ? 'Price likely to increase' :
                sentiment === 'bearish' ? 'Price may decrease' :
                'Price movement uncertain',
    factors: factors.slice(0, 4),
    socialMentions: Math.floor(Math.random() * 10000 + 5000),
    newsScore: Math.random() * 100,
    technicalScore: Math.random() * 100,
    timestamp: new Date().toISOString()
  }
}

const SentimentPulse: React.FC<SentimentPulseProps> = ({
  domain,
  className = '',
  size = 300
}) => {
  const [sentimentData, setSentimentData] = useState<SentimentData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Generate new sentiment data periodically
  useEffect(() => {
    const generateData = () => {
      setSentimentData(generateSentimentData())
      setIsLoading(false)
    }

    generateData()
    const interval = setInterval(generateData, 30000) // Update every 30 seconds

    return () => clearInterval(interval)
  }, [])

  const sentimentConfig = useMemo(() => {
    if (!sentimentData) return null

    const { sentiment, confidence, score } = sentimentData

    return {
      color: sentiment === 'bullish' ? '#10b981' : sentiment === 'bearish' ? '#ef4444' : '#f59e0b',
      icon: sentiment === 'bullish' ? TrendingUp : sentiment === 'bearish' ? TrendingDown : Minus,
      label: sentiment.charAt(0).toUpperCase() + sentiment.slice(1),
      bgColor: sentiment === 'bullish' ? 'from-emerald-500/20 to-green-500/20' :
               sentiment === 'bearish' ? 'from-red-500/20 to-rose-500/20' :
               'from-amber-500/20 to-yellow-500/20',
      ringColor: sentiment === 'bullish' ? 'border-emerald-500/30' :
                 sentiment === 'bearish' ? 'border-red-500/30' :
                 'border-amber-500/30'
    }
  }, [sentimentData])

  if (isLoading || !sentimentData || !sentimentConfig) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Market Sentiment</CardTitle>
          <CardDescription>Loading sentiment analysis...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const IconComponent = sentimentConfig.icon
  const radius = size / 2 - 40
  const particles = Array.from({ length: 12 }, (_, i) => ({
    angle: (i / 12) * Math.PI * 2,
    distance: radius * 0.8,
    delay: i * 0.3
  }))

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Market Sentiment
            </CardTitle>
            <CardDescription>
              AI-powered sentiment analysis for {domain}
            </CardDescription>
          </div>
          <Badge
            variant="secondary"
            className={`${
              sentimentData.sentiment === 'bullish' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200' :
              sentimentData.sentiment === 'bearish' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
              'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
            }`}
          >
            {sentimentConfig.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Pulse Ring Visualization */}
        <div className="flex justify-center">
          <div
            className="relative flex items-center justify-center"
            style={{ width: size, height: size }}
          >
            {/* Outer pulse rings */}
            <motion.div
              className={`absolute rounded-full border-2 ${sentimentConfig.ringColor}`}
              style={{ width: size - 20, height: size - 20 }}
              animate={{
                scale: [1, 1.1, 1],
                opacity: [0.3, 0.1, 0.3],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />

            <motion.div
              className={`absolute rounded-full border ${sentimentConfig.ringColor}`}
              style={{ width: size - 40, height: size - 40 }}
              animate={{
                scale: [1, 1.15, 1],
                opacity: [0.5, 0.1, 0.5],
              }}
              transition={{
                duration: 2.5,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.5
              }}
            />

            {/* Central circle */}
            <motion.div
              className={`relative rounded-full bg-gradient-to-br ${sentimentConfig.bgColor} backdrop-blur-sm border-2 ${sentimentConfig.ringColor} shadow-lg`}
              style={{ width: size / 2, height: size / 2 }}
              animate={{
                scale: [1, 1.05, 1],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              {/* Central content */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                <IconComponent
                  className="w-8 h-8 mb-2"
                  style={{ color: sentimentConfig.color }}
                />
                <div className="text-2xl font-bold" style={{ color: sentimentConfig.color }}>
                  <CountUp end={sentimentData.score} duration={2} decimals={1} />
                </div>
                <div className="text-xs text-muted-foreground">Sentiment Score</div>
                <div className="text-xs font-medium mt-1">
                  <CountUp end={sentimentData.confidence} duration={2} decimals={0} />% Confidence
                </div>
              </div>

              {/* Floating particles */}
              <AnimatePresence>
                {particles.map((particle, index) => (
                  <Particle
                    key={index}
                    angle={particle.angle}
                    distance={particle.distance}
                    sentiment={sentimentData.sentiment}
                    delay={particle.delay}
                  />
                ))}
              </AnimatePresence>
            </motion.div>
          </div>
        </div>

        {/* Sentiment Metrics */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="text-lg font-bold text-blue-600">
              <CountUp end={sentimentData.socialMentions} duration={2} separator="," />
            </div>
            <div className="text-xs text-muted-foreground">Social Mentions</div>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="text-lg font-bold text-purple-600">
              <CountUp end={sentimentData.newsScore} duration={2} decimals={1} />
            </div>
            <div className="text-xs text-muted-foreground">News Score</div>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="text-lg font-bold text-amber-600">
              <CountUp end={sentimentData.technicalScore} duration={2} decimals={1} />
            </div>
            <div className="text-xs text-muted-foreground">Technical Score</div>
          </div>
        </div>

        {/* Sentiment Factors */}
        <div className="space-y-3">
          <h4 className="font-semibold flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Key Factors
          </h4>
          {sentimentData.factors.map((factor, index) => (
            <motion.div
              key={factor.name}
              className="flex items-center justify-between p-3 rounded-lg bg-muted/20"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${
                  factor.positive ? 'bg-green-500' : 'bg-red-500'
                }`} />
                <span className="text-sm font-medium">{factor.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-sm text-muted-foreground">
                  {factor.impact.toFixed(1)}% impact
                </div>
                {factor.positive ? (
                  <TrendingUp className="w-3 h-3 text-green-500" />
                ) : (
                  <TrendingDown className="w-3 h-3 text-red-500" />
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* AI Prediction */}
        <div className="p-4 bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/30 dark:to-blue-950/30 rounded-lg">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            AI Prediction
          </h4>
          <p className="text-sm text-muted-foreground">
            {sentimentData.prediction}
          </p>
          <div className="text-xs text-muted-foreground mt-2">
            Last updated: {new Date(sentimentData.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default SentimentPulse