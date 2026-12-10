import type { NextConfig } from 'next';

// A static site: there is no server, and all SQL runs in the visitor's browser.
const nextConfig: NextConfig = {
  output: 'export',
  // Every route is a folder with index.html, which any static host can serve.
  trailingSlash: true,
  // Both settings stop `next dev` from writing AGENTS.md into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
