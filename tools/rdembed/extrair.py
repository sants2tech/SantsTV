#!/usr/bin/env python3
"""Extrai links públicos de páginas de catálogo e exporta quatro formatos.

Não acessa contas, não contorna autenticação/DRM e não resolve fontes protegidas.
Links iframe são preservados como embeds; não são anunciados como streams diretos.
"""
from __future__ import annotations

import json
import os
import re
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse, urldefrag, parse_qs

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from bs4 import BeautifulSoup

SOURCE_URL = os.getenv("SOURCE_URL", "https://v1.rdembed.online/")
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "public/rdembed"))
MAX_PAGES = max(1, int(os.getenv("MAX_PAGES", "450")))
TIMEOUT = 22
SKIP_TEXT = {
    "home", "início", "inicio", "sobre", "contato", "contact", "login",
    "entrar", "sair", "next", "previous", "anterior", "próximo", "proximo",
    "mais", "ver mais", "menu", "página inicial", "pagina inicial", "abrir", "assistir", "watch", "play"
}
MEDIA_EXT = (".m3u8", ".mpd", ".mp4", ".mkv", ".ts", ".webm")
ASSET_EXT = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".css", ".js", ".svg", ".ico", ".woff", ".woff2", ".pdf")

session = requests.Session()
retry = Retry(total=3, connect=3, read=2, backoff_factor=2, status_forcelist=(429, 500, 502, 503, 504), allowed_methods=frozenset(["GET"]), respect_retry_after_header=True)
session.mount("https://", HTTPAdapter(max_retries=retry))
session.mount("http://", HTTPAdapter(max_retries=retry))

MEDIA_URL_RE = re.compile(
    r"""(?P<url>(?:https?:)?//[^\s"'<>\\]+?\.(?:m3u8|mpd|mp4|mkv|ts|webm)(?:\?[^\s"'<>\\]*)?|/(?:[^\s"'<>\\]+/)*[^\s"'<>\\]+?\.(?:m3u8|mpd|mp4|mkv|ts|webm)(?:\?[^\s"'<>\\]*)?)""",
    re.I,
)

def public_media_candidates(soup: BeautifulSoup, base: str) -> list[str]:
    """Localiza URLs de mídia explicitamente expostas no HTML público."""
    values = []
    for node in soup.find_all(True):
        for attr in ("src", "href", "data-src", "data-url", "data-hls", "data-stream", "content"):
            raw = node.get(attr)
            if isinstance(raw, str) and raw.strip():
                values.append(raw.strip())
    for script in soup.find_all("script"):
        values.append(script.get_text() or "")
    found = []
    for value in values:
        for match in MEDIA_URL_RE.finditer(value):
            raw = match.group("url").rstrip("),;]")
            candidate = clean_url(urljoin(base, raw))
            parsed = urlparse(candidate)
            if parsed.scheme in ("http", "https") and parsed.path.lower().endswith(MEDIA_EXT):
                if candidate not in found:
                    found.append(candidate)
    return found

def validate_public_stream(url: str) -> tuple[bool, str]:
    """Valida uma URL pública sem contornar autenticação, assinatura ou DRM."""
    try:
        response = session.get(url, headers={"Range": "bytes=0-4095"},
                              timeout=TIMEOUT, stream=True, allow_redirects=True)
        status = response.status_code
        content_type = response.headers.get("content-type", "").lower()
        chunk = next(response.iter_content(4096), b"")
        final_url = response.url
        response.close()
        if status not in (200, 206):
            return False, f"HTTP {status}"
        path = urlparse(final_url).path.lower()
        if path.endswith(".m3u8"):
            ok = b"#EXTM3U" in chunk
            return ok, "HLS validado" if ok else "resposta sem #EXTM3U"
        if path.endswith(".mpd"):
            ok = b"<MPD" in chunk or b":MPD" in chunk
            return ok, "DASH validado" if ok else "resposta sem MPD"
        if path.endswith((".mp4", ".mkv", ".ts", ".webm")):
            ok = content_type.startswith("video/") or "octet-stream" in content_type or chunk.startswith((b"\x00\x00\x00", b"\x1aE\xdf\xa3", b"G"))
            return ok, f"mídia validada ({content_type or 'MIME ausente'})" if ok else f"MIME incompatível: {content_type}"
        return False, "extensão não suportada"
    except Exception as exc:
        return False, f"{type(exc).__name__}: {str(exc)[:140]}"

session.headers.update({
    "User-Agent": "Mozilla/5.0 (compatible; SantsTVCatalogBot/1.0; +https://github.com/sants2tech/SantsTV)",
    "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.7",
})

def clean_url(url: str) -> str:
    url, _ = urldefrag(url)
    return url.rstrip("/") or url

def same_host(url: str, host: str) -> bool:
    return (urlparse(url).hostname or "").lower() == host.lower()

def page_links(soup: BeautifulSoup, base: str, host: str) -> list[str]:
    found = []
    for a in soup.select("a[href]"):
        href = clean_url(urljoin(base, a.get("href", "").strip()))
        parsed = urlparse(href)
        if not same_host(href, host) or parsed.scheme not in ("http", "https"):
            continue
        if parsed.path.lower().endswith(ASSET_EXT):
            continue
        if any(x in parsed.path.lower() for x in ("/wp-json/", "/feed/", "/tag/", "/author/")):
            continue
        if href not in found:
            found.append(href)
    return found

def is_pagination(url: str, anchor_text: str = "") -> bool:
    text = anchor_text.strip().lower()
    p = urlparse(url)
    qs = parse_qs(p.query)
    return (
        text.isdigit()
        or text in {"next", "previous", "anterior", "próximo", "proximo", "»", "«", "›", "‹"}
        or any(k.lower() in {"page", "paged", "pagina", "p"} for k in qs)
        or bool(re.search(r"/page/\d+/?$", p.path, re.I))
    )

def category_for(soup: BeautifulSoup) -> str:
    for selector in ("h1", ".page-title", ".archive-title", "title"):
        node = soup.select_one(selector)
        if node:
            value = " ".join(node.get_text(" ", strip=True).split())
            if value:
                return value[:100]
    return "Sem categoria"

def context_title(node, fallback: str) -> str:
    for selector in ("h1", "h2", "h3", ".title", ".entry-title", ".channel-title", "a"):
        try:
            found = node.select_one(selector)
            if found:
                value = " ".join(found.get_text(" ", strip=True).split())
                if 2 <= len(value) <= 120:
                    return value
        except Exception:
            pass
    value = " ".join(node.get_text(" ", strip=True).split())
    return (value[:120] or fallback or "Canal sem nome")

def classify(url: str) -> str:
    path = urlparse(url).path.lower()
    return "direct" if path.endswith(MEDIA_EXT) or any(ext in url.lower() for ext in MEDIA_EXT) else "embed"

def scrape() -> tuple[list[dict], list[str], list[str]]:
    start = clean_url(SOURCE_URL)
    initial_host = urlparse(start).hostname
    if not initial_host:
        raise RuntimeError("SOURCE_URL inválida.")
    allowed_hosts = {initial_host.lower()}
    queue = deque([(start, "")])
    queued = {start}
    visited: set[str] = set()
    records: dict[str, dict] = {}
    errors: list[str] = []

    while queue and len(visited) < MAX_PAGES:
        url, inherited_category = queue.popleft()
        if url in visited:
            continue
        visited.add(url)
        try:
            response = session.get(url, timeout=TIMEOUT)
            response.raise_for_status()
            final_url = clean_url(response.url)
            final_host = (urlparse(final_url).hostname or "").lower()
            if final_host:
                allowed_hosts.add(final_host)
            if "html" not in response.headers.get("content-type", "").lower():
                continue
            soup = BeautifulSoup(response.text, "html.parser")
            page_category = category_for(soup)
            current_category = inherited_category or page_category

            # Um iframe é guardado junto à página pública estável que o contém.
            # O src interno pode ter token temporário e fica apenas como referência.
            for frame in soup.select("iframe[src]"):
                embed_url = clean_url(urljoin(final_url, frame.get("src", "").strip()))
                if not embed_url.startswith(("http://", "https://")):
                    continue
                parent = frame
                for _ in range(4):
                    if getattr(parent, "parent", None) is None:
                        break
                    parent = parent.parent
                    if getattr(parent, "name", "") in {"article", "li"} or any(
                        token in " ".join(parent.get("class", [])).lower()
                        for token in ("card", "channel", "post", "item", "video")
                    ):
                        break
                title = frame.get("title") or context_title(parent, "")
                if title in {"Canal sem nome", "Sem categoria"}:
                    title = context_title(frame.parent or frame, page_category)
                stable_url = clean_url(final_url)
                records[stable_url] = {
                    "name": title,
                    "category": current_category,
                    "url": stable_url,
                    "embed_url": embed_url,
                    "type": "embed",
                    "source_page": stable_url,
                }

            # Captura somente URLs de mídia explícitas no HTML público.
            # Não consulta APIs privadas nem tenta obter/renovar tokens protegidos.
            for target in public_media_candidates(soup, final_url):
                valid, validation = validate_public_stream(target)
                if not valid:
                    errors.append(f"Stream não validado {target}: {validation}")
                    continue
                label = category_for(soup)
                if not label or label == "Sem categoria":
                    label = Path(urlparse(target).path).name
                records[target] = {
                    "name": label[:120],
                    "category": current_category,
                    "url": target,
                    "type": "direct",
                    "validated": True,
                    "validation": validation,
                    "source_page": final_url,
                }

            # Segue páginas públicas internas de ambos os hosts quando há redirecionamento
            # (o índice pode estar em reidosembeds.lat e os players em v1.rdembed.online).
            for a in soup.select("a[href]"):
                target = clean_url(urljoin(final_url, a.get("href", "").strip()))
                parsed = urlparse(target)
                target_host = (parsed.hostname or "").lower()
                path = parsed.path.lower()
                if target_host not in allowed_hosts or target in visited or target in queued:
                    continue
                if parsed.scheme not in ("http", "https") or any(path.endswith(ext) for ext in ASSET_EXT):
                    continue
                if path.startswith(("/__play/", "/embed/", "/wp-json/")):
                    continue
                hint = ""
                # A categoria é herdada apenas dos índices/listagens, não das páginas de player.
                if target_host != initial_host and (parsed.query or path in {"", "/"}):
                    hint = page_category
                elif "genre=" in parsed.query:
                    hint = page_category
                queue.append((target, hint))
                queued.add(target)
            time.sleep(0.2)
        except Exception as exc:
            errors.append(f"{url}: {type(exc).__name__}: {str(exc)[:180]}")

    result = sorted(records.values(), key=lambda x: (x["category"].casefold(), x["name"].casefold()))
    return result, sorted(visited), errors

def inferred_category(name: str, fallback: str) -> str:
    value = name.casefold()
    rules = [
        ("Adulto", ("adult", "playboy", "sexy", "sex", "penthouse", "venus", "miamitv")),
        ("Esportes", ("sport", "espn", "premiere", "dazn", "ufc", "combate", "futebol", "fifa", "nba", "nfl", "canalgoat", "cazé", "caze")),
        ("Notícias", ("news", "cnn", "bloomberg", "jovem pan", "globonews", "record news", "sbt news", "al jazeera", "euronews")),
        ("Gospel", ("gospel", "canção nova", "cancao nova", "evangelizar", "maanaim", "novo tempo", "pai eterno", "aparecida", "rede vida")),
        ("Infantil e desenhos", ("kids", "disney", "cartoon", "nick", "nickelodeon", "ratimbum", "chaves", "chapolin", "dragon ball", "irmao do jorel", "irmão do jorel", "toon")),
        ("Documentários", ("discovery", "history", "animal planet", "nat geo", "national geographic", "document", "hgtv", "fishtv")),
        ("Canais abertos", ("globo", "sbt", "record", "band", "tv brasil", "cultura", "gazeta", "rede tv")),
        ("Filmes e séries", ("telecine", "hbo", "cinemax", "axn", "amc", "universal", "warner", "tnt", "paramount", "sony", "space", "megapix", "film", "series", "séries")),
        ("Música e variedades", ("mtv", "music", "bis", "trace", "woohoo", "fashion", "food network", "variedades")),
        ("Internacionais", ("(es)", "(pt)", "(en)", "argentina", "portugal", "tyc", "winsports")),
        ("Reality e entretenimento", ("fazenda", "bbb", "reality", "masterchef", "24h")),
    ]
    for category, keywords in rules:
        if any(keyword in value for keyword in keywords):
            return category
    if fallback and fallback.casefold() not in {name.casefold(), "rei dos embeds", "sem categoria"}:
        return fallback
    return "Outros"


def write_outputs(channels: list[dict], pages: list[str], errors: list[str]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).isoformat()
    for channel in channels:
        channel["category"] = inferred_category(channel["name"], channel["category"])
    categories = sorted({c["category"] for c in channels})
    direct = [c for c in channels if c["type"] == "direct"]
    embeds = [c for c in channels if c["type"] == "embed"]

    payload = {
        "source": SOURCE_URL,
        "generated_at": now,
        "total": len(channels),
        "counts": {"direct": len(direct), "embed": len(embeds), "categories": len(categories)},
        "categories": categories,
        "channels": channels,
        "crawl": {"pages_visited": len(pages), "errors": errors},
        "notice": "canais.m3u contém apenas streams diretos validados; páginas e iframes ficam em embeds.m3u."
    }
    (OUTPUT_DIR / "canais.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Lista principal: somente streams diretos validados.
    lines = ["#EXTM3U"]
    for index, channel in enumerate(direct, 1):
        name = channel["name"].replace('"', "'")
        group = channel["category"].replace('"', "'")
        lines.append(f'#EXTINF:-1 tvg-id="rdembed-{index}" group-title="{group}",{name}')
        lines.append(channel["url"])
    (OUTPUT_DIR / "canais.m3u").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # Páginas incorporadas ficam em playlist separada e não são streams diretos.
    embed_lines = ["#EXTM3U"]
    for index, channel in enumerate(embeds, 1):
        name = channel["name"].replace('"', "'")
        group = channel["category"].replace('"', "'")
        embed_lines.extend([f'#EXTINF:-1 tvg-id="rdembed-embed-{index}" group-title="{group}",{name}', channel["url"]])
    (OUTPUT_DIR / "embeds.m3u").write_text("\n".join(embed_lines) + "\n", encoding="utf-8")

    category_ids = {name: idx for idx, name in enumerate(categories, 1)}
    xtream_channels = []
    for index, channel in enumerate(channels, 1):
        xtream_channels.append({
            "num": index,
            "name": channel["name"],
            "stream_type": "live" if channel["type"] == "direct" else "embed",
            "stream_id": index,
            "stream_icon": "",
            "epg_channel_id": "",
            "category_id": category_ids[channel["category"]],
            "direct_source": channel["url"],
            "source_page": channel["source_page"],
        })
    xtream = {
        "generated_at": now,
        "source": SOURCE_URL,
        "categories": [{"category_id": category_ids[name], "category_name": name, "parent_id": 0} for name in categories],
        "channels": xtream_channels,
        "compatibility_note": "Catálogo estruturado para importação. Isto não cria uma API Xtream Codes com autenticação nem converte embeds em streams."
    }
    (OUTPUT_DIR / "xtream-catalog.json").write_text(json.dumps(xtream, ensure_ascii=False, indent=2), encoding="utf-8")

    html = """<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SantsTV — Catálogo Rei dos Embeds</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#090d16;color:#eef2ff}*{box-sizing:border-box}
body{margin:0;padding:20px;max-width:1200px;margin:auto}header{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
h1{font-size:clamp(22px,4vw,34px);margin:8px 0}input,select{background:#151d2d;color:#fff;border:1px solid #33415b;border-radius:10px;padding:12px;min-width:180px}
.layout{display:grid;grid-template-columns:minmax(240px,340px) 1fr;gap:18px;margin-top:18px}
.list{max-height:70vh;overflow:auto;border:1px solid #26344a;border-radius:14px}
.item{display:block;width:100%;text-align:left;background:transparent;color:inherit;border:0;border-bottom:1px solid #1d293b;padding:12px;cursor:pointer}
.item:hover,.item.active{background:#1b2b45}.muted{color:#9aabc4;font-size:13px}.player{background:#111827;border:1px solid #26344a;border-radius:14px;padding:12px;min-height:280px}
iframe,video{width:100%;aspect-ratio:16/9;border:0;background:#000;border-radius:10px}.empty{display:grid;place-items:center;min-height:250px;color:#9aabc4;text-align:center}
a{color:#91c5ff}.warning{color:#f7ca76}.stats{margin:10px 0;color:#aab8ce}
@media(max-width:760px){.layout{grid-template-columns:1fr}.list{max-height:42vh}}
</style></head><body>
<header><div><h1>SantsTV — Rei dos Embeds</h1><div class="muted">Catálogo público extraído automaticamente</div></div></header>
<div class="stats" id="stats">Carregando catálogo…</div>
<header><input id="search" placeholder="Pesquisar canal…" aria-label="Pesquisar canal"><select id="category"><option value="">Todas as categorias</option></select></header>
<div class="layout"><section class="list" id="list"></section><section class="player"><h2 id="title">Selecione um canal</h2><div id="screen" class="empty">Escolha um item na lista.</div><p id="meta" class="muted"></p></section></div>
<script>
let data={channels:[]}, selected=null;
const $=id=>document.getElementById(id);
function render(){
 const q=$('search').value.toLowerCase(), cat=$('category').value;
 const items=data.channels.filter(c=>(!cat||c.category===cat)&&(!q||c.name.toLowerCase().includes(q)));
 $('list').innerHTML='';
 items.forEach(c=>{const b=document.createElement('button');b.className='item'+(selected===c?' active':'');b.innerHTML='<strong></strong><div class="muted"></div>';b.querySelector('strong').textContent=c.name;b.querySelector('.muted').textContent=c.category+' · '+c.type;b.onclick=()=>play(c);$('list').appendChild(b)});
 $('stats').textContent=(data.total??items.length)+' itens · '+(data.counts?.direct??0)+' links diretos · '+(data.counts?.embed??0)+' embeds';
 if(!items.length)$('list').textContent='Nenhum canal encontrado.';
}
function play(c){
 selected=c;$('title').textContent=c.name;$('meta').textContent=c.category+' · '+c.type+' · fonte: '+c.source_page;
 $('screen').innerHTML='';
 if(c.type==='direct'&&/\.(mp4|webm|m3u8|mpd)(\?|$)/i.test(c.url)){
  const v=document.createElement('video');v.controls=true;v.autoplay=true;v.src=c.url;$('screen').appendChild(v);
 }else{
  const f=document.createElement('iframe');f.src=c.url;f.allow='autoplay; fullscreen; picture-in-picture';f.allowFullscreen=true;f.referrerPolicy='no-referrer';$('screen').appendChild(f);
 }
 render();
}
fetch('./canais.json').then(r=>r.json()).then(d=>{data=d;[...new Set(d.channels.map(c=>c.category))].sort().forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c;$('category').appendChild(o)});render()}).catch(()=>{$('stats').textContent='Não foi possível carregar canais.json. Execute o workflow no GitHub.'});
$('search').addEventListener('input',render);$('category').addEventListener('change',render);
</script></body></html>"""
    (OUTPUT_DIR / "index.html").write_text(html, encoding="utf-8")

    report = [
        "# Relatório de extração — Rei dos Embeds",
        "",
        f"- Gerado em: {now}",
        f"- Páginas visitadas: {len(pages)}",
        f"- Registros catalogados: {len(channels)}",
        f"- Links diretos identificados: {len(direct)}",
        f"- Links de incorporação (embed): {len(embeds)}",
        f"- Categorias: {len(categories)}",
        f"- Erros de acesso: {len(errors)}",
        "",
        "## Limitações",
        "- O extrator coleta URLs de mídia explicitamente expostas no HTML público e valida a resposta.",
        "- Iframes permanecem como embeds; não há extração de tokens, DRM ou fontes protegidas.",
        "- canais.m3u contém somente streams diretos validados; embeds.m3u mantém páginas de incorporação separadas.",
        "- xtream-catalog.json é um catálogo de importação, não um servidor Xtream Codes.",
        "",
        "## Erros",
        *([f"- {e}" for e in errors] if errors else ["- Nenhum erro registrado."]),
    ]
    (OUTPUT_DIR / "relatorio.md").write_text("\n".join(report) + "\n", encoding="utf-8")

def main() -> None:
    channels, pages, errors = scrape()
    write_outputs(channels, pages, errors)
    print(json.dumps({
        "pages_visited": len(pages),
        "channels": len(channels),
        "direct": sum(c["type"] == "direct" for c in channels),
        "embeds": sum(c["type"] == "embed" for c in channels),
        "errors": len(errors),
        "output": str(OUTPUT_DIR),
    }, ensure_ascii=False, indent=2))
    if not channels:
        raise SystemExit("Nenhum canal identificado. Verifique o domínio/estrutura no log do Actions.")

if __name__ == "__main__":
    main()
