/**
 * Histórico: o que foi assistido, com o ponto onde parou. Clicar retoma o
 * título; o × tira da lista. São os mesmos dados do "Continue assistindo" do
 * Início (localStorage `saimo-continuar`); nada aqui é inventado.
 */
import { useState } from 'react';
import { BarraTopo } from '../components/BarraTopo';
import { CartaoCapa } from '../components/Telas';
import { lista as listaAndamento, remover as removerAndamento } from '../services/continuar';
import { useAbrirVod } from './compartilhado';

function haQuanto(ms: number): string {
  const min = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  if (min < 1) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export function Historico() {
  const abrirVod = useAbrirVod();
  const [andamento, setAndamento] = useState(listaAndamento);

  return (
    <div className="tela tela-com-barra">
      <BarraTopo />
      <div className="tela-miolo">
        <h1 className="tela-titulo">Histórico</h1>
        <p className="tela-sub">
          {andamento.length === 0
            ? 'O que você assistir aparece aqui, com o ponto onde parou.'
            : `${andamento.length} ${andamento.length === 1 ? 'título' : 'títulos'} assistidos`}
        </p>

        {andamento.length === 0 ? (
          <div className="tela-vazio">
            <h2>Nada por aqui ainda</h2>
            <p>Assista a um filme ou episódio e ele aparece aqui para retomar depois.</p>
          </div>
        ) : (
          <div className="grade">
            {andamento.map((a) => (
              <div key={a.origem.titulo} className="grade-item">
                <CartaoCapa
                  titulo={a.origem.titulo}
                  capa={a.origem.capa}
                  rotulo={`${a.rotulo} · ${haQuanto(a.quando)}`}
                  progresso={a.fracao}
                  aoAbrir={() => abrirVod(a.origem)}
                />
                <button
                  className="grade-tirar"
                  title="Tirar do histórico"
                  onClick={() => {
                    removerAndamento(a.origem.titulo);
                    setAndamento(listaAndamento());
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
