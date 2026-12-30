import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import laravel from "laravel-vite-plugin";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    react: ["react", "react-dom", "@tanstack/react-query"],
                    forms: [
                        "react-hook-form",
                        "zod",
                        "@hookform/resolvers/zod",
                    ],
                },
            },
        },
    },
    plugins: [
        react(),
        tailwind(),
        laravel({ input: ["resources/js/main.tsx"], refresh: true }),
    ],
});
