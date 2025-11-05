/** @type {import('next').NextConfig} */
const path = require('path');
const webpack = require('webpack');

const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: {
    domains: ['avatars.githubusercontent.com'],
  },
  // experimental: {
  //   serverActions: true,
  // },
  webpack: (config, { isServer }) => {
    // Apply IgnorePlugin to ALL webpack builds
    // Server-side code runs in Node.js directly, so this won't affect API routes
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^fsevents$/,
      })
    );

    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^chokidar$/,
      })
    );

    // Only for client-side builds
    if (!isServer) {
      // Alias problematic modules to empty stubs for client bundle
      config.resolve.alias = {
        ...config.resolve.alias,
        'nunjucks': path.resolve(__dirname, 'empty-stub.js'),
        'chokidar': path.resolve(__dirname, 'empty-stub.js'),
        'fsevents': path.resolve(__dirname, 'empty-stub.js'),
      };

      // Set node-specific fallbacks to false
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        fsevents: false,
      };

      // Suppress warnings
      config.ignoreWarnings = [
        ...(config.ignoreWarnings || []),
        {
          module: /fsevents/,
        },
        {
          module: /chokidar/,
        },
        {
          module: /nunjucks/,
        },
        {
          message: /require\.extensions/,
        },
      ];
    }

    return config;
  },
}

module.exports = nextConfig
