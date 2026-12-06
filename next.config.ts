import type { NextConfig } from 'next';

const isPages = process.env.GITHUB_PAGES === '1';
const basePath = isPages ? '/orbit-analytics' : '';

const nextConfig: NextConfig = {
  output: isPages ? 'export' : undefined,
  basePath: isPages ? basePath : undefined,
  trailingSlash: isPages ? true : undefined,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  images: { unoptimized: true },
};

export default nextConfig;
