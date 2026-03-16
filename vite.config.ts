import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    // Prevent multiple React instances (can break hooks and libraries like react-query)
    dedupe: [
      "react",
      "react-dom",
      // Some deps import these entrypoints directly; dedupe them as well
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "react-dom/client",
    ],
  },
  optimizeDeps: {
    // Force Vite to prebundle React consistently to avoid hook dispatcher null issues
    include: ["react", "react-dom", "react/jsx-runtime", "@tanstack/react-query"],
  },
}));
