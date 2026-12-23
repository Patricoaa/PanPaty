import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Rutas relativas: la app funciona aunque se publique dentro de una subcarpeta.
  base: './',
  plugins: [react()],
})
