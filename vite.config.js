import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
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
