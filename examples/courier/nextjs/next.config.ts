import type { NextConfig } from "next";

// StrictMode runs every effect twice under `next dev`, so each screen would call the API
// twice and the notifications would list calls a production build never makes.
const config: NextConfig = { reactStrictMode: false };

export default config;
