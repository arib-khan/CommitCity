import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({base:'./',plugins:[react(),tailwindcss()],build:{target:'chrome120',rollupOptions:{input:{index:'index.html',background:'src/background.ts'},output:{entryFileNames:chunk=>chunk.name==='background'?'background.js':'assets/[name]-[hash].js',chunkFileNames:'assets/[name]-[hash].js',assetFileNames:'assets/[name]-[hash][extname]'}}}})
