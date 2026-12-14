import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { VitePWA } from "vite-plugin-pwa";

// `npm run dev:phone` serves over HTTPS on your Wi-Fi: phones only allow the
// camera, location sensors and AR on secure pages. The certificate is generated
// inside node_modules/.vite.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === "phone" && basicSsl(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png"],
      // the fonts too, so the app looks right with no signal
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"] },
      manifest: false, // we have our own manifest.json in /public
    }),
  ],
  // Sent with the pages. A hosting service needs the same ones set in its own settings.
  preview: {
    headers: { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin" },
  },
  server: {
    host: mode === "phone",
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
}));
