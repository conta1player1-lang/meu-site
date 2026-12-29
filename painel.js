/* FREQUÊNCIA, Etapa 5: painel do aluno, comparação de turmas e relatórios */
(function () {
    "use strict";
    var P = ["1BIM", "2BIM", "3BIM", "4BIM"], graf = [], vez = 0;
    var MES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function norm(n) { return typeof normalizarAluno === "function" ? normalizarAluno(n) : n; }
    function num(x) { return x.toFixed(1).replace(".", ","); }

    function barras(id, tipo, labels, series, y) {
        return new Chart($(id), { type: tipo, data: { labels: labels, datasets: series }, plugins: typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [],
            options: { responsive: true, maintainAspectRatio: false, animation: { duration: 500 }, layout: { padding: { top: 24 } },
                scales: { x: { offset: true }, y: y },
                plugins: { legend: { display: series.length > 1, position: "bottom" },
                    datalabels: { anchor: "end", align: "top", font: { weight: "bold" }, display: function (c) { return c.datasetIndex === 0; },
                        formatter: function (v) { return v === null ? "" : String(v).replace(".", ",") + (y.max ? "%" : ""); } } } } });
    }

    /* imprime um bloco sozinho na página, com os gráficos virando imagem */
    function imprimir(titulo, html) {
        var area = $("freq-print-area");
        if (area) area.remove();
        area = document.createElement("div"); area.id = "freq-print-area";
        var u = window.freqUltimo;
        area.innerHTML = '<div class="fr-imp"><h2>' + titulo + "</h2><p>" + esc(u.c.turma) + " · " + u.c.periodo.replace("BIM", "º bimestre") + " · " + u.c.ano + "</p>" + html + "</div>";
        document.body.appendChild(area);
        document.body.classList.add("freq-imprimindo");
        window.addEventListener("afterprint", function () { document.body.classList.remove("freq-imprimindo"); area.remove(); }, { once: true });
        setTimeout(function () { window.print(); }, 300);
    }
    function copia(el) {
        var c = el.cloneNode(true), telas = el.querySelectorAll("canvas");
        c.querySelectorAll("canvas").forEach(function (cv, i) { var img = new Image(); img.src = telas[i].toDataURL(); img.style.width = "100%"; cv.replaceWith(img); });
        c.querySelectorAll("button, .fr-olho-col, details").forEach(function (x) { x.remove(); });
        return c.innerHTML;
    }

    function fechar() { var m = $("fr-modal"); if (m) m.remove(); graf.forEach(function (g) { g.destroy(); }); graf = []; }
    function abrirAluno(a) {
        fechar();
        var u = window.freqUltimo, d = new Date(), hoje = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        var minhas = {};
        u.faltas.forEach(function (f) { if (norm(f.matriculas.alunos.nome) === norm(a.n)) minhas[f.data] = f.justificada ? "J" : "F"; });
        var dados = P.map(function (p) {
            var ds = u.dias.filter(function (x) { return x.periodo === p && x.data <= hoje; });
            var f = ds.filter(function (x) { return minhas[x.data]; }).length;
            var tf = u.faltas.filter(function (x) { return x.periodo === p && u.c.alunos.some(function (n) { return norm(n) === norm(x.matriculas.alunos.nome); }); }).length;
            return { d: ds.length, f: f, aluno: ds.length ? +(100 - f / ds.length * 100).toFixed(1) : null, turma: ds.length ? +(100 - tf / ds.length / u.c.alunos.length * 100).toFixed(1) : null };
        });
        var T = 0, F = 0, J = 0, seg = 0, maior = 0, semana = [0, 0, 0, 0, 0], meses = {};
        u.dias.slice().sort(function (x, y) { return x.data < y.data ? -1 : 1; }).forEach(function (x) {
            var v = minhas[x.data], passou = x.data <= hoje, data = new Date(x.data + "T12:00");
            (meses[x.data.slice(0, 7)] = meses[x.data.slice(0, 7)] || []).push('<span class="fr-dia ' + (passou ? v || "P" : "") + '" title="' + (v === "F" ? "Falta" : v === "J" ? "Justificada" : passou ? "Presente" : "Ainda não chegou") + '">' + x.data.slice(8) + "</span>");
            if (!passou) return;
            T++;
            if (v) { F++; if (v === "J") J++; maior = Math.max(maior, ++seg); if (data.getDay() % 6) semana[data.getDay() - 1]++; } else seg = 0;
        });
        function card(t, v, s) { return '<div class="fr-num"><span>' + t + "</span><b>" + v + "</b><small>" + s + "</small></div>"; }
        var sit = a.p > 100 - u.L.presenca_bim ? ["alto", "Acima do limite"] : a.p > 100 - u.L.atencao + 1e-9 ? ["medio", "Atenção"] : ["ok", "Regular"];
        var m = document.createElement("div");
        m.id = "fr-modal";
        m.innerHTML = '<div class="fr-painel"><div class="fr-cab"><div><h3>' + esc(a.n) + '</h3><span class="fr-selo ' + sit[0] + '">' + sit[1] + ' no bimestre</span></div><div><button type="button" class="fq-btn" data-acao="imp">Imprimir</button> <button type="button" class="fq-btn" data-acao="x">Fechar</button></div></div>' +
            '<div id="fr-corpo"><div class="fr-nums">' + card("Presença no ano", T ? num(100 - F / T * 100) + "%" : "—", "em " + T + " dias letivos") + card("Faltas no ano", F, J + " justificadas") +
            card("Neste bimestre", num(100 - a.p) + "%", a.F + " falta(s)") + card("Maior sequência", maior, "faltas seguidas") + "</div>" +
            "<h4>Calendário do ano</h4>" + '<p class="fr-leg"><span class="fr-dia P"></span>Presente <span class="fr-dia F"></span>Falta <span class="fr-dia J"></span>Justificada</p><div class="fr-meses">' +
            Object.keys(meses).map(function (k) { return "<div><b>" + MES[+k.slice(5) - 1] + "</b><div>" + meses[k].join("") + "</div></div>"; }).join("") + "</div>" +
            '<div class="fr-par"><div><h4>Aluno x turma (presença)</h4><div class="fr-tela"><canvas id="fr-a1"></canvas></div></div><div><h4>Dias em que mais falta</h4><div class="fr-tela"><canvas id="fr-a2"></canvas></div></div></div></div></div>';
        document.body.appendChild(m);
        graf = [
            barras("fr-a1", "line", ["1º", "2º", "3º", "4º"], [{ label: "Aluno", data: dados.map(function (x) { return x.aluno; }), borderColor: "#3b82f6", backgroundColor: "#3b82f6", pointRadius: 6, tension: .3 },
                { label: "Média da turma", data: dados.map(function (x) { return x.turma; }), borderColor: "#94a3b8", backgroundColor: "#94a3b8", borderDash: [6, 4], tension: .3 }], { min: 0, max: 100 }),
            barras("fr-a2", "bar", ["Seg", "Ter", "Qua", "Qui", "Sex"], [{ data: semana, backgroundColor: "#f87171", borderRadius: 6 }], { beginAtZero: true, ticks: { precision: 0 } })
        ];
        m.addEventListener("click", function (e) {
            var acao = e.target.getAttribute("data-acao");
            if (e.target === m || acao === "x") fechar();
            if (acao === "imp") imprimir("Frequência de " + esc(a.n), copia($("fr-corpo")));
        });
    }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("fr-modal")) { e.stopPropagation(); fechar(); } }, true);

    async function compararTurmas() {
        var u = window.freqUltimo, minha = ++vez, box = $("fr-turmas");
        var turmas = getTurmasVisiveis().filter(function (t) { return typeof t === "object"; }), ids = turmas.map(function (t) { return t.id; });
        if (turmas.length < 2) { box.remove(); return; }
        try {
            var dias = await freqTodas(function () { return window.sbClient.from("frequencia_dias_letivos").select("turma_id,data").in("turma_id", ids).eq("periodo", u.c.periodo).order("id"); });
            var faltas = await freqTodas(function () { return window.sbClient.from("frequencia_faltas").select("data,matriculas!inner(turma_id,alunos(nome))").in("matriculas.turma_id", ids).eq("periodo", u.c.periodo).order("id"); });
        } catch (e) { return; }
        if (minha !== vez || !box.isConnected) return;
        var d = new Date(), hoje = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10), ok = [], sem = [];
        turmas.forEach(function (t) {
            var n = dias.filter(function (x) { return x.turma_id === t.id && x.data <= hoje; }).length;
            var al = (getAlunos(u.c.periodo, t.nome) || []).map(norm);
            if (!n || !al.length) return sem.push(t.nome);
            var f = faltas.filter(function (x) { return x.matriculas.turma_id === t.id && al.indexOf(norm(x.matriculas.alunos.nome)) >= 0; }).length;
            ok.push({ n: t.nome, p: +(100 - f / n / al.length * 100).toFixed(1) });
        });
        ok.sort(function (a, b) { return b.p - a.p; });
        box.innerHTML = "<h4>Comparar turmas: presença média (" + ok.length + " de " + turmas.length + ' com dados)</h4><div class="fr-tela"><canvas id="fr-g5"></canvas></div>' +
            (sem.length ? '<p class="fq-nota">Sem dias letivos ou alunos: ' + esc(sem.join(", ")) + "</p>" : "");
        barras("fr-g5", "bar", ok.map(function (x) { return x.n; }), [{ data: ok.map(function (x) { return x.p; }), borderRadius: 6,
            backgroundColor: ok.map(function (x) { return x.n === u.c.turma ? "#1e40af" : "#93c5fd"; }) }], { min: 0, max: 100 });
    }

    /* chamada pela aba Resultados depois de desenhar */
    window.freqExtras = function () {
        var box = $("fr-box"), u = window.freqUltimo;
        var topo = document.createElement("div");
        topo.className = "fr-acoes";
        topo.innerHTML = '<button type="button" class="fq-btn pri" data-rel="turma"><i class="fas fa-print"></i> Imprimir resultados</button> <button type="button" class="fq-btn" data-rel="atencao">Imprimir alunos em atenção</button>';
        box.prepend(topo);
        var comp = document.createElement("div");
        comp.id = "fr-turmas"; comp.className = "report-chart-card";
        box.querySelector(".table-container").before(comp);
        compararTurmas();
        box.onclick = function (e) {
            var olho = e.target.closest("[data-olho]"), rel = (e.target.closest("[data-rel]") || e.target).getAttribute("data-rel");
            if (olho) abrirAluno(u.ordem[+olho.getAttribute("data-olho")]);
            if (rel === "turma") {
                var bloco = function (sel) { return copia(box.querySelector(sel)); };
                var graf2 = function (id) { return '<div class="report-chart-card">' + copia($(id).closest(".report-chart-card")) + "</div>"; };
                var escola = "";
                try { escola = sysGetConfig().escola || ""; } catch (err) {}
                imprimir("Resultados de frequência", (escola ? "<p><b>" + esc(escola) + "</b></p>" : "") + '<div class="report-grid-new">' + bloco(".report-grid-new") + "</div>" +
                    bloco(".table-container") + '<div class="fr-dois">' + graf2("fr-g2") + graf2("fr-g3") + "</div>");
            }
            if (rel === "atencao") {
                var tab = box.querySelector(".table-container").cloneNode(true);
                tab.querySelectorAll("tbody tr").forEach(function (tr) { if (!tr.querySelector(".fr-selo.alto, .fr-selo.medio")) tr.remove(); });
                imprimir("Alunos em atenção", tab.querySelector("tbody tr") ? copia(tab) : "<p>Nenhum aluno em atenção neste período.</p>");
            }
        };
    };
})();
