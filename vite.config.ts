import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Figma serves deployed code layers from its own path.
  base: process.env.FIGMA_PUBLIC_URL || "/",
  // Figma's dev proxy uses its own host name.
  server: process.env.FIGMA ? { allowedHosts: true } : undefined,
});
