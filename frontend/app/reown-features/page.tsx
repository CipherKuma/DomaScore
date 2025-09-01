import { ReownFeaturesShowcase } from '@/components/web3/reown/reown-features-showcase'

export default function ReownFeaturesPage() {
  return (
    <div className="container mx-auto py-10 px-4 max-w-6xl">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold mb-4">Reown AppKit Features</h1>
        <p className="text-lg text-muted-foreground mb-6">
          Explore all the advanced Web3 features powered by Reown AppKit with custom UI components
        </p>
      </div>

      {/* Features Showcase */}
      <ReownFeaturesShowcase />
    </div>
  )
}