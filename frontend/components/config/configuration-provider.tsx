'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { EnvValidationDialog } from './env-validation-dialog'
import {
  type EnvConfig,
  type ServerValidationResult,
  parseEnvConfig,
  validateConfig,
  validateFullEnvironment,
  getClientEnvStatus,
  DEFAULT_CONFIG
} from '@/lib/config/env-config'
import { toast } from 'sonner'

interface ConfigurationContextType {
  config: EnvConfig
  isConfigured: boolean
  showConfigDialog: () => void
  hideConfigDialog: () => void
  updateConfig: (newConfig: Partial<EnvConfig>) => void
  missingVars: string[]
  recommendedVars: string[]
  serverValidation?: ServerValidationResult
  refreshServerValidation: (config?: EnvConfig) => Promise<void>
  isValidatingServer: boolean
  clientEnvStatus: { present: string[]; missing: string[]; values: Record<string, string> }
}

const ConfigurationContext = createContext<ConfigurationContextType | null>(null)

export function useConfiguration() {
  const context = useContext(ConfigurationContext)
  if (!context) {
    throw new Error('useConfiguration must be used within ConfigurationProvider')
  }
  return context
}

interface ConfigurationProviderProps {
  children: ReactNode
}

export function ConfigurationProvider({ children }: ConfigurationProviderProps) {
  const [config, setConfig] = useState<EnvConfig>(DEFAULT_CONFIG)
  const [showDialog, setShowDialog] = useState(false)
  const [missingVars, setMissingVars] = useState<string[]>([])
  const [recommendedVars, setRecommendedVars] = useState<string[]>([])
  const [isConfigured, setIsConfigured] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)
  const [serverValidation, setServerValidation] = useState<ServerValidationResult>()
  const [isValidatingServer, setIsValidatingServer] = useState(false)
  const [clientEnvStatus, setClientEnvStatus] = useState<{ present: string[]; missing: string[]; values: Record<string, string> }>({
    present: [],
    missing: [],
    values: {}
  })

  const refreshServerValidation = async (configToUse?: EnvConfig) => {
    if (typeof window === 'undefined') return // Skip on server

    setIsValidatingServer(true)
    try {
      const currentConfig = configToUse || config
      const fullValidation = await validateFullEnvironment(currentConfig)
      setServerValidation(fullValidation.serverSide)
    } catch (error) {
      console.warn('Failed to validate server environment:', error)
      setServerValidation(undefined)
    } finally {
      setIsValidatingServer(false)
    }
  }

  // Initialize configuration on mount
  useEffect(() => {
    const initializeConfig = async () => {
      const envConfig = parseEnvConfig()
      const validation = validateConfig(envConfig)
      const clientStatus = getClientEnvStatus()

      setConfig(envConfig)
      setMissingVars(validation.missing)
      setRecommendedVars(validation.recommended)
      setIsConfigured(validation.valid)
      setClientEnvStatus(clientStatus)

      // Show dialog if not configured and not using defaults
      if (!validation.valid && !envConfig.isDefaults) {
        setShowDialog(true)
      }

      // Load server-side validation if in browser
      if (typeof window !== 'undefined') {
        await refreshServerValidation(envConfig)
      }

      setIsInitialized(true)
    }

    initializeConfig()
  }, [])

  const showConfigDialog = () => {
    setShowDialog(true)
  }

  const hideConfigDialog = () => {
    setShowDialog(false)
  }

  const updateConfig = (newConfig: Partial<EnvConfig>) => {
    const updatedConfig = { ...config, ...newConfig }
    const validation = validateConfig(updatedConfig)

    setConfig(updatedConfig)
    setMissingVars(validation.missing)
    setRecommendedVars(validation.recommended)
    setIsConfigured(validation.valid)

    if (validation.valid) {
      toast.success('Configuration updated successfully!')

      // Store configuration in localStorage for development
      if (typeof window !== 'undefined') {
        localStorage.setItem('web3-app-config', JSON.stringify(updatedConfig))
      }
    } else {
      toast.error(`Configuration incomplete: ${validation.missing.join(', ')}`)
    }
  }

  // Load configuration from localStorage on client
  useEffect(() => {
    if (typeof window !== 'undefined' && isInitialized) {
      const savedConfig = localStorage.getItem('web3-app-config')
      if (savedConfig) {
        try {
          const parsedConfig = JSON.parse(savedConfig) as EnvConfig
          const validation = validateConfig(parsedConfig)

          if (validation.valid) {
            setConfig(parsedConfig)
            setIsConfigured(true)
            setMissingVars([])
            setRecommendedVars([])
            setShowDialog(false)
          }
        } catch (error) {
          console.warn('Failed to parse saved configuration:', error)
          localStorage.removeItem('web3-app-config')
        }
      }
    }
  }, [isInitialized])

  const contextValue: ConfigurationContextType = {
    config,
    isConfigured,
    showConfigDialog,
    hideConfigDialog,
    updateConfig,
    missingVars,
    recommendedVars,
    serverValidation,
    refreshServerValidation,
    isValidatingServer,
    clientEnvStatus
  }

  // Show loading spinner while initializing
  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-r-transparent" />
        </div>
      </div>
    )
  }

  return (
    <ConfigurationContext.Provider value={contextValue}>
      {children}

      {/* Environment Validation Dialog */}
      <EnvValidationDialog
        open={showDialog}
        onClose={hideConfigDialog}
        serverValidation={serverValidation}
        clientEnvStatus={clientEnvStatus}
      />
    </ConfigurationContext.Provider>
  )
}