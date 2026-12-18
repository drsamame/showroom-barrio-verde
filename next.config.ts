import type { NextConfig } from "next";

// Versión estática (GitHub Pages): `npm run build:estatico`. Normal (servidor, panel y API): sin variables, igual que siempre.
const estatico = process.env.NEXT_PUBLIC_ESTATICO === "1";

const config: NextConfig = estatico
  ? { output: "export", basePath: process.env.NEXT_PUBLIC_BASE || undefined, trailingSlash: true, images: { unoptimized: true } }
  : {};

export default config;
