import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function offlineShellPlugin() {
  let precacheUrls: string[] = [];

  return {
    name: 'offline-app-shell',
    apply: 'build' as const,
    generateBundle(_options: unknown, bundle: Record<string, { fileName: string }>) {
      const buildAssets = Object.keys(bundle)
        .filter((fileName) => !fileName.endsWith('.map'))
        .map((fileName) => `/${fileName}`);
      precacheUrls = Array.from(
        new Set(['/', '/index.html', '/manifest.webmanifest', '/icon.svg', ...buildAssets]),
      );
    },
    closeBundle() {
      const templatePath = resolve(process.cwd(), 'public', 'sw.js');
      const outputPath = resolve(process.cwd(), 'dist', 'sw.js');
      const template = readFileSync(templatePath, 'utf8');
      const marker = 'const PRECACHE_URLS = [];';
      if (!template.includes(marker)) {
        throw new Error(
          `The service worker template is missing its precache marker: ${templatePath}`,
        );
      }
      writeFileSync(
        outputPath,
        template.replace(marker, `const PRECACHE_URLS = ${JSON.stringify(precacheUrls)};`),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineShellPlugin()],
  resolve: {
    alias: [
      {
        find: 'html2pdf.js',
        replacement: resolve(process.cwd(), 'node_modules', 'html2pdf.js', 'src', 'index.js'),
      },
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replace(/\\/g, '/');
          if (normalizedId.includes('/node_modules/mammoth/')) return 'mammoth';
          if (normalizedId.includes('/node_modules/html2canvas/')) return 'html2canvas';
          if (normalizedId.includes('/node_modules/jspdf/')) return 'jspdf';
          if (normalizedId.includes('/node_modules/html2pdf.js/')) return 'html2pdf';
          if (normalizedId.includes('/node_modules/pdf-lib/es/api/')) return 'pdf-lib-api';
          if (normalizedId.includes('/node_modules/pdf-lib/es/core/')) return 'pdf-lib-core';
          if (normalizedId.includes('/node_modules/pdf-lib/es/utils/')) return 'pdf-lib-utils';
          return undefined;
        },
      },
    },
  },
});
