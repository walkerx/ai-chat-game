/**
 * Next.js Configuration for AI Chat Game
 *
 * This configuration handles:
 * - Client-side exclusion of server-only native modules (fsevents, chokidar, nunjucks)
 * - Development and production optimizations
 * - Static asset handling
 *
 * @type {import('next').NextConfig}
 */
const path = require('path');
const webpack = require('webpack');

/**
 * Constants for webpack configuration
 * Centralized to improve maintainability and reduce magic numbers
 */
const WEBPACK_CONSTANTS = {
  // Native modules that should be excluded from client bundle
  EXCLUDED_MODULES: {
    NUNJUCKS: 'nunjucks',
    CHOKIDAR: 'chokidar',
    FSEVENTS: 'fsevents',
  },

  // Warning patterns to suppress (prevention of noisy build logs)
  IGNORE_WARNINGS: {
    fsevents: /fsevents/,
    chokidar: /chokidar/,
    nunjucks: /nunjucks/,
    requireExtensions: /require\.extensions/,
  },

  // Node.js polyfills to disable for client bundle
  NODE_POLYFILLS: {
    fs: false,
    path: false,
    os: false,
    fsevents: false,
  },
};

/**
 * Webpack configuration customizer
 * Handles client-server bundle differences for optimal performance
 *
 * @param {webpack.Configuration} config - Next.js webpack config
 * @param {{ isServer: boolean }} context - Build context
 * @returns {webpack.Configuration} Modified webpack config
 */
function webpackConfigurator(config, { isServer }) {
  // Phase 1: Apply IgnorePlugin for server-only native modules
  // This prevents webpack from trying to bundle platform-specific modules
  applyIgnorePlugins(config);

  // Phase 2: Client-side specific configuration
  // Only applies to client bundle, not server-side rendering
  if (!isServer) {
    configureClientBundle(config);
  }

  return config;
}

/**
 * Apply IgnorePlugin to exclude server-only native modules
 * Ignored modules won't be resolved or bundled, preventing build errors
 *
 * @param {webpack.Configuration} config
 */
function applyIgnorePlugins(config) {
  const { EXCLUDED_MODULES } = WEBPACK_CONSTANTS;

  config.plugins.push(
    new webpack.IgnorePlugin({
      resourceRegExp: new RegExp(`^${EXCLUDED_MODULES.FSEVENTS}$`),
    })
  );

  config.plugins.push(
    new webpack.IgnorePlugin({
      resourceRegExp: new RegExp(`^${EXCLUDED_MODULES.CHOKIDAR}$`),
    })
  );

  // Note: nunjucks is handled via alias below for client bundle
  // This IgnorePlugin approach prevents even attempting to resolve these modules
}

/**
 * Configure client-side bundle specific settings
 * Replaces problematic imports with empty stubs and disables node polyfills
 *
 * @param {webpack.Configuration} config
 */
function configureClientBundle(config) {
  const { EXCLUDED_MODULES, NODE_POLYFILLS, IGNORE_WARNINGS } = WEBPACK_CONSTANTS;

  // Create absolute path to empty stub module
  const emptyStubPath = path.resolve(__dirname, 'empty-stub.js');

  // Replace problematic module imports with empty stubs
  // This ensures client bundle doesn't include any server-only dependencies
  config.resolve.alias = {
    ...config.resolve.alias,
    [EXCLUDED_MODULES.NUNJUCKS]: emptyStubPath,
    [EXCLUDED_MODULES.CHOKIDAR]: emptyStubPath,
    [EXCLUDED_MODULES.FSEVENTS]: emptyStubPath,
  };

  // Disable Node.js polyfills that are not available in browser
  // This reduces bundle size and prevents runtime errors
  config.resolve.fallback = {
    ...config.resolve.fallback,
    ...NODE_POLYFILLS,
  };

  // Suppress warnings about ignored modules
  // Prevents build logs from being cluttered with expected warnings
  config.ignoreWarnings = [
    ...(config.ignoreWarnings || []),
    { module: IGNORE_WARNINGS.fsevents },
    { module: IGNORE_WARNINGS.chokidar },
    { module: IGNORE_WARNINGS.nunjucks },
    { message: IGNORE_WARNINGS.requireExtensions },
  ];
}

/**
 * Main Next.js configuration object
 * Defines build behavior and optimizations
 */
const nextConfig = {
  // Enable React's strict mode for catching common mistakes
  // Catches issues like using state incorrectly and warns about deprecated APIs
  // Note: In dev mode, StrictMode doubles API calls intentionally (this is normal)
  reactStrictMode: true,

  // Enable SWC minification for smaller bundle sizes
  // SWC is faster than Terser and provides equivalent or better compression
  swcMinify: true,

  // Image optimization configuration
  // Allows images from specified domains for optimization
  images: {
    domains: ['avatars.githubusercontent.com'],
  },

  // Experimental features (commented out - ready for future use)
  // Uncomment and configure as needed for new Next.js features
  // experimental: {
  //   serverActions: true,
  // },

  // Webpack customization
  // Handle server-client bundle differences
  webpack: webpackConfigurator,
};

module.exports = nextConfig;


// Injected content via Sentry wizard below

const { withSentryConfig } = require("@sentry/nextjs");

module.exports = withSentryConfig(
  module.exports,
  {
    // For all available options, see:
    // https://www.npmjs.com/package/@sentry/webpack-plugin#options

    org: "none-3is",
    project: "javascript-nextjs",

    // Only print logs for uploading source maps in CI
    silent: !process.env.CI,

    // For all available options, see:
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

    // Upload a larger set of source maps for prettier stack traces (increases build time)
    widenClientFileUpload: true,

    // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
    // This can increase your server load as well as your hosting bill.
    // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
    // side errors will fail.
    // tunnelRoute: "/monitoring",

    // Automatically tree-shake Sentry logger statements to reduce bundle size
    disableLogger: true,

    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,
  }
);
