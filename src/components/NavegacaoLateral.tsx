/**
 * Navegação lateral — Dark Neon Experience.
 *
 * A navegação principal no computador e na TV: a logo no alto e as seções
 * (Início, Ao Vivo, Filmes, Séries, Esportes, Minha lista, Histórico,
 * Pesquisar), com Perfil e Configurações embaixo. No celular e no tablet ela
 * some e vale a barra de baixo (NavegacaoMobile) e a barra do topo
 * (BarraTopo), que no desktop fica oculta (ver NavegacaoLateral.css).
 */
import { memo, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { abrirEscolha, assinar as assinarPerfis, ativo as perfilAtivo, versaoAtual as versaoPerfis } from '../perfis/perfis';
import { Avatar } from '../perfis/EscolhaPerfil';
import './NavegacaoLateral.css';

interface Item {
  rota: string;
  /** Seção do On Demand (?secao=...) que este item abre; sem ela, abre a rota. */
  secao?: 'filmes' | 'series';
  rotulo: string;
  icone: React.ReactNode;
}

const tr = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ITENS: Item[] = [
  { rota: '/home', rotulo: 'Início', icone: <svg viewBox="0 0 24 24" {...tr}><path d="M3 11 12 3l9 8" /><path d="M5 10v10h14V10" /></svg> },
  { rota: '/tv', rotulo: 'Ao vivo', icone: <svg viewBox="0 0 24 24" {...tr}><rect x="2" y="4" width="20" height="14" rx="2" /><path d="M8 21h8M12 18v3" /></svg> },
  { rota: '/movies', rotulo: 'Filmes', secao: 'filmes', icone: <svg viewBox="0 0 24 24" {...tr}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4" /></svg> },
  { rota: '/movies', rotulo: 'Séries', secao: 'series', icone: <svg viewBox="0 0 24 24" {...tr}><path d="M3 7h18M7 3l3 4M14 3l3 4M5 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /></svg> },
  { rota: '/eventos', rotulo: 'Esportes', icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="12" cy="12" r="9" /><path d="m12 7 4 3-1.5 5h-5L8 10z" /></svg> },
  { rota: '/favoritos', rotulo: 'Minha lista', icone: <svg viewBox="0 0 24 24" {...tr}><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7 7-7Z" /></svg> },
  { rota: '/historico', rotulo: 'Histórico', icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> },
  { rota: '/busca', rotulo: 'Pesquisar', icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg> },
];

export const NavegacaoLateral = memo(function NavegacaoLateral() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  useSyncExternalStore(assinarPerfis, versaoPerfis);
  const perfil = perfilAtivo();

  const ativo = (item: Item): boolean => {
    if (item.secao) return pathname === '/movies' && new URLSearchParams(search).get('secao') === item.secao;
    if (item.rota === '/tv') return pathname === '/tv' || pathname.startsWith('/tv/');
    return pathname === item.rota;
  };

  return (
    <nav className="navegacao-lateral" aria-label="Seções">
      <button
        type="button"
        className="navegacao-lateral-logo"
        onClick={() => navigate('/home')}
        aria-label="SantsTV — início"
        data-focusable="true"
        data-focus-key="nav-logo"
      >
        <img src="/logo-santstv.svg" alt="SantsTV" />
      </button>

      <div className="navegacao-lateral-itens">
        {ITENS.map((item) => (
          <button
            key={`${item.rota}-${item.rotulo}`}
            type="button"
            className={`navegacao-lateral-item${ativo(item) ? ' ativo' : ''}`}
            aria-current={ativo(item) ? 'page' : undefined}
            onClick={() => navigate(item.secao ? `${item.rota}?secao=${item.secao}` : item.rota)}
            data-focusable="true"
            data-focus-key={`nav-${item.rotulo}`}
          >
            {item.icone}
            <span>{item.rotulo}</span>
          </button>
        ))}
      </div>

      <div className="navegacao-lateral-rodape">
        <button
          type="button"
          className="navegacao-lateral-perfil"
          onClick={() => abrirEscolha()}
          title={`Perfil: ${perfil.nome} (trocar)`}
          aria-label={`Perfil ${perfil.nome}. Trocar de perfil`}
          data-focusable="true"
          data-focus-key="nav-perfil"
        >
          <Avatar perfil={perfil} tamanho={34} />
          <span className="navegacao-lateral-perfil-nome">{perfil.nome}</span>
        </button>
        <button
          type="button"
          className={`navegacao-lateral-item${pathname === '/ajustes' ? ' ativo' : ''}`}
          aria-current={pathname === '/ajustes' ? 'page' : undefined}
          onClick={() => navigate('/ajustes')}
          data-focusable="true"
          data-focus-key="nav-ajustes"
        >
          <svg viewBox="0 0 24 24" {...tr}>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
          </svg>
          <span>Configurações</span>
        </button>
      </div>
    </nav>
  );
});
