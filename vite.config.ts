import { defineConfig, loadEnv, type Plugin, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const API_FUNCTIONS = ['leetcode', 'widget'];

/** Serve the Vercel functions in api/ during `npm run dev` (Vercel runs them in production). */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.originalUrl ?? req.url ?? '/', 'http://localhost');
        const name = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
        if (!API_FUNCTIONS.includes(name)) return next();
        try {
          const mod = (await server.ssrLoadModule(`/api/${name}.ts`)) as { GET: (r: Request) => Promise<Response> };
          const r = await mod.GET(new Request(url));
          res.statusCode = r.status;
          r.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await r.text());
        } catch (e) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: `Dev API error: ${String(e)}` }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // The api/ functions read process.env like on Vercel; give them the .env values in dev.
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), 'VITE_'))) process.env[k] ??= v;
  return config;
});

const config: UserConfig = {
  plugins: [
    devApi(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'FDE Roadmap Tracker',
        short_name: 'FDE Tracker',
        description: 'Daily tracker for the 24-week Forward Deployed Engineer roadmap',
        theme_color: '#0b0f14',
        background_color: '#0b0f14',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
};
