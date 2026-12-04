import type { NextConfig } from 'next';

try {
  process.loadEnvFile('../../.env');
} catch {
  // No deploy as variáveis já vêm do ambiente.
}

const nextConfig: NextConfig = {
  transpilePackages: ['tickets'],
};

export default nextConfig;
