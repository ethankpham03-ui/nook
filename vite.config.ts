import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/postcss';
import vinext from 'vinext';
import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { cdnAdapter } from '@vinext/cloudflare/cache/cdn-adapter';

const shouldPollForChanges = process.env.CHOKIDAR_USEPOLLING === 'true';

const localBindingConfig = {
  main: 'vinext/server/app-router-entry',
};

export default defineConfig(() => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= 'false';
  process.env.WRANGLER_LOG_PATH ??= '.wrangler/logs';
  process.env.MINIFLARE_REGISTRY_PATH ??= '.wrangler/registry';

  return {
    css: { postcss: { plugins: [tailwindcss()] } },
    server: shouldPollForChanges
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      {
        name: 'nook-offline-shell',
        apply: 'build',
        writeBundle(options) {
          if (this.environment.name !== 'client' || !options.dir) return;
          const assets = readdirSync(join(options.dir, '_next/static'), { recursive: true, encoding: 'utf8' })
            .filter((file) => /\.(?:js|css|woff2?|otf|ttf)$/.test(file))
            .map((file) => '/_next/static/' + file.replaceAll('\\', '/')).sort();
          const worker = readFileSync('public/sw.js', 'utf8');
          const version = createHash('sha256').update(worker + JSON.stringify(assets)).digest('hex').slice(0, 16);
          writeFileSync(join(options.dir, 'sw.js'), `self.nookBuild = ${JSON.stringify({ version, assets })};\n${worker}`);
        },
      },
      vinext({
        cache: { cdn: cdnAdapter() },
      }),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] },
        config: localBindingConfig,
      }),
    ],
  };
});
