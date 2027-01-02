import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { localAdminAccess } from "./scripts/localAdminAccess";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  if(command==="build" && !process.env.VITE_R2_WORKER_URL){
    const root=path.resolve(__dirname,".env")
    if(existsSync(root)){
      const defaults=parseEnv(readFileSync(root,"utf8"))
      for(const key of ["VITE_R2_WORKER_URL","VITE_R2_PUBLIC_BASE"]){
        if(defaults[key])process.env[key]=defaults[key]
        else if(key==="VITE_R2_PUBLIC_BASE")process.env[key]=""
      }
    }
  }
  return {
  base: "/",
  server: {
    host: true,
    port: 5173,
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.dev.vars*", "**/backups/**"] },
  },
  plugins: [localAdminAccess(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    emptyOutDir: false,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-supabase": ["@supabase/supabase-js"],
          "vendor-motion": ["framer-motion"],
          "vendor-icons": ["lucide-react"],
        },
      },
    },
  },
}
});
