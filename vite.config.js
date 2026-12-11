import { existsSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/*
 * Faz `vite preview` servir como a Vercel serve.
 *
 * O preview nasce em modo SPA: caminho sem extensão não casa com arquivo, cai
 * no fallback e devolve a home. Resultado: /servicos, /cases, /sobre, /contato
 * e /admin todos abriam a home, e conferir a pré-renderização localmente ficava
 * impossível — o HTML certo estava em dist, mas ninguém o servia.
 *
 * Em produção não há esse problema: `cleanUrls` da Vercel resolve /servicos em
 * dist/servicos/index.html. Este plugin reproduz essa resolução, e a reescrita
 * de /admin/:path* que está no vercel.json, para o que se vê no preview ser o
 * que vai ao ar.
 *
 * Não vale trocar `appType` para 'mpa': isso consertaria o preview e quebraria
 * o desenvolvimento, onde não existe dist e o fallback para index.html é o que
 * faz as rotas abrirem.
 */
function previewComoVercel() {
  const dist = (caminho) => join(process.cwd(), 'dist', caminho, 'index.html')

  return {
    name: 'jn-preview-como-vercel',
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const caminho = (req.url ?? '/').split('?')[0].replace(/\/$/, '')

        if (caminho && !caminho.includes('.')) {
          // Qualquer /admin/... é a mesma casca; o roteador do painel resolve
          // o resto no navegador.
          const alvo = caminho.startsWith('/admin') ? '/admin' : caminho
          if (existsSync(dist(alvo))) req.url = `${alvo}/index.html`
        }

        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), previewComoVercel()],
  build: {
    /*
     * O build de servidor produz só o renderizador, que roda uma vez no build
     * e é descartado. Copiar `public/` para dentro dele duplicaria ícones e
     * imagens sem que nada os leia.
     */
    copyPublicDir: !isSsrBuild,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            /*
             * O SDK do Firebase sai num pedaço próprio.
             *
             * Não reduz um byte do total, mas separa o que muda do que não
             * muda: publicar uma correção no painel passa a baixar só o código
             * do painel, enquanto o SDK — que é a maior parte — continua valendo
             * no cache do navegador. Numa loja com internet ruim isso é a
             * diferença entre recarregar em segundos ou em minutos.
             */
            { name: 'firebase', test: /node_modules[\\/]@?firebase/ },
          ],
        },
      },
    },
  },
}))
