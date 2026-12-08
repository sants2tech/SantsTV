/**
 * Perfil — tela do pôster Dark Neon Experience, com dados reais.
 *
 * Avatar e nome do perfil ativo, contagens da Minha lista e do Histórico, e
 * os atalhos: Minha lista, Histórico, Preferências, Controle dos Pais, Sobre
 * a SantsTV e trocar de perfil. Não há e-mail no perfil do app, então nenhum
 * e-mail é mostrado (nada inventado).
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarraTopo } from '../components/BarraTopo';
import { abrirEscolha, assinar as assinarPerfis, ativo as perfilAtivo, versaoAtual as versaoPerfis } from '../perfis/perfis';
import { Avatar } from '../perfis/EscolhaPerfil';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { lista as listaAndamento } from '../services/continuar';
import { lista as vodFavoritos } from '../services/vodFavoritos';
import { useSyncExternalStore } from 'react';
import './Perfil.css';

const tr = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function Perfil() {
  const navigate = useNavigate();
  useSyncExternalStore(assinarPerfis, versaoPerfis);
  const perfil = perfilAtivo();
  const [favCanais] = useLocalStorage<string[]>('tv-favorites', []);
  const [andamento] = useState(listaAndamento);
  const [favVod] = useState(vodFavoritos);

  const linhas = [
    { rotulo: 'Minha lista', detalhe: `${favCanais.length + favVod.length} itens`, aoAbrir: () => navigate('/favoritos'),
      icone: <svg viewBox="0 0 24 24" {...tr}><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7 7-7Z" /></svg> },
    { rotulo: 'Histórico', detalhe: `${andamento.length} itens`, aoAbrir: () => navigate('/historico'),
      icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> },
    { rotulo: 'Preferências', detalhe: 'Idioma, legendas, etc.', aoAbrir: () => navigate('/ajustes'),
      icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 .3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg> },
    { rotulo: 'Controle dos Pais', detalhe: 'Proteção por PIN', aoAbrir: () => navigate('/ajustes'),
      icone: <svg viewBox="0 0 24 24" {...tr}><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg> },
    { rotulo: 'Sobre a SantsTV', detalhe: 'Versão 1.5.0', aoAbrir: () => navigate('/sobre'),
      icone: <svg viewBox="0 0 24 24" {...tr}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg> },
  ];

  return (
    <div className="tela tela-com-barra perfil-tela">
      <BarraTopo />
      <section className="perfil-cartao">
        <div className="perfil-avatar-grande"><Avatar perfil={perfil} tamanho={96} /></div>
        <h1>{perfil.nome}</h1>
        <p className="perfil-sub">Sua conta, suas preferências.</p>
        <button type="button" className="perfil-editar" onClick={() => abrirEscolha()}>
          Editar perfil
        </button>
        <ul className="perfil-lista">
          {linhas.map((l) => (
            <li key={l.rotulo}>
              <button type="button" onClick={l.aoAbrir}>
                <span className="perfil-linha-icone">{l.icone}</span>
                <span className="perfil-linha-rotulo">{l.rotulo}</span>
                <span className="perfil-linha-detalhe">{l.detalhe}</span>
                <span className="perfil-linha-seta" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="perfil-sair" onClick={() => abrirEscolha()}>
          Trocar de perfil
        </button>
        <p className="perfil-rodape">SantsTV — sua TV, do seu jeito.</p>
      </section>
    </div>
  );
}
