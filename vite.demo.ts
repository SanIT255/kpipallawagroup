import path from 'node:path'
import type { Plugin } from 'vite'

const root = import.meta.dirname
const at = (p: string) => path.join(root, 'src', p)

/** Modul yang menyentuh server diganti dengan padanan demo. */
const SWAP = new Map([
  [at('lib/api.ts'), at('demo/api.ts')],
  [at('lib/supabase.ts'), at('demo/supabase.ts')],
  [at('lib/router.ts'), at('demo/router.ts')],
  [at('lib/download.ts'), at('demo/download.ts')],
])

/** Mode demo: tanpa Supabase, dan hasil build menjadi satu file HTML. */
export function demo(): Plugin {
  return {
    name: 'kpi-demo',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source.startsWith('.') || !importer) return null
      const found = await this.resolve(source, importer, { ...options, skipSelf: true })
      return (found && SWAP.get(path.normalize(found.id))) ?? null
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          .replace('/src/main.tsx', '/src/demo/main.tsx')
          .replace(/\s*<link rel="icon"[^>]*>/, '')
          .replace(
            '<title>Monitor KPI</title>',
            '<title>Demo Monitor KPI</title>\n    <meta name="claude:search" content="Demo aplikasi monitoring KPI untuk tim Design dan Admin Media Sosial. Pengunjung login sebagai direktur atau karyawan dengan akun contoh, mencatat pekerjaan, mengatur target, melihat grafik, dan mengunduh laporan. Semua datanya contoh.">',
          ),
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const html = bundle['index.html']
        if (html?.type !== 'asset') return
        let out = String(html.source)
        for (const [name, file] of Object.entries(bundle)) {
          if (file.type === 'chunk') {
            const code = file.code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')
            out = out.replace(new RegExp(`\\s*<script[^>]*src="[^"]*${path.basename(name)}"[^>]*></script>`), '')
            out = out.replace('</body>', () => `<script type="module">${code}</script>\n  </body>`)
            delete bundle[name]
          } else if (name.endsWith('.css')) {
            out = out.replace(new RegExp(`<link[^>]*href="[^"]*${path.basename(name)}"[^>]*>`), () => `<style>${file.source}</style>`)
            delete bundle[name]
          }
        }
        html.source = out
      },
    },
  }
}
