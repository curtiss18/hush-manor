import { defineConfig } from "vite";
// base "./" is required: root-absolute URLs white-screen on a Board.
export default defineConfig({ base: "./", build: { minify: false, assetsInlineLimit: 200000 } });
