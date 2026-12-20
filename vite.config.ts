import { defineConfig } from "vite";

export default defineConfig(({ command, isPreview }) => ({
  // Production builds and previews target https://nmwael.github.io/arborea/; dev and BDD use root.
  base: command === "build" || isPreview ? "/arborea/" : "/",
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
}));
