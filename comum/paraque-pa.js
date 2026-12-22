/* Bloco "Para que serve este painel" das 4 páginas de Price Action.
   Fica fora do index.html (que tem orçamento de bytes) e entra no topo, logo acima do gráfico.
   Estilo: comum/paraque.css. Se este arquivo não carregar, a página funciona igual. */
(function () {
  var T = {
    btc: {
      serve: "Aprender a ler um gráfico de velas do Bitcoin e as faixas onde o preço já reagiu no passado, como exercício de leitura.",
      mostra: "Gráfico de velas do Bitcoin (série do Yahoo Finance, coletada para estudo), a faixa de reação mais próxima acima e abaixo do preço e uma frase-resumo calculada só com o passado. Na gaveta Ferramentas: prazo diário, semanal ou mensal, mais zonas, média de 50, Fibonacci, linhas de tendência, figuras e pivôs.",
      le: "Comece pela frase-resumo e pelas duas faixas. Abra Ferramentas para ver mais camadas; cada cartão \"o que é\" traz o nível de evidência da ideia, com o seu significado.",
      nao: "Não mostra o que o preço fará: descreve o que ele fez. Zonas, linhas e figuras são recalculadas a cada atualização e podem mudar. Não é recomendação."
    },
    forex: {
      serve: "Aprender a ler o gráfico de velas de pares de câmbio e as faixas onde o preço já reagiu, um par por vez.",
      mostra: "Gráfico de velas de pares de câmbio, escolhidos por lista (Principais, 7 majores e Cestas) e por ativo. Série diária do Yahoo Finance, coletada de forma automatizada. Mostra a faixa de reação mais próxima acima e abaixo e uma frase-resumo calculada só com o passado; a gaveta Ferramentas traz mais camadas.",
      le: "Escolha a lista e o ativo, comece pela frase-resumo e pelas duas faixas, e abra Ferramentas para o resto. Um item sem dados aparece desabilitado, com o motivo.",
      nao: "Não mostra o que o preço fará: descreve o que ele fez. A série diária vem de uma fonte pública (Yahoo Finance), coletada de forma automatizada. Não é recomendação."
    },
    besst: {
      serve: "Aprender a ler o gráfico de velas dos papéis do Monitor BESST e as faixas onde o preço já reagiu, um papel por vez.",
      mostra: "Gráfico de velas dos papéis do Monitor BESST, escolhidos por lista (Lista do painel e Todos por setor) e por papel. Série diária do Yahoo Finance, coletada de forma automatizada, sem verificação do ajuste a dividendos e a desdobramentos. Mostra a faixa de reação mais próxima acima e abaixo e uma frase-resumo calculada só com o passado.",
      le: "Escolha a lista e o papel, use a busca em listas longas, comece pela frase-resumo e pelas duas faixas e abra Ferramentas para mais camadas.",
      nao: "Não mostra o que o preço fará: descreve o que ele fez. Não avalia a empresa nem o preço-teto do BESST. Não é recomendação."
    },
    pt: {
      serve: "Aprender a ler o gráfico de velas das ações do painel de dividendos de Lisboa e as faixas onde o preço já reagiu, uma ação por vez.",
      mostra: "Gráfico de velas das ações do painel Portugal, escolhidas por lista (Painel Portugal e Principais pagadoras) e por ação. Série diária do Yahoo Finance, coletada de forma automatizada, sem verificação do ajuste a dividendos e a desdobramentos. Mostra a faixa de reação mais próxima acima e abaixo e uma frase-resumo calculada só com o passado.",
      le: "Escolha a lista e a ação, comece pela frase-resumo e pelas duas faixas e abra Ferramentas para mais camadas. \"Principais pagadoras\" segue os critérios do painel de dividendos.",
      nao: "Não mostra o que o preço fará: descreve o que ele fez. Não mostra o preço-teto nem a qualidade financeira, que estão no Monitor de Dividendos Lisboa. Não é recomendação."
    }
  };
  var s = document.currentScript, k = s && s.getAttribute("data-p"), t = T[k];
  if (!t) return;
  function montar() {
    if (document.querySelector("section.pq")) return;
    var reg = document.querySelector('[aria-label="Gráfico de estudo"]');
    var ancora = reg || document.querySelector("p.estudo") || document.querySelector("h1");
    if (!ancora) return;
    var e = document.createElement("section");
    e.className = "pq";
    e.setAttribute("aria-label", "Para que serve este painel");
    var p = document.createElement("p"), b = document.createElement("b");
    b.textContent = "Para que serve:";
    p.append(b, " " + t.serve);
    var d = document.createElement("details"), m = document.createElement("summary");
    m.textContent = "O que mostra, como ler e o que não mostra";
    var dl = document.createElement("dl");
    [["O que mostra", t.mostra], ["Como ler", t.le], ["O que não mostra", t.nao]].forEach(function (x) {
      var a = document.createElement("dt"), c = document.createElement("dd");
      a.textContent = x[0]; c.textContent = x[1]; dl.append(a, c);
    });
    d.append(m, dl);
    e.append(p, d);
    ancora.insertAdjacentElement(reg ? "beforebegin" : "afterend", e);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
