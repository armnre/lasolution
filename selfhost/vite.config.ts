import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { nitro } from 'nitro/vite';
import react from '@vitejs/plugin-react';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  server: { port: 3301 },
  resolve: {
    alias: [
      { find: 'zitejs/start', replacement: r('./shims/start.ts') },
      { find: 'zitejs/db', replacement: r('./shims/db.ts') },
      { find: /^@project\/components\/(.*)$/, replacement: r('./components/$1') },
      { find: /^@\/(.*)$/, replacement: r('./src/$1') },
    ],
  },
  ssr: { external: ['pg'] },
  plugins: [tanstackStart({ srcDirectory: 'src' }), nitro({ config: { preset: 'node-server' } }), react()],
});
