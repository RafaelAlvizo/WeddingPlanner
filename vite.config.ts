import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (mode === 'emulator') {
    Object.assign(process.env, {
      FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      FIREBASE_STORAGE_EMULATOR_HOST: '127.0.0.1:9199',
      SETUP_CODE: 'demo',
    })
  } else Object.assign(process.env, env)
  return {
    plugins: [
      react(),
      {
        name: 'planner-api',
        configureServer(server) {
          server.middlewares.use('/api/planner', async (req, res, next) => {
            try {
              const mod = await server.ssrLoadModule('/api/planner.ts')
              await mod.default(req, res)
            } catch (e) {
              next(e)
            }
          })
        },
      },
    ],
  }
})
