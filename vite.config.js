import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'serve' && !isPreview ? '/' : '/self-media-dashboard/',
  build: {
    rollupOptions: {
      input: [
        'index.html',
        'tools/blank-line-remover.html',
        'tools/email-template-builder.html',
        'tools/prompt-manager.html',
        'tools/word-counter.html',
      ],
    },
  },
}));
