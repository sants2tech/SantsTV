/**
 * Início: o mesmo da TV Box e do Mac — o título sob o ponteiro em destaque no
 * alto, e fileiras embaixo: Continue assistindo, Ao vivo agora (cartões largos
 * com o programa no ar), Favoritos e os destaques do catálogo.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarraTopo } from '../components/BarraTopo';
import { CartaoCapa, CartaoLargo, Fileira, Heroi, SemLista } from '../components/Telas';
import { useCanais } from '../hooks/useCanais';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useTemMinhasListas } from '../hooks/useTemMinhasListas';
import { useListas } from '../services/listas';
import { assinaturaVodListas, useTemVodDeListas } from '../services/minhasListas';
import {
  discoveryToItemDestaque,
  discoverTmdbPopular,
  loadAddonCatalogRails,
  useAddons,
  useTemAddons,
} from '../services/addons';
import { lista as listaAndamento, remover as removerAndamento } from '../services/continuar';
import { getCurrentProgram, onEPGUpdate } from '../services/epgService';
import { destaques, type FilaDestaque, type ItemDestaque } from '../services/vodService';
import { ROTULO_TIPO, useAbrirVod, useHeroiVod } from './compartilhado';
import { CHAVE_AO_INICIAR } from './Ajustes';
import { aoMudar as aoMudarVodFav, lista as vodFavoritos } from '../services/vodFavoritos';
import type { Channel } from '../types/channel';

/** Quantos cartões "Ao vivo agora" cabem numa fileira. */
const AO_VIVO_MAX = 30;

export function Inicio() {
  const navigate = useNavigate();
  const abrirVod = useAbrirVod();
  const canais = useCanais();
  const links = useListas();
  const temMinhas = useTemMinhasListas();
  const temVodListas = useTemVodDeListas();
  const temVod = Boolean(links.filmes) || temVodListas;
  const assinaturaVod = assinaturaVodListas();
  const addons = useAddons();
  const temAddons = useTemAddons();
  const [filas, setFilas] = useState<FilaDestaque[]>([]);
  const [favoritos] = useLocalStorage<string[]>('tv-favorites', []);
  const [tic, tique] = useState(0);
  const [sob, setSob] = useState<ItemDestaque | null>(null);
  const [vodFav, setVodFav] = useState(vodFavoritos);
  const [andamento, setAndamento] = useState(listaAndamento);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const base = temVod ? await destaques().catch(() => [] as FilaDestaque[]) : ([] as FilaDestaque[]);
      if (!vivo) return;
      if (!temAddons) {
        setFilas(base);
        return;
      }
      const [addonRails, tmdbRails] = await Promise.all([
        loadAddonCatalogRails(4).catch(() => []),
        !temVod ? discoverTmdbPopular().catch(() => []) : Promise.resolve([]),
      ]);
      if (!vivo) return;
      const extras: FilaDestaque[] = addonRails.map((r) => ({ titulo: r.titulo, itens: r.itens }));
      if (!temVod) {
        for (const r of tmdbRails) {
          extras.push({ titulo: r.title, itens: r.items.map(discoveryToItemDestaque) });
        }
      }
      setFilas([...base, ...extras]);
    })();
    return () => { vivo = false; };
  }, [temVod, assinaturaVod, temAddons, addons]);

  // Ajustes > Ao iniciar > último canal: só na entrada da visita, para o botão
  // Início continuar levando ao Início.
  useEffect(() => {
    if (sessionStorage.getItem('saimo-entrada')) return;
    sessionStorage.setItem('saimo-entrada', '1');
    try {
      const ao = JSON.parse(localStorage.getItem(CHAVE_AO_INICIAR) || '"inicio"');
      if (ao === 'ultimo' && localStorage.getItem('tv-last-channel')) navigate('/tv', { replace: true });
    } catch { /* valor ilegível: fica no Início */ }
  }, [navigate]);
  useEffect(() => aoMudarVodFav(() => setVodFav(vodFavoritos())), []);
  // O programa no ar muda sozinho: redesenha quando o guia chega e a cada minuto.
  useEffect(() => {
    const parar = onEPGUpdate(() => tique((n) => n + 1));
    const id = window.setInterval(() => tique((n) => n + 1), 60_000);
    return () => { parar(); window.clearInterval(id); };
  }, []);

  const noAr = useMemo(() => {
    void tic; // o relógio do minuto: refaz a lista quando o programa no ar muda
    const lista: { canal: Channel; titulo: string; progresso: number }[] = [];
    for (const canal of canais) {
      if (lista.length >= AO_VIVO_MAX) break;
      const p = getCurrentProgram(canal.id);
      if (p?.current) lista.push({ canal, titulo: p.current.title, progresso: p.progress });
    }
    return lista;
  }, [canais, tic]);

  const favCanais = useMemo(
    () => favoritos.map((id) => canais.find((c) => c.id === id)).filter((c): c is Channel => !!c),
    [favoritos, canais]);

  const normCat = (v?: string) =>
    (v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const canaisPor = (termo: string) =>
    canais.filter((c) => normCat(c.category).includes(termo)).slice(0, 30);
  const esportes = canaisPor('esport');
  const noticias = canaisPor('noticia');
  const top10 = useMemo(() => filas.flatMap((f) => f.itens).slice(0, 10), [filas]);
  const lancamentos = useMemo(
    () => filas.find((f) => /lançament/i.test(f.titulo))?.itens ?? [],
    [filas]);

  const primeiro = filas[0]?.itens[0] ?? null;
  const heroi = useHeroiVod(sob ?? primeiro);

  const abrirCanal = (c: Channel) => navigate(`/tv/${c.id}`);

  return (
    <div className="tela tela-com-barra">
      <BarraTopo />
      {/* Faixa de marca — como o topo do pôster Dark Neon: slogan e selos. */}
      <section className="marca" aria-label="SantsTV">
        <img className="marca-logo" src="/logo-santstv.svg" alt="SantsTV — Dark Neon Experience" />
        <div className="marca-copy">
          <h2 className="marca-slogan">Seu mundo. Sua programação.</h2>
        <p className="marca-sub">Televisão, filmes, séries e muito mais, em uma experiência única e totalmente moderna.</p>
        <div className="marca-selos">
          <span className="marca-selo"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>Ultra Rápido</span>
          <span className="marca-selo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="2" y="4" width="13" height="12" rx="2" /><rect x="17" y="9" width="5" height="9" rx="1.5" /></svg>Multiplataforma</span>
          <span className="marca-selo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 2 20 7v6l-8 5-8-5V7l8-5Z" /></svg>Design Exclusivo</span>
          <span className="marca-selo"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17l-6.1 3.6 1.4-6.8L2.2 9.1l6.9-.8L12 2Z" /></svg>Experiência Premium</span>
        </div>
        </div>
      </section>
      <Heroi item={heroi} aoAssistir={() => { const alvo = sob ?? primeiro; if (alvo) abrirVod(alvo); }} aoDetalhes={() => { const alvo = sob ?? primeiro; if (alvo) abrirVod(alvo); }} />

      {!links.canais && !temMinhas && !temAddons && <SemLista tipo="canais" />}
      {!temVod && !temAddons && <SemLista tipo="filmes" />}

      {andamento.length > 0 && (
        <Fileira titulo="Continue assistindo">
          {andamento.map((a) => (
            <CartaoCapa
              key={a.origem.titulo}
              titulo={a.origem.titulo}
              capa={a.origem.capa}
              rotulo={a.rotulo}
              progresso={a.fracao}
              aoAbrir={() => abrirVod(a.origem)}
              aoPassar={() => setSob(a.origem)}
              aoRemover={() => {
                removerAndamento(a.origem.titulo);
                setAndamento(listaAndamento());
              }}
            />
          ))}
        </Fileira>
      )}

      {noAr.length > 0 && (
        <Fileira titulo="Destaques no ar" aoVerTodos={() => navigate('/tv')} rotuloVerTodos="Abrir Ao vivo">
          {noAr.map(({ canal, titulo, progresso }) => (
            <CartaoLargo
              key={canal.id}
              titulo={canal.name}
              linha={titulo}
              logo={canal.logo}
              selo="AO VIVO"
              progresso={progresso}
              aoAbrir={() => abrirCanal(canal)}
            />
          ))}
        </Fileira>
      )}

      {top10.length > 0 && (
        <Fileira titulo="Top 10" aoVerTodos={() => navigate('/movies')} rotuloVerTodos="Abrir On Demand">
          {top10.map((i, idx) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={`#${idx + 1} · ${i.ano || ROTULO_TIPO[i.tipo]}`} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      )}

      {esportes.length > 0 && (
        <Fileira titulo="Canais de Esportes" aoVerTodos={() => navigate('/tv')} rotuloVerTodos="Abrir Ao vivo">
          {esportes.map((c) => (
            <CartaoLargo key={c.id} titulo={c.name} logo={c.logo}
              linha={getCurrentProgram(c.id)?.current?.title ?? c.category}
              selo="AO VIVO" aoAbrir={() => abrirCanal(c)} />
          ))}
        </Fileira>
      )}

      {noticias.length > 0 && (
        <Fileira titulo="Canais de Notícias" aoVerTodos={() => navigate('/tv')} rotuloVerTodos="Abrir Ao vivo">
          {noticias.map((c) => (
            <CartaoLargo key={c.id} titulo={c.name} logo={c.logo}
              linha={getCurrentProgram(c.id)?.current?.title ?? c.category}
              selo="AO VIVO" aoAbrir={() => abrirCanal(c)} />
          ))}
        </Fileira>
      )}

      {lancamentos.length > 0 && (
        <Fileira titulo="Lançamentos" aoVerTodos={() => navigate('/movies')} rotuloVerTodos="Abrir On Demand">
          {lancamentos.map((i) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={i.ano || ROTULO_TIPO[i.tipo]} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      )}

      {favCanais.length > 0 && (
        <Fileira titulo="Canais favoritos" aoVerTodos={() => navigate('/favoritos')}>
          {favCanais.map((c) => (
            <CartaoLargo key={c.id} titulo={c.name} logo={c.logo}
              linha={getCurrentProgram(c.id)?.current?.title ?? c.category}
              aoAbrir={() => abrirCanal(c)} />
          ))}
        </Fileira>
      )}

      {vodFav.length > 0 && (
        <Fileira titulo="Filmes e séries favoritos" aoVerTodos={() => navigate('/favoritos')}>
          {vodFav.slice(0, 20).map((i) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={ROTULO_TIPO[i.tipo]} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      )}

      {filas.map((fila) => (
        <Fileira key={fila.titulo} titulo={fila.titulo} aoVerTodos={() => navigate('/movies')} rotuloVerTodos="Abrir On Demand">
          {fila.itens.map((i) => (
            <CartaoCapa key={`${i.tipo}${i.titulo}${i.ano}`} titulo={i.titulo} capa={i.capa}
              rotulo={i.ano || ROTULO_TIPO[i.tipo]} aoAbrir={() => abrirVod(i)} aoPassar={() => setSob(i)} />
          ))}
        </Fileira>
      ))}
    </div>
  );
}
