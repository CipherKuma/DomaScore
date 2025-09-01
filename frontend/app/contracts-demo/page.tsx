'use client'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
// import { 
//   CounterInterface, 
//   ERC20FreeMintInterface, 
//   ERC721FreeMintInterface 
// } from '@/components/web3/contracts'
import { ConnectWallet } from '@/components/web3'
import { useBalance, useEnsName, useEnsAvatar } from 'wagmi'
import { useAppKit, useAppKitAccount, useAppKitNetwork } from '@reown/appkit/react'

export default function ContractsDemoPage() {
  const { address, isConnected } = useAppKitAccount()
  const { caipNetwork } = useAppKitNetwork()

  // Safe AppKit usage with error handling
  let appKitOpen = () => console.warn('AppKit not available')
  let disconnect = () => console.warn('AppKit not available')
  try {
    const { open, disconnect: appKitDisconnect } = useAppKit()
    appKitOpen = open
    disconnect = appKitDisconnect
  } catch (error) {
    console.warn('AppKit not yet initialized:', error)
  }
  const { data: balance } = useBalance({ address })
  const { data: ensName } = useEnsName({ address })
  const { data: ensAvatar } = useEnsAvatar({ name: ensName || undefined })

  // Generate DiceBear avatar URL using address as seed
  const avatarUrl = address ? `https://api.dicebear.com/7.x/pixel-art/svg?seed=${address}` : undefined
  
  const chainId = chain?.id
  return (
    <div className="container mx-auto py-10 px-4 max-w-6xl">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold mb-4">Contract Interfaces Demo</h1>
        <p className="text-lg text-muted-foreground mb-6">
          Interact with deployed smart contracts on supported networks
        </p>
        
        {/* Wallet Connection */}
        <div className="flex justify-center mb-8">
          <ConnectWallet 
            address={address}
            chainId={chainId}
            isConnected={isConnected}
            balance={balance?.formatted}
            ensName={ensName || undefined}
            ensAvatar={avatarUrl}
            onConnect={appKitOpen}
            onDisconnect={disconnect}
            showBalance={true}
            showChainSelector={true}
          />
        </div>
      </div>

      {/* Contract Interfaces */}
      <Tabs defaultValue="counter" className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-8">
          <TabsTrigger value="counter">Counter</TabsTrigger>
          <TabsTrigger value="erc20">ERC20 Token</TabsTrigger>
          <TabsTrigger value="erc721">ERC721 NFT</TabsTrigger>
        </TabsList>
        
        <TabsContent value="counter" className="flex justify-center">
          <div className="text-center p-8">
            <p className="text-muted-foreground">Counter interface component coming soon</p>
          </div>
        </TabsContent>
        
        <TabsContent value="erc20" className="flex justify-center">
          <div className="text-center p-8">
            <p className="text-muted-foreground">ERC20 interface component coming soon</p>
          </div>
        </TabsContent>
        
        <TabsContent value="erc721" className="flex justify-center">
          <div className="text-center p-8">
            <p className="text-muted-foreground">ERC721 interface component coming soon</p>
          </div>
        </TabsContent>
      </Tabs>

    </div>
  )
}