import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fix workspace root detection warning
  outputFileTracingRoot: __dirname,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  typescript: {
    // Temporarily ignore build errors due to @ethereumjs/tx issue in dependencies
    ignoreBuildErrors: true,
  },
  eslint: {
    // During production builds, do not run ESLint
    ignoreDuringBuilds: true,
  },
  webpack: (config, { isServer }) => {
    // Fix for MetaMask SDK React Native dependencies in web environment
    config.resolve.fallback = {
      ...config.resolve.fallback,
      '@react-native-async-storage/async-storage': false,
    };

    // Ignore specific modules that aren't needed in web environment
    config.resolve.alias = {
      ...config.resolve.alias,
      '@react-native-async-storage/async-storage': false,
    };

    return config;
  },
};

export default nextConfig;
