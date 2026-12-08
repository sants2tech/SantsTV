/**
 * Proxy de vídeo do próprio site (`/api/proxy?url=...`) — Cloudflare Pages.
 *
 * ATENÇÃO: a cópia que roda em produção (Vercel) é `api/proxy.ts`, autocontida
 * — a Vercel não inclui `functions/` no Lambda e o import relativo quebrava
 * em runtime (`ERR_MODULE_NOT_FOUND`). Ao corrigir a lógica aqui, copie a
 * correção para `api/proxy.ts` também (e vice-versa).
 *
 * Por que existe: o navegador do visitante resolve o DNS com a operadora
 * dele. Algumas operadoras bloqueiam no DNS os servidores de certos canais
 * (ex.: `cloudfront-net.lat`, da EmbedTV), e o navegador nem chega a pedir
 * o vídeo — não é falha do canal, é o DNS do usuário. O servidor do site
 * (Vercel/Cloudflare) resolve o DNS com a rede dele, então pedir pelo proxy
 * contorna o bloqueio sem o visitante instalar nada nem trocar DNS.
 *
 * Como funciona:
 * - O player tenta direto primeiro (mais rápido e sem custo); só quando a
 *   tentativa direta falha é que a mesma fonte é tentada pelo proxy.
 * - Playlist HLS (`.m3u8`/`.txt` com `#EXTM3U`) é reescrita no servidor:
 *   cada segmento e cada chave passa a apontar para `/api/proxy?url=...`,
 *   então o navegador nunca precisa resolver o host bloqueado — nem para
 *   os segmentos. Sem a reescrita, só a playlist passaria pelo proxy e os
 *   segmentos continuariam caindo no DNS da operadora.
 * - `Range` atravessa (o player pede pedaços do vídeo), assim como
 *   `Referer`/`User-Agent` quando o catálogo exige (`?referer=`/`?ua=`).
 * - Só o site do SantsTV pode usar (origem verificada); qualquer outro
 *   site que copie o projeto leva 403.
 *
 * Limites honestos: o proxy não ressuscita fonte morta (se o servidor de
 * origem não responde, o proxy também não recebe nada) e alguns CDNs
 * recusam IPs de datacenter — nesse caso o player desce para a próxima
 * fonte do canal, como já fazia com outros erros.
 */

import { origemPermitida, recusarOrigem } from '../_lib/origem';

const AGENTE_PADRAO =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const TEMPO_LIMITE_MS = 30_000;
const MAX_PLAYLIST_BYTES = 2_000_000;

type Contexto = { request: Request; env?: Record<string, unknown> };

function json(status: number, erro: string, mensagem: string): Response {
  return new Response(JSON.stringify({ erro, mensagem }), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}

/** Bloqueia endereços internos — o proxy só busca conteúdo público na internet. */
function hostBloqueado(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h === '::1' || h === '0.0.0.0') return true;
  const partes = h.split('.');
  if (partes.length === 4 && partes.every((p) => /^\d+$/.test(p))) {
    const [a, b] = partes.map(Number);
    if (a === 10 || a === 127) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function urlDoProxy(base: string, alvo: string, extra: string): string {
  return `${base}/api/proxy?url=${encodeURIComponent(alvo)}${extra}`;
}

/**
 * Reescreve uma playlist HLS para que tudo passe pelo proxy: cada URI de
 * segmento, cada `#EXT-X-MAP` e cada `#EXT-X-KEY` vira uma URL do proxy.
 * URIs relativas são resolvidas contra a URL final da playlist.
 */
function reescreverPlaylist(texto: string, final: URL, base: string, extra: string): string {
  const linhas = texto.split(/\r\n|\n|\r/);
  return linhas
    .map((linha) => {
      const crua = linha.trim();
      if (!crua) return linha;
      // Atributos URI="..." dentro de tags (#EXT-X-KEY, #EXT-X-MAP, ...).
      if (crua.startsWith('#')) {
        if (!crua.includes('URI="')) return linha;
        return linha.replace(/URI="([^"]+)"/g, (_m, uri: string) => {
          try {
            const abs = new URL(uri, final).toString();
            return `URI="${urlDoProxy(base, abs, extra)}"`;
          } catch {
            return _m;
          }
        });
      }
      // Linha de segmento/playlist.
      try {
        const abs = new URL(crua, final).toString();
        return urlDoProxy(base, abs, extra);
      } catch {
        return linha;
      }
    })
    .join('\n');
}

export const onRequest = async ({ request }: Contexto): Promise<Response> => {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, HEAD, OPTIONS',
        'access-control-allow-headers': 'Range, Content-Type',
      },
    });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, 'metodo', 'O proxy só aceita GET e HEAD.');
  }
  if (!origemPermitida(request)) return recusarOrigem();

  const params = new URL(request.url).searchParams;
  const alvoRaw = params.get('url');
  if (!alvoRaw) return json(400, 'sem-url', 'Falta o parâmetro ?url= com o endereço do vídeo.');
  let alvo: URL;
  try {
    alvo = new URL(alvoRaw);
  } catch {
    return json(400, 'url-invalida', 'O parâmetro ?url= não é um endereço válido.');
  }
  if (alvo.protocol !== 'http:' && alvo.protocol !== 'https:') {
    return json(400, 'protocolo', 'O proxy só busca endereços http e https.');
  }
  if (hostBloqueado(alvo.hostname)) {
    return json(403, 'host-bloqueado', 'O proxy não busca endereços internos.');
  }

  const referer = params.get('referer');
  const ua = params.get('ua');
  const extra = `${referer ? `&referer=${encodeURIComponent(referer)}` : ''}${ua ? `&ua=${encodeURIComponent(ua)}` : ''}`;

  const cabecalhos = new Headers();
  cabecalhos.set('user-agent', ua ?? AGENTE_PADRAO);
  cabecalhos.set('accept', '*/*');
  if (referer) cabecalhos.set('referer', referer);
  const range = request.headers.get('range');
  if (range) cabecalhos.set('range', range);

  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  let resposta: Response;
  try {
    resposta = await fetch(alvo.toString(), { headers: cabecalhos, signal: controle.signal });
  } catch {
    clearTimeout(timer);
    return json(502, 'origem', 'O servidor do vídeo não respondeu pelo proxy.');
  } finally {
    clearTimeout(timer);
  }

  // Erro da origem (404/403/...) atravessa com o mesmo status: o player
  // trata como fonte caída e desce para a próxima, em vez de ficar esperando.
  if (!resposta.ok) {
    try {
      await resposta.body?.cancel();
    } catch {
      /* corpo já encerrado */
    }
    return new Response(null, {
      status: resposta.status,
      headers: { 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
    });
  }
  if (request.method === 'HEAD') {
    return new Response(null, {
      status: resposta.status,
      headers: { 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
    });
  }

  const tipo = resposta.headers.get('content-type') ?? '';
  const caminho = alvo.pathname.toLowerCase();
  const parecePlaylist =
    tipo.includes('mpegurl') ||
    tipo.includes('application/x-mpegurl') ||
    caminho.endsWith('.m3u8') ||
    caminho.endsWith('.m3u') ||
    caminho.endsWith('.txt');
  const tamanho = Number(resposta.headers.get('content-length') ?? '0');

  if (parecePlaylist && (!tamanho || tamanho <= MAX_PLAYLIST_BYTES)) {
    const texto = await resposta.text();
    // Só reescreve o que é playlist de verdade; .txt que não é HLS passa direto.
    if (texto.trimStart().startsWith('#EXTM3U')) {
      const base = new URL(request.url).origin;
      let final: URL = alvo;
      try {
        final = new URL(resposta.url);
      } catch {
        /* fica com a URL pedida */
      }
      return new Response(reescreverPlaylist(texto, final, base, extra), {
        status: 200,
        headers: {
          'content-type': 'application/vnd.apple.mpegurl; charset=utf-8',
          'cache-control': 'no-store',
          'access-control-allow-origin': '*',
        },
      });
    }
  }

  // Vídeo/segmento: repassa o corpo em fluxo, sem carregar tudo na memória.
  const saida = new Headers();
  const repassar = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
  for (const chave of repassar) {
    const valor = resposta.headers.get(chave);
    if (valor) saida.set(chave, valor);
  }
  saida.set('cache-control', 'no-store');
  saida.set('access-control-allow-origin', '*');
  return new Response(resposta.body, { status: resposta.status, headers: saida });
};
