import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { ThemeProvider } from 'next-themes'
import { headers } from 'next/headers'
import './globals.css'
import { Toaster } from '@/components/ui/sonner'
import { Navbar } from '@/components/layout/navbar'
import { ConfigurationProvider } from '@/components/config/configuration-provider'
import { ConfigurationGuard } from '@/components/config/configuration-guard'
import { DynamicProviders } from '@/components/providers/dynamic-providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_APP_NAME || 'Web3 App',
  description: process.env.NEXT_PUBLIC_APP_DESCRIPTION || 'A comprehensive Web3 application powered by Reown AppKit',
  icons: {
    icon: process.env.NEXT_PUBLIC_APP_ICON || '/logo.png',
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const headersList = await headers()
  const cookies = headersList.get('cookie')

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <ConfigurationProvider>
            <ConfigurationGuard>
              <DynamicProviders cookies={cookies}>
                <Navbar />
                {children}
                <Toaster />
              </DynamicProviders>
            </ConfigurationGuard>
          </ConfigurationProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}