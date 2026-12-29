import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "^/pulsetrack-api/v1/track/batch$": {
        target: "https://pulse-track-tau.vercel.app",
        changeOrigin: true,
        // Server-to-server dev relay for the public ingestion route only.
        configure: (proxy) => {
          proxy.on("proxyReq", (request) => {
            request.removeHeader("cookie");
            request.removeHeader("authorization");
            request.removeHeader("referer");
            request.removeHeader("origin");
          });
        },
        rewrite: (path) => path.replace(/^\/pulsetrack-api/, "/api"),
      },
    },
  },
})
