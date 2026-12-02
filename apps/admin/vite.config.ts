import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // Without the API address the bundler drops the whole portal and still "succeeds": stop here instead.
  if (command === 'build' && !loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Copy apps/admin/.env.example to .env, or set it in the environment.')
  }
  return {
    plugins: [react()],
    // The monorepo has more than one React (the phone app pins an older one). Libraries must use the
    // admin's own copy, or hooks fail with "Invalid hook call" and the page stays blank.
    resolve: { dedupe: ['react', 'react-dom'] },
  }
})
