/* FREQUÊNCIA, Etapa 4: média, ranking, alertas e limites */
(function () {
    "use strict";
    var C = null, vez = 0;
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function norm(n) { return typeof normalizarAluno === "function" ? normalizarAluno(n) : n; }
    function num(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(".", ","); }
    window.freqLimites = function () {
        var c = {};
        try { c = sysGetConfig().frequencia || {}; } catch (e) {}
        return { atencao: +c.presenca_min_atencao_pct || 90, conselho_pct: +c.limite_conselho_pct || 7.5, presenca_ano: +c.presenca_min_ano_pct || 75,
                 presenca_bim: +c.presenca_min_bimestre_pct || 75, dias_ano: +c.dias_letivos_ano_ref || 200 };
    };

    async function todas(montar) {
        var out = [];
        for (var i = 0; ; i += 1000) {
            var r = await montar().range(i, i + 999);
            if (r.error) throw r.error;
            out = out.concat(r.data);
            if (r.data.length < 1000) return out;
        }
    }
    window.freqTodas = todas;
    async function mostrar() {
        var box = $("fr-box"), c = C, minha = ++vez;
        if (!c || !$("fq-sec-resultados").classList.contains("on")) return;
        if (!window.sbOnline) { box.innerHTML = '<p class="fq-nota">O resumo precisa de internet.</p>'; return; }
        try {
            var dias = await todas(function () { return window.sbClient.from("frequencia_dias_letivos").select("periodo,data").eq("turma_id", c.id).order("data"); });
            var faltas = await todas(function () { return window.sbClient.from("frequencia_faltas").select("periodo,data,justificada,matriculas!inner(turma_id,alunos(nome))").eq("matriculas.turma_id", c.id).order("id"); });
            if (minha === vez) desenhar(c, dias, faltas);
        } catch (e) { if (minha === vez) box.innerHTML = '<p class="fq-nota">Não foi possível buscar os resultados.</p>'; }
    }

    function desenhar(c, dias, faltas) {
        var L = freqLimites(), d = new Date(), hoje = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        var datas = dias.filter(function (x) { return x.periodo === c.periodo && x.data <= hoje; }).map(function (x) { return x.data; });
        var T = datas.length, anoD = Math.max(dias.length, L.dias_ano);
        if (!T || !c.alunos.length) { $("fr-box").innerHTML = '<p class="fq-nota">Ainda não há dias letivos ou alunos para calcular neste período.</p>' + (T ? "" : '<button type="button" class="fq-btn pri" data-ir="dias">Salvar dias letivos</button>'); return; }
        /* dias de aula da semana: os que têm ao menos 1/4 das aulas do dia mais frequente */
        var aulas = [0, 0, 0, 0, 0, 0, 0];
        datas.forEach(function (k) { aulas[new Date(k + "T12:00").getDay()]++; });
        var maisAulas = Math.max.apply(null, aulas);
        var fixosSemana = [0, 1, 2, 3, 4, 5, 6].filter(function (w) { return aulas[w] && aulas[w] >= maisAulas / 4; });
        /* destaca o dia com 1,5 vez a divisão igual, 3 faltas e 2 a mais que os não destacados */
        function diasRepetidos(f) {
            var n = fixosSemana.length;
            if (n < 2) return [];
            var taxa = function (w) { return (f[w] || 0) / aulas[w]; };
            var total = fixosSemana.reduce(function (s, w) { return s + taxa(w); }, 0);
            var altos = fixosSemana.filter(function (w) { return f[w] >= 3 && taxa(w) / total >= 1.5 / n - 1e-9; });
            var resto = Math.max.apply(null, [0].concat(fixosSemana.filter(function (w) { return altos.indexOf(w) < 0; }).map(function (w) { return f[w] || 0; })));
            return altos.filter(function (w) { return f[w] - resto >= 2; });
        }
        var al = c.alunos.map(function (nome) {
            var semanaAl = {}, minhas = faltas.filter(function (f) { return norm(f.matriculas.alunos.nome) === norm(nome); });
            var mapa = {}, seg = 0, max = 0;
            minhas.forEach(function (f) { if (f.periodo === c.periodo) mapa[f.data] = f.justificada ? "J" : "F"; });
            var F = 0, J = 0;
            datas.forEach(function (k) { if (mapa[k]) { var w = new Date(k + "T12:00").getDay(); semanaAl[w] = (semanaAl[w] || 0) + 1; F++; if (mapa[k] === "J") J++; max = Math.max(max, ++seg); } else seg = 0; });
            var fixos = diasRepetidos(semanaAl).map(function (w) { return ["nos domingos", "nas segundas", "nas terças", "nas quartas", "nas quintas", "nas sextas", "nos sábados"][w]; });
            return { fixos: fixos.join(" e "), n: nome, F: F, J: J, max: max, p: F / T * 100, ano: minhas.length, anoP: minhas.length / anoD * 100 };
        });
        var soma = function (k) { return al.reduce(function (s, a) { return s + a[k]; }, 0); };
        var lim = 100 - L.presenca_bim, acima = al.filter(function (a) { return a.p > lim; });
        var atencao = al.filter(function (a) { return a.p > 100 - L.atencao + 1e-9 && a.p <= lim; });
        var F = soma("F"), J = soma("J");
        var media = al.reduce(function (s, a) { return s + 100 - a.p; }, 0) / al.length;
        var P = ["1BIM", "2BIM", "3BIM", "4BIM"], per = P.map(function (p) {
            var ds = dias.filter(function (x) { return x.periodo === p && x.data <= hoje; }).length, f = 0, j = 0;
            faltas.forEach(function (x) { if (x.periodo === p && c.alunos.some(function (n) { return norm(n) === norm(x.matriculas.alunos.nome); })) { f++; if (x.justificada) j++; } });
            return { ds: ds, f: f, j: j, pres: ds ? +(100 - f / ds / c.alunos.length * 100).toFixed(1) : null };
        });
        var ant = per[P.indexOf(c.periodo) - 1], dif = ant && ant.ds ? media - ant.pres : null;
        var colunas = [1, 2, 3, 4, 5].concat([6, 0].filter(function (w) { return fixosSemana.indexOf(w) >= 0; }));
        var semana = colunas.map(function (w) {
            return !aulas[w] ? null : faltas.filter(function (x) { return x.periodo === c.periodo && new Date(x.data + "T12:00").getDay() === w; }).length;
        });
        function card(icone, fundo, cor, titulo, valor, sub) {
            return '<div class="card-info-new"><div class="icon-bg" style="background:' + fundo + ";color:" + cor + ';"><i class="fas ' + icone + '"></i></div><div class="content-text">' +
                '<span class="label-top" style="color:' + cor + ';">' + titulo + '</span><span class="main-val">' + valor + '</span><span class="sub-val">' + sub + "</span></div></div>";
        }
        function grafico(titulo, id) { return '<div class="report-chart-card"><h4>' + titulo + '</h4><div class="fr-tela"><canvas id="' + id + '"></canvas></div></div>'; }
        function th(t, esq) { return '<th style="color:#fff;font-size:10px;padding:8px 10px;text-align:' + (esq ? "left" : "center") + ';">' + t + "</th>"; }
        function td(t, esq) { return '<td style="text-align:' + (esq ? "left" : "center") + ';">' + t + "</td>"; }
        var ordem = al.slice().sort(function (a, b) { return b.F - a.F || a.n.localeCompare(b.n, "pt-BR"); });
        var h = '<div class="report-grid-new">' +
            card("fa-user-check", "#eff6ff", "#3b82f6", "PRESENÇA MÉDIA", num(media) + "%", dif === null ? "Neste período" : (dif >= 0 ? "▲ " : "▼ ") + num(Math.abs(dif)) + " ponto(s) vs. bimestre anterior") +
            card("fa-calendar-times", "#f5f3ff", "#8b5cf6", "FALTAS", F, J + " justificadas · " + (F - J) + " sem justificativa") +
            card("fa-exclamation-circle", "#fef9c3", "#ca8a04", "EM ATENÇÃO", atencao.length, "de " + al.length + " alunos") +
            card("fa-exclamation-triangle", "#fef2f2", "#dc2626", "ACIMA DO LIMITE", acima.length, "de " + al.length + " alunos") + "</div>" +
            '<div class="report-bottom-grid">' + grafico("Evolução da presença por bimestre (%)", "fr-g1") + grafico("Situação da turma (%)", "fr-g2") + "</div>" +
            '<div class="report-bottom-grid">' + grafico("Faltas por bimestre", "fr-g3") + grafico("Faltas por dia da semana no período", "fr-g4") + "</div>" +
            '<div class="table-container" style="margin-top:12px;"><table style="width:100%;"><thead><tr style="background:var(--primary);">' +
            th("Aluno", 1) + th("Total de faltas") + th("Justificadas (já no total)") + th("Presença") + th("Situação") + th("Observação", 1) + '<th class="fr-olho-col" style="color:#fff;font-size:10px;">Ver</th></tr></thead><tbody>' +
            ordem.map(function (a, i) {
                var obs = [];
                if (a.fixos && a.p > 100 - L.atencao + 1e-9) obs.push("Faltas frequentes " + a.fixos + ".");
                if (a.max >= 3) obs.push(a.max + " faltas seguidas.");
                if (a.anoP > 100 - L.presenca_ano) obs.push("Acima do limite no ano.");
                else if (a.anoP >= L.conselho_pct) obs.push("Atenção: atingiu " + num(a.anoP) + "% de faltas no ano. Sugestão: confirmar com a escola/Conselho Tutelar.");
                var sit = a.p > lim ? ["alto", "Acima do limite"] : a.p > 100 - L.atencao + 1e-9 ? ["medio", "Atenção"] : ["ok", "Regular"];
                return "<tr>" + td("<b>" + esc(a.n) + "</b>", 1) + td(a.F) + td(a.J) + td("<b>" + num(100 - a.p) + "%</b>") +
                    td('<span class="fr-selo ' + sit[0] + '">' + sit[1] + "</span>") + td(obs.join(" "), 1) + '<td class="fr-olho-col" style="text-align:center;"><button type="button" class="fr-olho" title="Ver painel do aluno" data-olho="' + i + '"><i class="fas fa-eye"></i> Ver</button></td></tr>';
            }).join("") + "</tbody></table></div>";
        var n = al.length, pct = function (q) { return Math.round(q / n * 100); };
        var dados = { per: per, semana: semana, colunas: colunas, aulas: colunas.map(function (w) { return aulas[w]; }), sit: [pct(n - atencao.length - acima.length), pct(atencao.length), pct(acima.length)] };
        if (localStorage.getItem("av_freq_pend_v1") && localStorage.getItem("av_freq_pend_v1") !== "{}")
            h = '<p class="fr-aviso">Há faltas ainda não enviadas. Elas não entram nesta conta.</p>' + h;
        if (typeof isAdmin === "function" && isAdmin()) {
            h += '<details class="fr-cfg"><summary>Limites (só administrador, valem para a escola toda)</summary>' +
                [["presenca_min_atencao_pct", "Atenção: presença no período abaixo de (%)", L.atencao], ["limite_conselho_pct", "Alerta do ano a partir de (% de faltas)", L.conselho_pct], ["presenca_min_bimestre_pct", "Presença mínima no bimestre (%)", L.presenca_bim],
                 ["presenca_min_ano_pct", "Presença mínima no ano (%)", L.presenca_ano], ["dias_letivos_ano_ref", "Dias letivos no ano", L.dias_ano]].map(function (x) {
                    return '<label>' + x[1] + ' <input class="fq-dt" type="number" step="0.5" min="1" max="' + (x[0].indexOf("dias") === 0 ? 366 : 100) + '" name="' + x[0] + '" value="' + x[2] + '"></label>';
                }).join("") + '<button type="button" class="fq-btn pri" id="fr-salvar">Salvar limites</button></details>';
        }
        $("fr-box").innerHTML = h;
        graficos(dados);
        window.freqUltimo = { c: c, L: L, ordem: ordem, dias: dias, faltas: faltas };
        if (window.freqExtras) freqExtras();
    }

    var feitos = [];
    function graficos(d) {
        feitos.forEach(function (g) { g.destroy(); });
        var bim = ["1º", "2º", "3º", "4º"];
        function criar(id, tipo, labels, series, y, pilha, sufixo) {
            return new Chart($(id), { type: tipo, data: { labels: labels, datasets: series },
                plugins: typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [],
                options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 26, right: 14 } },
                    scales: { x: { stacked: pilha, offset: true, grid: { color: "#f1f5f9" } }, y: Object.assign({ stacked: pilha, grid: { color: "#f1f5f9" } }, y) },
                    plugins: { legend: { display: series.length > 1, position: "bottom" },
                        datalabels: { color: tipo === "line" ? "#1e293b" : "#111827", anchor: tipo === "line" || !pilha ? "end" : "center", align: tipo === "line" || !pilha ? "top" : "center",
                            font: { weight: "bold", size: 12 }, formatter: function (v) { return v === null || (pilha && !v) ? "" : String(v).replace(".", ",") + sufixo; } } } } });
        }
        var inteiro = { beginAtZero: true, grace: "15%", ticks: { precision: 0 } };
        feitos = [
            criar("fr-g1", "line", bim, [{ data: d.per.map(function (p) { return p.pres; }), borderColor: "#3b82f6", backgroundColor: "rgba(59,130,246,.08)", fill: true, tension: .35, pointRadius: 7, pointBackgroundColor: "#3b82f6" }], { min: 0, max: 100 }, false, "%"),
            criar("fr-g2", "bar", ["Regular", "Atenção", "Acima do limite"], [{ data: d.sit, backgroundColor: ["#16a34a", "#facc15", "#dc2626"], borderRadius: 6 }], { min: 0, max: 100 }, false, "%"),
            criar("fr-g3", "bar", bim, [{ label: "Sem justificativa", data: d.per.map(function (p) { return p.f - p.j; }), backgroundColor: "#f87171" },
                { label: "Justificadas", data: d.per.map(function (p) { return p.j; }), backgroundColor: "#facc15" }], inteiro, true, ""),
            criar("fr-g4", "bar", d.colunas.map(function (w, i) { var n = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][w]; return d.semana[i] === null ? [n, "sem aula"] : n; }), [{ data: d.semana, backgroundColor: "#3b82f6", borderRadius: 6 }], inteiro, false, "")
        ];
        var g4 = feitos[3];
        g4.data.chamadas = d.aulas; g4.options.layout.padding.bottom = 18; g4.update();
    }
    var abriu = window.freqAbaAbriu;
    window.freqAbaAbriu = function () { abriu(); setTimeout(mostrar, 0); };

    async function salvarLimites() {
        if (!isAdmin() || !window.sbOnline) return;
        var novo = {}, ruim = false;
        Array.prototype.forEach.call(document.querySelectorAll(".fr-cfg input"), function (i) { novo[i.name] = +i.value; if (!i.value || !i.checkValidity()) ruim = true; });
        if (ruim) return mostrarModalAviso("Valor inválido", "Confira os números dos limites.");
        /* lê o que está no banco e junta, para não apagar outras configurações */
        var remoto = await sbCarregarSysConfig();
        var cfg = Object.assign({}, sysGetConfig(), remoto || {});
        cfg.frequencia = Object.assign({}, cfg.frequencia, novo);
        localStorage.setItem(SYS_KEY, JSON.stringify(cfg));
        await sbSalvarSysConfig(cfg);
        mostrarModalAviso("Salvo!", "Limites atualizados.");
        mostrar();
    }

    var sec = document.createElement("section");
    sec.className = "fq-sec"; sec.id = "fq-sec-resultados";
    sec.innerHTML = '<div id="fr-box"></div>';
    $("fq-sec-imprimir").before(sec);
    var tab = document.createElement("button");
    tab.type = "button"; tab.className = "fq-tab"; tab.setAttribute("data-sub", "resultados");
    tab.innerHTML = '<i class="fas fa-chart-bar"></i> Resultados';
    document.querySelector('#fq-tabs [data-sub="imprimir"]').before(tab);
    $("fq-tabs").addEventListener("click", function (e) { if (e.target.closest('[data-sub="resultados"]')) setTimeout(mostrar, 0); });
    sec.addEventListener("click", function (e) { if (e.target.id === "fr-salvar") salvarLimites(); if (e.target.getAttribute("data-ir")) document.querySelector('#fq-tabs [data-sub="dias"]').click(); });
    var original = window.freqFaltas;
    window.freqFaltas = function (c) {
        original.apply(null, arguments);
        var mudou = !C || C.id !== c.id || C.periodo !== c.periodo;
        C = c;
        if (mudou) { $("fr-box").innerHTML = '<p class="fq-nota">Calculando…</p>'; setTimeout(mostrar, 0); }
    };
})();
