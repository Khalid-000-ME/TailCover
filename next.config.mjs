/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @anchor-lang/core is CJS; keep it on the bundler's transpile path.
  transpilePackages: ["@pm-amm/sdk"],
  // Routes read data/ at runtime with computed paths, so tracing cannot see it.
  outputFileTracingIncludes: { "/**": ["./data/**/*.json", "./data/**/*.jsonl"] },
  outputFileTracingExcludes: { "/**": ["./data/runtime/**"] },

  webpack: (config, { isServer }) => {
    if (!isServer) {
      // @anchor-lang/core's browser build still references Node built-ins it
      // never calls at runtime. Stub them in the CLIENT bundle only — the API
      // routes and the keeper genuinely need real fs/path/crypto.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        crypto: false,
      };
    }
    return config;
  },
};
export default nextConfig;
