import type { NextConfig } from "next";

// Default Next.js behaviour on purpose (no cacheComponents): all data pages are client
// components that fetch from our API, so there is nothing to cache on the server.
const nextConfig: NextConfig = {};

export default nextConfig;
