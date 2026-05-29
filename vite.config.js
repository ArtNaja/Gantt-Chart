import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // เพิ่มบรรทัดนี้เข้าไป (ใส่ชื่อ Repo ของคุณให้เป๊ะๆ)
  base: '/Gantt-Chart/',
  plugins: [
    react(),
    tailwindcss(),
  ],
})