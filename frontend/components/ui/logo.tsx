import Image from 'next/image'
import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
  size?: number
  width?: number
  height?: number
}

export function Logo({ className, size = 32, width, height }: LogoProps) {
  const logoWidth = width || size
  const logoHeight = height || size

  return (
    <Image
      src="/logo.png"
      alt="DomaScore"
      width={logoWidth}
      height={logoHeight}
      className={cn("object-contain", className)}
      priority
    />
  )
}