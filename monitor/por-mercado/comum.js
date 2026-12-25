/* Peças de "Um mercado por vez" que os painéis em passos também usam: carga dos dados, data da coleta, textos de fonte e de
   pesquisa, botões de escolha e tabela simples. */
(function (raiz) {
  "use strict";
  const {esc} = raiz.GraficoPorMercado, SITE = new URL("../../", location.href).href, $ = (id) => document.getElementById(id);
  // Os dados são os mesmos de Mercados e ciclos (branch dados-mercados). Em localhost vale a amostra sintética.
  const DADOS_URL = ["localhost", "127.0.0.1"].includes(location.hostname) ? "../mercados/_amostra/mercados.json"
    : "https://raw.githubusercontent.com/nilsonjacobcosta/market-lab/dados-mercados/mercados.json";

  const ligacao = (texto, url) => `<a href="${esc(new URL(url, SITE).href)}">${esc(texto)}</a>`;

  const referencia = (r) => `${esc(r.texto)}, ${r.doi ? `<a href="https://doi.org/${esc(r.doi)}" rel="noopener">DOI ${esc(r.doi)}</a>` : `<a href="${esc(r.url)}" rel="noopener">página do artigo</a>`}`;
  const pesquisa = (p) => `<p><b>O que a pesquisa diz.</b> ${esc(p.nivel)}: ${esc(p.texto)} ${p.refs.map(referencia).join("; ")}.</p>`;

  const fonte = (f) => `${esc(f.serie)}: <a href="${esc(f.url)}" rel="noopener">${esc(f.fonte)}</a>, ${esc(f.ultimo + f.atraso)}${f.licenca ? `, <a href="${esc(f.licencaUrl)}" rel="noopener">licença ${esc(f.licenca)}</a>` : ""}`;
  const fontes = (l) => `<p><b>Fontes.</b> ${l.map(fonte).join("; ")}.</p>`;
  const atrasos = (l) => l.map((a) => `<p class="atraso">${esc(a)}</p>`).join("");

  const escolha = (nome, itens, ligado) => `<div class="seg" role="group" aria-label="${esc(nome)}">${itens.map((r, i) => `<button type="button" data-i="${i}" aria-pressed="${i === ligado}">${esc(r)}</button>`).join("")}</div>`;
  const tabela = (colunas, linhas) => `<table class="dados"><thead><tr>${colunas.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join("")}</tr>`).join("")}</tbody></table>`;

  // Liga os botões de uma escolha e chama f com a posição; já começa em `ligado`.
  function trocar(host, f, ligado) {
    const mudar = (i) => { host.querySelectorAll(":scope > [data-i], :scope > .seg > [data-i]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i))); f(i); };
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) mudar(+b.dataset.i); });
    mudar(ligado);
  }

  function mostrarColeta(d) {
    const el = $("status"), dias = d.gerado_utc ? Math.floor((Date.now() - new Date(d.gerado_utc)) / 864e5) : null, atrasada = dias == null || dias > 4;
    el.classList.toggle("alerta", atrasada);
    el.textContent = `Dados coletados em ${d.gerado_brt || "data não informada"} (horário de Brasília).`
      + (atrasada ? ` ATENÇÃO: a última coleta tem ${dias == null ? "idade desconhecida" : dias + " dias"}, e os números podem estar desatualizados.` : "");
    $("amostra").hidden = d.amostra_sintetica !== true;
    const cpi = (d.series || {}).cpi_eua, bls = $("data-bls"), ano = $("ano-nyfed");   // os termos do BLS pedem a data em que os dados foram obtidos
    if (bls && cpi && cpi.coletado_utc) bls.textContent = cpi.coletado_utc.slice(0, 10).split("-").reverse().join("/");
    if (ano && d.gerado_utc) ano.textContent = d.gerado_utc.slice(0, 4);
  }

  // Busca os arquivos de texto e os dados, nessa ordem, e entrega todos a `mostrar`. Se algo falhar, `principal` recebe o aviso.
  // `dados` é o endereço do arquivo de dados; o padrão são as séries de Mercados e ciclos.
  const buscar = (url) => fetch(url + "?v=" + Date.now(), {cache: "no-store"}).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  function carregar(textos, principal, mostrar, dados = DADOS_URL) {
    Promise.all([...textos, dados].map((u) => buscar(u))).then((r) => { mostrarColeta(r[r.length - 1]); mostrar(...r); }).catch((e) => {
      console.error(e);
      $("status").classList.add("alerta");
      $("status").textContent = "Não foi possível carregar os dados coletados. Recarregue a página; se continuar assim, a coleta automática pode estar com problema.";
      principal.innerHTML = '<p class="vazio">Painéis indisponíveis no momento.</p>';
    });
  }

  raiz.ComumPorMercado = {ligacao, pesquisa, fontes, atrasos, escolha, trocar, tabela, carregar};
})(this);
