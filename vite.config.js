import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const promptsFile = path.resolve(process.cwd(), 'src/data/prompts.json');

function promptsFileApi() {
  return {
    name: 'prompts-file-api',
    handleHotUpdate({ file }) {
      if (path.resolve(file) === promptsFile) return [];
    },
    configureServer(server) {
      server.middlewares.use('/__api/prompts', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            const raw = fs.existsSync(promptsFile) ? fs.readFileSync(promptsFile, 'utf8') : '[]';
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(raw);
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              if (!Array.isArray(parsed)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Expected an array of prompts' }));
                return;
              }
              fs.mkdirSync(path.dirname(promptsFile), { recursive: true });
              fs.writeFileSync(promptsFile, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'serve' && !isPreview ? '/' : '/self-media-dashboard/',
  plugins: [promptsFileApi()],
  build: {
    rollupOptions: {
      input: [
        'index.html',
        'tools/blank-line-remover.html',
        'tools/email-template-builder.html',
        'tools/prompt-manager.html',
      ],
    },
  },
}));
