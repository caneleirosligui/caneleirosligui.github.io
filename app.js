/* Caneleiros Ligui 2026 — front estático, lê data/site.json */
(function () {
  "use strict";

  const ESTADO = { dados: null, rodadaSel: null };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function iniciais(nome) {
    const stop = new Set(["de", "da", "do", "dos", "das", "e", "the"]);
    const parts = String(nome || "")
      .replace(/[^\p{L}\p{N}\s.]/gu, " ")
      .trim()
      .split(/\s+/)
      .filter((w) => w && !stop.has(w.toLowerCase()) && !/^\d+$/.test(w));
    if (!parts.length) return "CL";
    const token = (s) => s.replace(/\./g, "");
    if (parts.length === 1) return token(parts[0]).slice(0, 2).toUpperCase();
    return (token(parts[0])[0] + token(parts[1])[0]).toUpperCase();
  }

  function escudo(url, nome) {
    const ini = esc(iniciais(nome));
    if (!url) {
      return `<span class="escudo-wrap"><span class="escudo-fb" aria-hidden="true">${ini}</span></span>`;
    }
    return `<span class="escudo-wrap"><img class="escudo" src="${esc(url)}" alt="" width="36" height="36" onerror="this.style.display='none';var f=this.nextElementSibling;if(f)f.hidden=false"><span class="escudo-fb" hidden aria-hidden="true">${ini}</span></span>`;
  }

  function fmtPts(n) {
    if (n === null || n === undefined || n === "") return "—";
    return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* Pontos no mesmo arredondamento que a tela, para a diferença bater com a subtração visual. */
  function ptsArred(n) {
    const s = fmtPts(n);
    if (s === "—") return null;
    return Number(s.replace(/\./g, "").replace(",", "."));
  }

  function fmtRs(n) {
    return Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function fmtQuando(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const fmt = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`;
  }

  function fmtHora(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const fmt = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return fmt.format(d);
  }

  function rotuloVariacao(n) {
    if (!n) return { cls: "var-igual", txt: "=", label: "sem mudança de posição" };
    if (n > 0) return { cls: "var-sobe", txt: "↑" + n, label: "subiu " + n + (n === 1 ? " posição" : " posições") };
    const d = Math.abs(n);
    return { cls: "var-desce", txt: "↓" + d, label: "caiu " + d + (d === 1 ? " posição" : " posições") };
  }

  function fmtIntervaloRodadas(arr) {
    if (!arr || !arr.length) return "—";
    if (arr.length === 1) return String(arr[0]);
    return arr[0] + " a " + arr[arr.length - 1];
  }

  function escudosPorTime(dados) {
    const map = {};
    (dados.classificacao || []).forEach((t) => { if (t.time_id) map[t.time_id] = t.escudo; });
    return map;
  }

  function blocoTime(t, escudos) {
    const url = t.escudo || (escudos && escudos[t.time_id]) || "";
    return `${escudo(url, t.nome)}<span><span class="time-nome">${esc(t.nome)}</span>${t.dono ? `<span class="time-dono"><br>${esc(t.dono)}</span>` : ""}</span>`;
  }

  function parseHash() {
    const h = (location.hash || "#inicio").replace(/^#/, "").toLowerCase();
    if (!h || h === "inicio" || h === "home") return { view: "inicio" };
    if (h === "medalhas") return { view: "medalhas" };
    if (h === "parciais") return { view: "parciais" };
    if (h === "2027") return { view: "2027" };
    const m = h.match(/^copa-([1-4])$/);
    if (m) return { view: "copa", n: Number(m[1]) };
    return { view: "inicio" };
  }

  function rotaPath(rota) {
    if (rota.view === "copa") return "copa-" + rota.n;
    return rota.view;
  }

  function tituloRota(rota) {
    if (rota.view === "inicio") return "Início — Caneleiros Ligui 2026";
    if (rota.view === "medalhas") return "Medalhas — Caneleiros Ligui 2026";
    if (rota.view === "parciais") return "Parciais — Caneleiros Ligui 2026";
    if (rota.view === "copa") return "Copa " + rota.n + " — Caneleiros Ligui 2026";
    if (rota.view === "2027") return "Caneleiros Ligui 2027";
    return "Caneleiros Ligui 2026";
  }

  function registrarPageView(rota) {
    if (typeof gtag !== "function") return;
    const path = "/" + rotaPath(rota);
    gtag("event", "page_view", {
      page_title: tituloRota(rota),
      page_location: location.href,
      page_path: path,
    });
  }

  function setNav(rota) {
    const em2027 = rota.view === "2027";
    const btn2027 = $("btn-2027");
    if (btn2027) {
      if (em2027) btn2027.setAttribute("aria-current", "page");
      else btn2027.removeAttribute("aria-current");
    }
    document.querySelectorAll(".nav > a").forEach((a) => {
      const on = !em2027 && (
        (rota.view === "inicio" && a.dataset.nav === "inicio") ||
        (rota.view === "medalhas" && a.dataset.nav === "medalhas") ||
        (rota.view === "parciais" && a.dataset.nav === "parciais")
      );
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const wrap = document.querySelector(".nav-copas");
    wrap.dataset.ativa = (!em2027 && rota.view === "copa") ? "true" : "false";
    document.querySelectorAll("#menu-copas a").forEach((a) => {
      const n = Number(a.dataset.copa);
      if (!em2027 && rota.view === "copa" && rota.n === n) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function fecharMenu() {
    const menu = $("menu-copas");
    const btn = $("btn-copas");
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  function abrirMenu() {
    const menu = $("menu-copas");
    const btn = $("btn-copas");
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
  }

  function renderMeta(dados) {
    const m = dados.meta || {};
    const last = m.ultima_rodada_encerrada;
    const atual = m.rodada_atual;
    const parcial = m.rodada_parcial;
    let rodada;
    if (parcial) rodada = `Parcial da rodada ${parcial}`;
    else if (last && atual && last !== atual) rodada = `Até a rodada ${last} · rodada atual ${atual}`;
    else rodada = `Rodada ${last || atual || "—"}`;
    const status = m.status_mercado_nome ? ` · mercado ${m.status_mercado_nome.replace(/_/g, " ")}` : "";
    const quando = m.atualizado_em ? ` · atualizado em ${fmtQuando(m.atualizado_em)}` : "";
    $("meta-linha").textContent = rodada + status + quando;
  }

  function renderInicio(dados) {
    const escudos = escudosPorTime(dados);
    const tabela = dados.classificacao || [];
    const rec = dados.maior_pontuacao || {};
    const v = (rec.vencedores || [])[0];
    let recorde = "<p>Ainda não há pontuações.</p>";
    if (v) {
      recorde = `
        <div class="recorde card">
          <p class="rotulo">Maior pontuação de uma rodada</p>
          <div class="linha-time">
            ${blocoTime(v, escudos)}
            <div class="pts">${fmtPts(v.pontos)}</div>
          </div>
          <p class="rodada">Rodada ${esc(v.rodada)}${rec.empate ? " · empate no recorde" : ""}</p>
        </div>`;
    }

    const liderArred = tabela.reduce((max, t) => {
      const a = ptsArred(t.pontos);
      if (a == null) return max;
      return max == null || a > max ? a : max;
    }, null);

    const linhas = tabela.map((t) => {
      const zona = t.zona_premiacao ? " zona" : "";
      const premio = t.premio ? `<span class="premio-pos">${fmtRs(t.premio)}</span>` : "";
      const arred = ptsArred(t.pontos);
      const dif = (liderArred != null && arred != null) ? liderArred - arred : 0;
      const difHtml = dif > 0
        ? `<span class="pts-dif" aria-label="${esc(fmtPts(dif))} pontos atrás do líder">−${fmtPts(dif)}</span>`
        : "";
      return `<li class="${zona.trim()}">
        <span class="pos">${t.posicao}º</span>
        ${escudo(t.escudo, t.nome)}
        <span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"><br>${esc(t.dono || "")}</span>${premio}</span>
        <span class="meta-pts"><span class="pts-cell">${fmtPts(t.pontos)}</span>${difHtml}</span>
      </li>`;
    }).join("");

    const pr = dados.premiacao || {};
    const itens = (pr.itens || []).map((it) => {
      const quem = (it.ganhadores && it.ganhadores.length)
        ? it.ganhadores.map((g) => {
            const extra = g.rodada ? ` · rodada ${g.rodada} (${fmtPts(g.pontos)})` : "";
            return `${esc(g.nome)}${g.dono ? " (" + esc(g.dono) + ")" : ""}${extra}`;
          }).join("; ")
        : "A definir";
      let tag = "";
      if (it.situacao === "campeão") tag = `<span class="tag tag-campeao">campeão</span>`;
      else if (it.situacao === "líder no momento") tag = `<span class="tag tag-lider">líder no momento</span>`;
      return `<li>
        <span>${esc(it.label)}${tag}</span>
        <span class="valor">${fmtRs(it.valor)}</span>
        <span class="quem">${quem}</span>
      </li>`;
    }).join("");

    $("view-inicio").innerHTML = `
      <h2>Classificação geral</h2>
      ${dados.classificacao_parcial || (dados.meta && dados.meta.rodada_parcial) ? `<p class="fase-copa">Inclui pontos parciais da rodada ${esc(dados.meta.rodada_parcial)}.</p>` : ""}
      ${recorde}
      <ol class="lista-classif card">${linhas}</ol>
      <h2>Premiação</h2>
      <div class="card">
        <p class="arrecada">Total arrecadado: 35 × ${fmtRs(pr.taxa || 100)} = <strong>${fmtRs(pr.arrecadado || 3500)}</strong></p>
        <ul class="lista-premios">${itens}</ul>
      </div>`;
  }

  function renderMedalhas(dados) {
    const escudos = escudosPorTime(dados);
    const med = dados.medalhas || {};
    const quadro = med.quadro || [];
    const last = (dados.meta && dados.meta.ultima_rodada_encerrada) || 1;
    if (ESTADO.rodadaSel == null) ESTADO.rodadaSel = last;
    if (ESTADO.rodadaSel > last) ESTADO.rodadaSel = last;
    if (ESTADO.rodadaSel < 1) ESTADO.rodadaSel = 1;

    const rows = quadro.map((t) => {
      const total = (t.ouro || 0) + (t.prata || 0) + (t.bronze || 0);
      return `<tr>
        <td class="time"><div class="time-cell">${escudo(escudos[t.time_id], t.nome)}<span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"><br>${esc(t.dono || "")}</span></span></div></td>
        <td class="med-o">${t.ouro}</td>
        <td class="med-p">${t.prata}</td>
        <td class="med-b">${t.bronze}</td>
        <td>${total}</td>
      </tr>`;
    }).join("");

    const opts = [];
    for (let r = last; r >= 1; r--) opts.push(`<option value="${r}"${r === ESTADO.rodadaSel ? " selected" : ""}>Rodada ${r}</option>`);

    $("view-medalhas").innerHTML = `
      <h2>Medalhistas da rodada</h2>
      <div class="seletor-rodada">
        <button type="button" id="rod-ant" aria-label="Rodada anterior">‹</button>
        <label class="sr-only" for="sel-rodada">Escolher rodada</label>
        <select id="sel-rodada" aria-label="Rodada">${opts.join("")}</select>
        <button type="button" id="rod-prox" aria-label="Próxima rodada">›</button>
      </div>
      <div id="medalhistas"></div>
      <h2>Quadro de medalhas</h2>
      <div class="card scroll-x">
        <table class="quadro">
          <thead>
            <tr>
              <th class="time">Time</th>
              <th class="med-o">Ouro</th>
              <th class="med-p">Prata</th>
              <th class="med-b">Bronze</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;

    renderMedalhistas(dados, ESTADO.rodadaSel, escudos);
    $("sel-rodada").addEventListener("change", (e) => {
      ESTADO.rodadaSel = Number(e.target.value);
      renderMedalhistas(dados, ESTADO.rodadaSel, escudos);
    });
    $("rod-ant").addEventListener("click", () => trocarRodada(dados, escudos, -1, last));
    $("rod-prox").addEventListener("click", () => trocarRodada(dados, escudos, 1, last));
  }

  function trocarRodada(dados, escudos, delta, last) {
    const n = Math.min(last, Math.max(1, ESTADO.rodadaSel + delta));
    ESTADO.rodadaSel = n;
    const sel = $("sel-rodada");
    if (sel) sel.value = String(n);
    renderMedalhistas(dados, n, escudos);
  }

  function renderMedalhistas(dados, rodada, escudos) {
    const bloco = (dados.medalhas && dados.medalhas.por_rodada && dados.medalhas.por_rodada[String(rodada)]) || {};
    const faixas = [
      ["ouro", "Ouro"],
      ["prata", "Prata"],
      ["bronze", "Bronze"],
    ].map(([k, titulo]) => {
      const lista = bloco[k] || [];
      if (!lista.length) {
        return `<div class="faixa-medalha ${k}"><h4>${titulo}</h4><p>Nenhum medalhista.</p></div>`;
      }
      const itens = lista.map((t) =>
        `<div class="item-med">${blocoTime(t, escudos)}<span class="pts-cell">${fmtPts(t.pontos)}</span></div>`
      ).join("");
      return `<div class="faixa-medalha ${k}"><h4>${titulo}${lista.length > 1 ? " · empate" : ""}</h4>${itens}</div>`;
    }).join("");
    const dest = $("medalhistas");
    if (dest) dest.innerHTML = `<div class="medalhistas">${faixas}</div>`;
  }

  function rotuloFase(copa) {
    const map = {
      nao_iniciada: "Não iniciada",
      grupos: "Fase de grupos",
      oitavas: "Oitavas de final",
      quartas: "Quartas de final",
      semifinal: "Semifinal",
      final: "Final",
      encerrada: "Encerrada",
    };
    return map[copa.fase] || copa.fase;
  }

  function renderCopa(dados, n) {
    const escudos = escudosPorTime(dados);
    const copa = (dados.copas || []).find((c) => c.id === n);
    if (!copa) {
      $("view-copa").innerHTML = `<p>Copa ${n} não encontrada.</p>`;
      return;
    }
    const camp = copa.mata_mata && copa.mata_mata.campeao;
    const campeaoHtml = camp
      ? `<div class="campeao-copa">${blocoTime(camp, escudos)}<span class="tag tag-campeao">campeão</span></div>`
      : "";

    const grupos = ["A", "B", "C", "D"].map((g) => {
      const tab = (copa.grupos && copa.grupos[g]) || [];
      const lis = tab.map((t) => {
        const cl = t.classificado ? " classificado" : "";
        const tag = t.classificado ? `<span class="tag-cl">classificado</span>` : "";
        return `<li class="${cl.trim()}">
          <span class="pos">${t.posicao}º</span>
          <span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"> · ${esc(t.dono || "")}</span> ${tag}</span>
          <span class="pts-cell">${fmtPts(t.pontos)}</span>
        </li>`;
      }).join("");
      return `<div class="grupo card"><h3>Grupo ${g}</h3><ol>${lis}</ol></div>`;
    }).join("");

    const mm = copa.mata_mata || {};
    const fases = [
      { nome: "Oitavas", rodada: copa.oitavas_rodada, jogos: mm.oitavas || [] },
      { nome: "Quartas", rodada: copa.quartas_rodada, jogos: mm.quartas || [] },
      { nome: "Semifinal", rodada: copa.semi_rodada, jogos: mm.semifinais || [] },
      { nome: "Final", rodada: copa.final_rodada, jogos: mm.final ? [mm.final] : [] },
    ];

    const chave = fases.map((f) => {
      const jogos = f.jogos.map((j, i) => renderJogo(j, i, escudos, f.nome)).join("");
      return `<div class="fase-bloco"><h3>${esc(f.nome)} · rodada ${f.rodada}</h3>${jogos || "<p>A definir.</p>"}</div>`;
    }).join("");

    $("view-copa").innerHTML = `
      <h2>${esc(copa.nome)}</h2>
      <p class="fase-copa">Grupos: rodadas ${esc(fmtIntervaloRodadas(copa.rodadas_grupos))} · ${esc(rotuloFase(copa))}</p>
      ${campeaoHtml}
      <h3>Fase de grupos</h3>
      <div class="grupos">${grupos}</div>
      <h3>Mata-mata</h3>
      <div class="chave">${chave}</div>`;
  }

  function renderJogo(j, idx, escudos, faseNome) {
    const lado = (ladoObj, vencedorId) => {
      if (!ladoObj) {
        return `<div class="lado definir"><span class="time-nome">A definir</span><span class="pts-cell">—</span></div>`;
      }
      const win = vencedorId && ladoObj.time_id === vencedorId && !j.pendente;
      const seed = ladoObj.seed ? ` · ${esc(ladoObj.seed)}` : "";
      return `<div class="lado${win ? " vencedor" : ""}">
        <span>${escudo(escudos[ladoObj.time_id], ladoObj.nome)} <span class="time-nome">${esc(ladoObj.nome)}</span><span class="time-dono">${ladoObj.dono ? " · " + esc(ladoObj.dono) : ""}${seed}</span></span>
        <span class="pts-cell">${j.pendente && (ladoObj.pontos === null || ladoObj.pontos === undefined) ? "—" : fmtPts(ladoObj.pontos)}</span>
      </div>`;
    };
    // layout of lado has escudo inline - the CSS expects grid 1fr auto. Let me use a cleaner structure.
    const lado2 = (ladoObj, vencedorId) => {
      if (!ladoObj) {
        return `<div class="lado definir"><span class="time-nome">A definir</span><span class="pts-cell">—</span></div>`;
      }
      const win = vencedorId && ladoObj.time_id === vencedorId && !j.pendente;
      const seed = ladoObj.seed ? ` · ${esc(ladoObj.seed)}` : "";
      return `<div class="lado${win ? " vencedor" : ""}">
        <span class="lado-time">${escudo(escudos[ladoObj.time_id], ladoObj.nome)}<span><span class="time-nome">${esc(ladoObj.nome)}</span><span class="time-dono"><br>${esc(ladoObj.dono || "")}${seed}</span></span></span>
        <span class="pts-cell">${(j.pendente && (ladoObj.pontos === null || ladoObj.pontos === undefined)) ? "—" : fmtPts(ladoObj.pontos)}</span>
      </div>`;
    };
    const nota = j.empate && j.desempate
      ? `<p class="empate-nota">Empate nos pontos. Desempate: ${j.desempate === "classificacao_geral" ? "classificação geral / cartoletas" : esc(j.desempate)}.</p>`
      : "";
    const meta = j.jogo ? `${faseNome} ${j.jogo}` : faseNome;
    return `<article class="jogo"><div class="jogo-meta">${esc(meta)}</div>${lado2(j.a, j.vencedor_id)}${lado2(j.b, j.vencedor_id)}${nota}</article>`;
  }


  function renderParciais(dados, parciais) {
    const dest = $("view-parciais");
    if (!parciais || !Array.isArray(parciais.times)) {
      dest.innerHTML = "<h2>Parciais</h2><p>Não foi possível carregar as parciais.</p>";
      return;
    }
    const escudos = escudosPorTime(dados);
    const hora = fmtHora(parciais.atualizado_em);
    const quando = hora ? `Atualizado às ${hora} (Brasília).` : "";
    const intervalo = "As parciais são atualizadas a cada 10 minutos durante os jogos.";
    const nota = parciais.em_andamento ? (parciais.nota || "") : "";
    const linhasInfo = [
      parciais.mensagem || "",
      parciais.texto_jogos || "",
      quando,
      intervalo,
      nota,
    ].filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join("");

    const porRodada = (parciais.times || []).slice().sort((a, b) => (a.posicao_rodada || 99) - (b.posicao_rodada || 99));
    const lisRodada = porRodada.map((t) => {
      const total = t.atletas_total || 12;
      return `<li${t.escalacao && t.escalacao.length ? ' class="tem-escalacao"' : ""}${attrsLinhaTime(t, "r")}>
        <span class="pos">${t.posicao_rodada}º</span>
        ${escudo(t.escudo || escudos[t.time_id], t.nome)}
        <span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"><br>${esc(t.dono || "")}</span></span>
        <span class="meta-pts"><span class="pts-cell">${fmtPts(t.pontos_parcial)}</span><span class="jogados">${t.atletas_jogados}/${total} jogadores</span></span>
      </li>`;
    }).join("");

    const porGeral = (parciais.times || []).slice().sort((a, b) => (a.posicao_parcial || 99) - (b.posicao_parcial || 99));
    const lisGeral = porGeral.map((t) => {
      const zona = t.zona_premiacao ? " zona" : "";
      const v = rotuloVariacao(parciais.em_andamento ? t.variacao : 0);
      const cls = [zona.trim(), t.escalacao && t.escalacao.length ? "tem-escalacao" : ""].filter(Boolean).join(" ");
      return `<li class="${cls}"${attrsLinhaTime(t, "g")}>
        <span class="pos">${t.posicao_parcial}º</span>
        <span class="variacao ${v.cls}" title="${esc(v.label)}" aria-label="${esc(v.label)}">${v.txt}</span>
        ${escudo(t.escudo || escudos[t.time_id], t.nome)}
        <span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"><br>${esc(t.dono || "")}</span></span>
        <span class="meta-pts"><span class="pts-cell">${fmtPts(t.total_geral_parcial)}</span><span class="pts-sub">rodada ${fmtPts(t.pontos_parcial)}</span></span>
      </li>`;
    }).join("");

    const tituloRodada = parciais.em_andamento
      ? `Pontos da rodada ${esc(parciais.rodada)}`
      : `Pontos da rodada ${esc(parciais.rodada)}`;
    const tituloGeral = parciais.em_andamento ? "Classificação parcial" : "Classificação geral";

    const temEscalacao = (parciais.times || []).some((t) => Array.isArray(t.escalacao) && t.escalacao.length);
    const dica = temEscalacao ? `<p class="dica-escalacao">Toque num time para ver a escalação.</p>` : "";
    dest.innerHTML = `
      <h2>Parciais</h2>
      <div class="nota-parciais">${linhasInfo}</div>
      ${dica}
      <h3>${tituloRodada}</h3>
      <ol class="lista-parciais lista-classif card">${lisRodada}</ol>
      <h3>${tituloGeral}</h3>
      <ol class="lista-parciais lista-geral-parcial lista-classif card">${lisGeral}</ol>
    `;
    ligarEscalacoes(dest, parciais);
  }

  /* Escalação ao tocar num time das parciais */
  const POSICOES = { 1: "GOL", 2: "LAT", 3: "ZAG", 4: "MEI", 5: "ATA", 6: "TEC" };

  function attrsLinhaTime(t, lista) {
    if (!Array.isArray(t.escalacao) || !t.escalacao.length) return "";
    const id = `esc-${lista}-${t.time_id}`;
    return ` data-time="${esc(t.time_id)}" data-painel="${id}" tabindex="0" role="button" aria-expanded="false" aria-controls="${id}" aria-label="${esc(t.nome)}: ver escalação"`;
  }

  function situacaoTexto(a, nomes) {
    const outro = (id) => nomes[id] || "";
    switch (a.situacao) {
      case "jogou": return "";
      case "jogando": return "Em campo";
      case "aguardando": return "Ainda não jogou";
      case "nao_entrou": return "Jogo em andamento, não entrou";
      case "nao_jogou": return "Não entrou em campo";
      case "nao_valido": return "Jogo não válido";
      case "substituido": {
        const quem = a.saiu_para ? `saiu para ${outro(a.saiu_para)}` : "substituído";
        if (a.pts !== null && a.pts !== undefined) return `Pontuou menos, ${quem}`;
        return `${a.jogo_invalido ? "Jogo não válido" : "Não jogou"}, ${quem}`;
      }
      case "entrou":
        return a.tipo_troca === "luxo"
          ? `Reserva de luxo, entrou no lugar de ${outro(a.entrou_no_lugar)}`
          : `Entrou no lugar de ${outro(a.entrou_no_lugar)}`;
      case "banco": {
        const tipo = a.luxo ? "Reserva de luxo" : "Reserva";
        return a.pts !== null && a.pts !== undefined ? `${tipo}, não entrou no time` : tipo;
      }
      default: return "";
    }
  }

  function linhaAtleta(a, clubes, nomes, fator) {
    const conta = a.conta !== null && a.conta !== undefined;
    const temPts = a.pts !== null && a.pts !== undefined;
    let pts;
    if (conta) pts = fmtPts(a.conta);
    else if (temPts) pts = fmtPts(a.pts);
    else pts = "—";
    const capExtra = a.cap && conta && temPts ? a.conta - a.pts : 0;
    const tags = [
      a.cap ? `<span class="tag-cap" title="Capitão (${String(fator).replace(".", ",")}×)" aria-label="capitão">C</span>` : "",
      a.luxo ? `<span class="tag-luxo" title="Reserva de luxo" aria-label="reserva de luxo">L</span>` : "",
    ].join("");
    const clube = clubes[a.clube] || "";
    const sit = situacaoTexto(a, nomes);
    const capTxt = capExtra ? `Capitão: ${fmtPts(a.pts)} + ${fmtPts(capExtra)}` : "";
    const sub = [clube, capTxt, sit].filter(Boolean).map(esc).join(" · ");
    const cls = ["atl", `sit-${a.situacao}`, conta ? "conta" : "nao-conta"].join(" ");
    return `<li class="${cls}">
      <span class="atl-pos">${esc(POSICOES[a.pos] || "")}</span>
      <span class="atl-nome"><span class="atl-apelido">${esc(a.apelido || "")}</span>${tags}<span class="atl-sub">${sub}</span></span>
      <span class="atl-pts">${pts}</span>
    </li>`;
  }

  function painelEscalacao(t, parciais, id) {
    const clubes = parciais.clubes || {};
    const nomes = {};
    t.escalacao.forEach((a) => { nomes[a.id] = a.apelido; });
    const fator = parciais.capitao_fator || 1.5;
    const titulares = t.escalacao.filter((a) => !a.reserva);
    const banco = t.escalacao.filter((a) => a.reserva);
    const linhas = (arr) => arr.map((a) => linhaAtleta(a, clubes, nomes, fator)).join("");
    const rotulo = parciais.em_andamento ? `Parcial da rodada ${esc(parciais.rodada)}` : `Rodada ${esc(parciais.rodada)}`;
    return `<li class="escalacao-li" id="${id}">
      <div class="escalacao">
        <div class="esc-topo">
          <span class="esc-titulo">${esc(t.nome)}<span class="esc-rod">${rotulo}</span></span>
          <button type="button" class="esc-fechar" data-fechar="${id}" aria-label="Fechar escalação">Fechar ✕</button>
        </div>
        <ul class="lista-atl">${linhas(titulares)}</ul>
        ${banco.length ? `<p class="esc-banco">Banco</p><ul class="lista-atl banco">${linhas(banco)}</ul>` : ""}
        <p class="esc-total"><span>Total${parciais.em_andamento ? " parcial" : ""}</span><span class="pts-cell">${fmtPts(t.pontos_parcial)}</span></p>
      </div>
    </li>`;
  }

  function fecharEscalacoes(dest) {
    dest.querySelectorAll(".escalacao-li").forEach((el) => el.remove());
    dest.querySelectorAll("li.tem-escalacao.aberto").forEach((el) => {
      el.classList.remove("aberto");
      el.setAttribute("aria-expanded", "false");
    });
  }

  function alternarEscalacao(dest, li, parciais) {
    const jaAberto = li.classList.contains("aberto");
    fecharEscalacoes(dest);
    if (jaAberto) return;
    const t = (parciais.times || []).find((x) => String(x.time_id) === li.dataset.time);
    if (!t) return;
    li.insertAdjacentHTML("afterend", painelEscalacao(t, parciais, li.dataset.painel));
    li.classList.add("aberto");
    li.setAttribute("aria-expanded", "true");
    const painel = li.nextElementSibling;
    if (painel && painel.scrollIntoView) {
      const r = painel.getBoundingClientRect();
      if (r.bottom > window.innerHeight) painel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function ligarEscalacoes(dest, parciais) {
    dest.onclick = (e) => {
      const fechar = e.target.closest("[data-fechar]");
      if (fechar) {
        const li = dest.querySelector(`li.tem-escalacao[data-painel="${fechar.dataset.fechar}"]`);
        fecharEscalacoes(dest);
        if (li) li.focus({ preventScroll: true });
        return;
      }
      const li = e.target.closest("li.tem-escalacao");
      if (li) alternarEscalacao(dest, li, parciais);
    };
    dest.onkeydown = (e) => {
      if (e.key === "Escape") { fecharEscalacoes(dest); return; }
      const li = e.target.closest && e.target.closest("li.tem-escalacao");
      if (li && e.target === li && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        alternarEscalacao(dest, li, parciais);
      }
    };
  }

  function atualizarMenuCopas(dados) {
    (dados.copas || []).forEach((c) => {
      const a = document.querySelector(`#menu-copas a[data-copa="${c.id}"]`);
      if (!a) return;
      const camp = c.mata_mata && c.mata_mata.campeao;
      const extra = camp ? camp.nome : (c.fase === "nao_iniciada" ? "Não iniciada" : rotuloFase(c));
      a.innerHTML = `${esc(c.nome)}<span class="menu-extra">${esc(extra)}</span>`;
    });
  }

  /* ====== Temporada 2027 (mensagem estática + lista de inscrições devolvidas) ====== */

  /* Lista fixa: times que haviam pago a inscrição de 2027 e tiveram o valor devolvido. */
  const DEVOLVIDOS_2027 = [
    { nome: "MauroGalodoido", dono: "Mauro", escudo: "https://s2-cartola.glbimg.com/ukII-x1blJp0gB8m3yC__-ipqHE=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/f3/19/17/005cf60c98-25bf-4493-b95a-9556b1ecfaf320260116181917" },
    { nome: "Bom Vasco F.C.", dono: "Marcelo B Jagger", escudo: "https://s2-cartola.glbimg.com/yTL1FH77NEaPkupBzP3KfBfA8e8=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/ee/34/51/0026a84bab-6369-44d2-8875-c3798132cfee20260113133451" },
    { nome: "FOX AVENGERS", dono: "Flávio Abreu", escudo: "https://s2-cartola.glbimg.com/-Wj-bLhm62utA4OT1x-VnJYSJHg=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/59/06/28/005d3b3a48-adfa-40f9-99aa-b8b068c94b5920260113200628" },
    { nome: "MarkPlay FC", dono: "Marquinhos", escudo: "https://s2-cartola.glbimg.com/wmOGOb5Q5I7KxE2ZrYkQRX7kwxM=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/54/22/35/009cbf33b8-2b22-4544-9c25-50c73a57345420260122132235" },
    { nome: "Hysterical Dog", dono: "Renato", escudo: "https://s2-cartola.glbimg.com/_ffgFO0zA_iQOMn1pV9l8HsGBgs=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_svg_163/escudo/f9/17/25/005a9b1e7c-b7f1-4ce7-96a9-52d96c3112f920200721191725" },
    { nome: "Rangel Madrid CF", dono: "Fábio Rangel", escudo: "https://s2-cartola.glbimg.com/2HFvF_mZfHE4uQF2dRIRtzdpdtI=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/66/38/10/00154ee3d9-f196-4ab4-9209-8a36d741cb6620260114073810" },
    { nome: "FLASTAR FC", dono: "Amauri", escudo: "https://s2-cartola.glbimg.com/g2MztGrMsh4OyjgDM8eZ85NJ19k=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/de/22/02/00aaf1bb21-6c66-465b-ba30-964f0603e3de20260113172202" },
    { nome: "Big Head Mengão", dono: "Flavio Henrique", escudo: "https://s2-cartola.glbimg.com/3UuqoLB8Pofp-JCFAaDAkB6j3rY=/https://s3.glbimg.com/v1/AUTH_58d78b787ec34892b5aaa0c7a146155f/cartola_assets_2/escudo/c4/28/51/008f0fc10b-24bd-4a11-a022-36a1deda3fc420260113212851" }
  ];

  function render2027() {
    const dest = $("view-2027");
    const itens = DEVOLVIDOS_2027.map((t) => `<li>
      ${escudo(t.escudo, t.nome)}
      <span><span class="time-nome">${esc(t.nome)}</span><span class="time-dono"><br>${esc(t.dono)}</span></span>
    </li>`).join("");
    dest.innerHTML = `
      <section class="card hero-2027">
        <p class="rotulo">Temporada 2027</p>
        <p class="mensagem-2027">Estamos avaliando uma alternativa de disputa para 2027 após o fim do Cartola FC. Por hora, o bolão do Brasileirão via aplicativo Dacopa é a melhor alternativa.</p>
      </section>
      <section class="card">
        <p class="nota-devolucao-2027">Os times abaixo haviam pago a inscrição de 2027 e o valor foi devolvido a todos:</p>
        <ul class="lista-inscritos lista-devolvidos-2027">${itens}</ul>
      </section>
      <p class="voltar-wrap"><a href="#inicio" class="voltar-2026">Voltar para 2026</a></p>`;
  }

  function mostrar(rota) {
    setNav(rota);
    $("view-inicio").hidden = rota.view !== "inicio";
    $("view-medalhas").hidden = rota.view !== "medalhas";
    $("view-copa").hidden = rota.view !== "copa";
    $("view-parciais").hidden = rota.view !== "parciais";
    $("view-2027").hidden = rota.view !== "2027";
    if (rota.view === "2027") {
      $("meta-linha").textContent = "Temporada 2027";
      render2027();
    } else {
      if (ESTADO.dados) renderMeta(ESTADO.dados);
      if (rota.view === "inicio") renderInicio(ESTADO.dados);
      if (rota.view === "medalhas") renderMedalhas(ESTADO.dados);
      if (rota.view === "copa") renderCopa(ESTADO.dados, rota.n);
      if (rota.view === "parciais") renderParciais(ESTADO.dados, ESTADO.parciais);
    }
    fecharMenu();
    window.scrollTo(0, 0);
  }

  function onHash() {
    if (!ESTADO.dados) return;
    const rota = parseHash();
    mostrar(rota);
    registrarPageView(rota);
  }

  function ligarNav() {
    $("btn-copas").addEventListener("click", (e) => {
      e.stopPropagation();
      const aberto = !$("menu-copas").hidden;
      if (aberto) fecharMenu();
      else abrirMenu();
    });
    document.addEventListener("click", (e) => {
      if (!$("menu-copas").hidden && !e.target.closest(".nav-copas")) fecharMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") fecharMenu();
    });
    $("menu-copas").addEventListener("click", (e) => {
      if (e.target.closest("a")) fecharMenu();
    });
    window.addEventListener("hashchange", onHash);
  }

  function falha(msg) {
    const el = $("status-msg");
    el.hidden = false;
    el.classList.add("erro");
    el.textContent = msg;
  }

  async function iniciar() {
    ligarNav();
    try {
      const resp = await fetch("data/site.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      ESTADO.dados = await resp.json();
    } catch (err) {
      falha("Não foi possível carregar os dados da liga.");
      console.error(err);
      return;
    }
    try {
      const respP = await fetch("data/parciais.json", { cache: "no-cache" });
      ESTADO.parciais = respP.ok ? await respP.json() : null;
    } catch (err) {
      ESTADO.parciais = null;
      console.error(err);
    }
    renderMeta(ESTADO.dados);
    atualizarMenuCopas(ESTADO.dados);
    if (!location.hash) location.replace("#inicio");
    else onHash();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
