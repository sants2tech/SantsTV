# Extrator Rei dos Embeds — SantsTV

Automação GitHub Actions para catalogar links publicamente disponíveis em `https://v1.rdembed.online/` e gerar quatro saídas separadas.

## Arquivos gerados

Após a primeira execução bem-sucedida, estarão em `public/rdembed/`:

- `canais.m3u` — lista M3U com os links catalogados e grupos por categoria.
- `canais.json` — catálogo completo, tipo do link, categoria e página de origem.
- `index.html` — player/listagem web com pesquisa e filtro.
- `xtream-catalog.json` — estrutura de categorias e canais para importação.
- `relatorio.md` — contagem, páginas consultadas e erros.

## Executar

1. Abra a aba **Actions** do repositório.
2. Selecione **Atualizar catálogo Rei dos Embeds**.
3. Clique em **Run workflow**.
4. Aguarde o job terminar.
5. Consulte `public/rdembed/` no repositório.

O workflow também executa automaticamente a cada 6 horas.

## URLs quando GitHub Pages estiver habilitado

Se o site do repositório estiver publicado em GitHub Pages, os arquivos poderão ser acessados em:

- `https://sants2tech.github.io/SantsTV/rdembed/canais.m3u`
- `https://sants2tech.github.io/SantsTV/rdembed/canais.json`
- `https://sants2tech.github.io/SantsTV/rdembed/`
- `https://sants2tech.github.io/SantsTV/rdembed/xtream-catalog.json`

A disponibilidade depende da configuração de Pages do repositório.

## Limitações técnicas e uso responsável

- O extrator visita apenas páginas públicas do domínio de catálogo configurado.
- Não contorna login, paywall, DRM, geobloqueio ou proteções técnicas.
- Não tenta obter tokens privados nem desmontar players de terceiros.
- Iframes são classificados como `embed`; não são streams M3U diretos e podem não tocar em players IPTV.
- `xtream-catalog.json` é um formato de catálogo/importação. Um serviço Xtream Codes real exige backend próprio, autenticação e endpoints de API.
- A extração pode variar se o site alterar seu HTML, exigir JavaScript ou bloquear robôs.

O total efetivamente encontrado será informado no relatório. O número anunciado pelo site não é tratado como quantidade confirmada.
