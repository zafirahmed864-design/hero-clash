import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    {
      name: 'copy-standalone-static-assets',
      apply: 'build',
      closeBundle(error) {
        if (error) return;
        const distDir = path.resolve(__dirname, 'dist');
        for (const folder of ['css', 'js', 'assets']) {
          const srcDir = path.resolve(__dirname, folder);
          const dstDir = path.resolve(distDir, folder);
          if (fs.existsSync(distDir) && fs.existsSync(srcDir)) {
            fs.cpSync(srcDir, dstDir, { recursive: true, force: true });
          }
        }
      }
    }
  ],
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {}
  }
});
