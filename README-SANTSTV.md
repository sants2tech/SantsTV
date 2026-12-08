# SantsTV

TV ao vivo, filmes, séries, animes, doramas e rádios — direto no navegador.

## Base

- **Código:** Saimo-Site (Saimo TV) v3.5.12, licença MIT (ver `LICENSE` — o aviso de copyright do Saimo TV 2025–2026 foi mantido e há uma nota de derivação no fim do arquivo).
- **Aparência:** tema do KamuflaTV (`index.html` do `sants2tech/kamuflatv`).
- **Lista de canais:** a mesma do KamuflaTV, remota — nenhuma lista foi copiada para dentro do repositório.

## Tema aplicado (KamuflaTV)

Fundo `#080b12`, painel/card `#101722`, hover `#192333`, soft `#1b2635`, borda `#273447`, texto `#f4f7fb`, muted `#9aa7b8`, vermelho de destaque `#e11d2e` (glow `rgba(225,29,46,.34)`), raio `14px`, foco amarelo `#ffd84d`.

Onde foi aplicado:

- `src/plataforma/tema.ts` — novo destaque padrão **Kamufla** (`#e11d2e`), fundo escuro `#080b12`.
- `src/index.css` — bloco `:root` com as variáveis `--sants-*` e `--saimo-*` (o Saimo já convertia as cores do CSS para essas variáveis no build), fundo, seleção e foco amarelo.
- `index.html`, `public/manifest.webmanifest` — título, `theme-color #080b12`, nome SantsTV.
- `src/components/AppHeader.tsx`, `BarraTopo.tsx`, `Sidebar.tsx` — marca “SantsTV”, gradientes do logo em vermelho.
- Logo provisória: `public/logo-santstv.png` — a mesma imagem do KamuflaTV (`https://i.ibb.co/nsbZtYgt/1793418273322.png`), usada como favicon, ícone do app e marca. É um PNG de 1254×1254 (~1,1 MB): **trocar por uma logo definitiva e otimizada** antes de publicar.

## Lista padrão (a do KamuflaTV)

Configurado em `src/services/listas.ts`:

- Canais: `https://canais-saimo.pages.dev/` (408 canais — `catalogo.txt` + `canais.txt`)
- Filmes/séries: `https://filmes-saimo.pages.dev/` (pasta `vod/`)

O SantsTV abre já com os canais, sem o usuário precisar configurar nada. O usuário pode trocar os endereços em **Ajustes > Listas** (valor vazio guardado = lista desligada de propósito, como no Saimo). O EPG vem do `epg.json` + `guia.txt` servidos junto à lista, casado por nome normalizado do canal — igual ao Saimo e ao KamuflaTV.

## Addons — zero pré-instalados (decisão confirmada)

O sistema de addons Stremio do Saimo foi mantido intacto (`src/services/addons.ts`, `src/utils/addonProtocol.ts`, `src/utils/addonClient.ts`, `src/components/AddonsModal.tsx`, Ajustes > Listas e conteúdo). **Nenhum addon vem instalado** — nem o FrostStream. O usuário adiciona depois colando a URL do manifesto Stremio (`.../manifest.json`); os addons ficam salvos no navegador (`localStorage`, chave `saimo_addons_v1`). Há também suporte a Debrid no mesmo modal. Se um dia quiser um addon padrão, é só decidir qual e adicioná-lo à lista inicial — o caminho já existe.

## O que foi removido / trocado

- **Chaves embutidas removidas (não reutilizadas):** chave TMDB em `src/utils/addonClient.ts`, `src/services/tmdbService.ts`, `functions/api/stream.ts`, `tv-native/src/core/Api.ts` e `docs/TRENDING_TMDB.md` → agora via variável de ambiente (ver `.env.example`: `VITE_TMDB_API_KEY` no site, `TMDB_API_KEY` no serverless). Credenciais de provedor VOD em `functions/api/stream.ts` → via env (`NIXPLAY_USER`/`NIXPLAY_PASS`). Sem chave, a descoberta/busca TMDB fica indisponível, mas canais, EPG e addons continuam funcionando.
- **Telemetria desligada:** já vinha `DESLIGADA = true` no código; `public/telemetria.json` foi zerado (amostra 0%).
- **Doação Pix do Saimo removida:** código Pix e favorecido apagados em `src/services/doacaoService.ts`, QR `public/doacao-pix-qr.png` excluído, botão “Apoiar o projeto” e link do Discord removidos de Ajustes. O modal de doação continua existindo, mas sem chave Pix configurada.
- **Conta:** o item “Conta Saimo” em Ajustes virou “Conta”; a sincronia de conta continua no código, mas sem marca Saimo visível.
- **Origens do proxy:** `functions/_lib/origem.ts` aceita agora domínios `santstv.pages.dev` / `santstv.com.br` (mantidos os do Saimo por compatibilidade). A lista de fontes desativadas agora é a cópia local `public/fontes-desativadas.json` (`src/services/fontesDesativadas.ts`).
- **Build da TV:** `vite.config.ts` e `scripts/tv_codigo.sh` / `tv_para_site.sh` / `tv_es5.mjs` renomeados de `saimo.js` para `santstv.js` (o build quebrava por isso — corrigido).
- **Diversos:** `package.json` → nome `santstv`, versão `1.0.0`; `public/sw.js` cache `santstv-casca-v1`; `sitemap.xml`/`robots.txt` apontam para `https://santstv.pages.dev` (domínio provisório).

## O que foi mantido do Saimo

Player (`VideoPlayer`: HLS/DASH/Shaka, troca de fonte, detecção de stall em 12 s sem imagem / 25 s parada), EPG (`epgService`/`epgWorker`), VOD, rádios, favoritos, perfis/PIN, busca, eventos, legendas, Chromecast, modo TV/DPad e Sants Connect (ex-Saimo Connect).

## Como rodar

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # tsc + vite build + build da TV (dist/ e dist-tv/)
```

Build verificado em 2026-12-08: `npm run build` passa (exit 0). O `dist/index.html` sai com o título “SantsTV — TV ao Vivo, Filmes, Séries e Rádios”.

## O que ainda falta decidir

1. **Repositório no GitHub:** criar `sants2tech/SantsTV`? Público ou privado? (Nada foi publicado — o trabalho é só local em `~/workspace/santstv-work`, sem `.git`.)
2. **Logo definitiva:** substituir `public/logo-santstv.png` por logo própria otimizada (e regenerar os ícones 192/512).
3. **Deploy:** Vercel ou Cloudflare Pages (o projeto já tem `vercel.json` e `functions/` para Pages; GitHub Pages não serve direto porque o site precisa de build + funções serverless `/api/*`). Domínio definitivo (hoje `santstv.pages.dev` é só provisório no sitemap/canonical).
4. **Chave TMDB própria:** criar em https://www.themoviedb.org/settings/api e colocar no `.env` / nas variáveis do deploy, se quiser capas e descoberta TMDB.
5. **Addon padrão:** confirmado zero por enquanto; se mudar de ideia, definir qual addon (ex.: FrostStream) e como ele entra.
6. **Conta/sincronia e apps (TV Box, Roku etc.):** a conta e a página `/app` ainda apontam para a infraestrutura do Saimo — decidir se mantém, desliga ou recria com infra própria.
7. **Proxy de vídeo:** `src/utils/streamUrl.ts` ainda aponta o proxy principal para o domínio do Saimo; no deploy próprio, apontar para o `/api/proxy` do SantsTV (a função já está no repo, com a allowlist atualizada).

## O que ainda tem marca Saimo (não quebrou nada, ficou listado)

- Chaves de `localStorage` (`saimo-*`) e variáveis CSS (`--saimo-*`): mantidas de propósito para não apagar dados de quem migra e não quebrar o sistema de temas.
- Pastas `tv/` e `tv-native/` (pacotes Samsung/LG e app nativo): não foram alteradas, exceto a chave TMDB em `tv-native/src/core/Api.ts`.
- `src/conta/` (arquivos e componente `ContaSaimo`), `src/connect/` (Sants Connect) e comentários no código citando o Saimo como origem.
- Arte de abertura em `src/components/Abertura.tsx`: as letras em SVG ainda soletram “SAIMO” — precisa de redesign para “SANTSTV”.
- Dados externos ainda hospedados pelo Saimo: eventos (`saimo-tv.pages.dev/eventos-extra.json`) e o proxy reserva em `src/utils/streamUrl.ts`.
- `scripts/publicar_site.sh` aponta para a conta Cloudflare do Saimo — não usar; o deploy do SantsTV precisa do próprio projeto.
- `scripts/montar_tv.sh` (pacotes `.wgt`/`.ipk`) ainda usa nomes Saimo.

## 1.4.0 — Dark Neon Experience (2026-12-08)

- Paleta nova em todo o site: fundo `#080B16`, painéis `#11182A`, azul elétrico `#286BFF` (ação/seleção), turquesa `#16D9C0`, violeta `#8B5CFF`, texto `#F4F7FF`. O vermelho `#E30613` do visual anterior (inspirado em Claro TV+) não aparece mais no CSS servido.
- Fonte única de interface: Inter (Google Fonts, com fallback do sistema).
- Logo nova em SVG (`public/logo-santstv.svg` e `public/logo-santstv-icone.svg`): botão de play geométrico com contorno azul→violeta, "Sants" em branco e "TV" em azul. É a proposta inicial em SVG do documento; antes de uso comercial, recomenda-se finalizar os arquivos mestres SVG. A logo provisória em PNG (`logo-santstv.png`, 1,1 MB) não é mais referenciada.
- Navegação lateral no computador e na TV (`src/components/NavegacaoLateral.tsx`): Início, Ao Vivo, Filmes, Séries, Esportes, Minha lista, Histórico, Pesquisar, Perfil e Configurações. No celular continua a barra de baixo.
- Histórico novo (`/historico`, `src/telas/Historico.tsx`): o que foi assistido, com o ponto onde parou, a partir dos dados reais de "Continue assistindo".
- Ao Vivo abre direto na grade de programação (EPG): o guia já abre ao entrar em `/tv`, com canais à esquerda, linha do tempo, programa atual/próximo e progresso, e mini player no rodapé do guia (canal tocando + programa no ar + botão Assistir).
- Mantidos da 1.3.0: `/` redireciona para `/home`, proxy `/api/proxy` (DNS e http), sem telas de DNS 1.1.1.1 nem de "página separada".
