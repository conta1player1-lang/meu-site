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
    function imprimir(titulo, html, escola) {
        var area = $("freq-print-area");
        if (area) area.remove();
        area = document.createElement("div"); area.id = "freq-print-area";
        var u = window.freqUltimo;
        area.innerHTML = '<div class="fr-imp' + (escola !== undefined ? " fr-res" : "") + '">' + (escola ? '<p class="fr-escola">' + esc(escola) + "</p>" : "") + "<h2>" + titulo + "</h2><p>" + esc(u.c.turma) + " · " + u.c.periodo.replace("BIM", "º bimestre") + " · " + u.c.ano + "</p>" + html + "</div>";
        document.body.appendChild(area);
        document.body.classList.add("freq-imprimindo");
        var tema = document.documentElement.getAttribute("data-theme");
        document.documentElement.removeAttribute("data-theme");
        window.addEventListener("afterprint", function () { document.body.classList.remove("freq-imprimindo"); area.remove(); if (tema) document.documentElement.setAttribute("data-theme", tema); }, { once: true });
        setTimeout(function () { window.print(); }, 300);
    }
    function copia(el) {
        var c = el.cloneNode(true), telas = el.querySelectorAll("canvas");
        var raiz = document.documentElement, tema = raiz.getAttribute("data-theme");
        var pintar = function () { telas.forEach(function (t) { var g = Chart.getChart(t); if (g) g.update("none"); }); };
        if (tema) { raiz.removeAttribute("data-theme"); pintar(); }
        c.querySelectorAll("canvas").forEach(function (cv, i) { var img = new Image(); img.src = telas[i].toDataURL(); img.style.width = "100%"; cv.replaceWith(img); });
        if (tema) { raiz.setAttribute("data-theme", tema); pintar(); }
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
        var T = 0, F = 0, J = 0, seg = 0, maior = 0, semana = [0, 0, 0, 0, 0], teve = [0, 0, 0, 0, 0], meses = {};
        u.dias.slice().sort(function (x, y) { return x.data < y.data ? -1 : 1; }).forEach(function (x) {
            var v = minhas[x.data], passou = x.data <= hoje, data = new Date(x.data + "T12:00");
            (meses[x.data.slice(0, 7)] = meses[x.data.slice(0, 7)] || []).push('<span class="fr-dia ' + (passou ? v || "P" : "") + '" title="' + (v === "F" ? "Falta" : v === "J" ? "Justificada" : passou ? "Presente" : "Ainda não chegou") + '">' + x.data.slice(8) + "</span>");
            if (!passou) return;
            if (x.periodo && data.getDay() % 6) teve[data.getDay() - 1]++;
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
            barras("fr-a2", "bar", ["Seg", "Ter", "Qua", "Qui", "Sex"].map(function (n, i) { return teve[i] ? n : [n, "sem aula"]; }), [{ data: semana.map(function (v, i) { return teve[i] ? v : null; }), backgroundColor: "#f87171", borderRadius: 6 }], { beginAtZero: true, ticks: { precision: 0 } })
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
        barras("fr-g5", "bar", ok.map(function (x) { return x.n; }), [{ data: ok.map(function (x) { return x.p; }), borderRadius: 6, maxBarThickness: ok.length === 1 ? 90 : undefined,
            backgroundColor: ok.map(function (x) { return x.n === u.c.turma ? "#1e40af" : "#93c5fd"; }) }], { min: 0, max: 100 });
    }

    /* chamada pela aba Resultados depois de desenhar */
    window.freqExtras = function () {
        var box = $("fr-box"), u = window.freqUltimo;
        var topo = document.createElement("div");
        topo.className = "fr-acoes";
        topo.innerHTML = '<button type="button" class="fq-btn pri" data-rel="turma"><i class="fas fa-print"></i> Imprimir resumo</button> <button type="button" class="fq-btn" data-rel="atencao">Imprimir alunos em atenção</button>';
        box.prepend(topo);
        var comp = document.createElement("div");
        comp.id = "fr-turmas"; comp.className = "report-chart-card";
        /* lista primeiro, gráficos depois */
        box.querySelector(".report-grid-new").after(box.querySelector(".table-container"));
        var grades = box.querySelectorAll(".report-bottom-grid");
        grades[grades.length - 1].after(comp);
        compararTurmas();
        box.onclick = function (e) {
            var olho = e.target.closest("[data-olho]"), rel = (e.target.closest("[data-rel]") || e.target).getAttribute("data-rel");
            if (olho) abrirAluno(u.ordem[+olho.getAttribute("data-olho")]);
            if (rel === "turma") {
                var bloco = function (sel) { return copia(box.querySelector(sel)); };
                var graf2 = function (id) { return '<div class="report-chart-card">' + copia($(id).closest(".report-chart-card")) + "</div>"; };
                var escola = "";
                try { escola = sysGetConfig().escola || ""; } catch (err) {}
                var linha = Array.prototype.map.call(box.querySelectorAll(".card-info-new"), function (k, n) {
                    var t = function (q) { return esc(k.querySelector(q).textContent); };
                    return "<div><span>" + t(".label-top") + "</span><b>" + t(".main-val") + "</b>" + (n === 1 ? "<small>" + t(".sub-val").split(" · ")[0] + "</small>" : "") + "</div>";
                }).join("");
                imprimir("Resumo de frequência", '<div class="fr-linha">' + linha + "</div>" + bloco(".table-container") +
                    '<div class="fr-dois">' + graf2("fr-g2") + graf2("fr-g3") + "</div>" +
                    "<style>@page{size:A4 portrait;margin:10mm}</style>", escola);
            }
            if (rel === "atencao") {
                var tab = box.querySelector(".table-container").cloneNode(true);
                tab.querySelectorAll("tbody tr").forEach(function (tr) { if (!tr.querySelector(".fr-selo.alto, .fr-selo.medio")) tr.remove(); });
                imprimir("Alunos em atenção", tab.querySelector("tbody tr") ? copia(tab) : "<p>Nenhum aluno em atenção neste período.</p>");
            }
        };
    };
})();

/* cores dos gráficos da Frequência conforme o tema */
(function () {
    if (typeof Chart === "undefined") return;
    var raiz = document.documentElement;
    Chart.register({ id: "freqTema", afterDraw: function (g) {
        if (!g.data.chamadas) return;
        var x = g.scales.x, cx = g.ctx;
        cx.save(); cx.font = "10px sans-serif"; cx.fillStyle = "#94a3b8"; cx.textAlign = "center";
        g.data.chamadas.forEach(function (n, i) { if (n) cx.fillText(n + (n === 1 ? " chamada" : " chamadas"), x.getPixelForValue(i), x.bottom + 12); });
        cx.restore();
    }, beforeDatasetsDraw: function (g) {
        if (!/^fr-/.test(g.canvas.id)) return;
        var x = g.scales.x, a = g.chartArea, cx = g.ctx;
        (g.data.labels || []).forEach(function (rotulo, i) {
            if (!Array.isArray(rotulo) || rotulo[1] !== "sem aula") return;
            var l = x.width / g.data.labels.length * 0.8, m = x.getPixelForValue(i) - l / 2, h = a.bottom - a.top;
            cx.save(); cx.beginPath(); cx.rect(m, a.top, l, h); cx.fillStyle = "rgba(148,163,184,.15)"; cx.fill(); cx.clip();
            cx.strokeStyle = "rgba(148,163,184,.55)"; cx.beginPath();
            for (var k = -h; k < l; k += 10) { cx.moveTo(m + k, a.bottom); cx.lineTo(m + k + h, a.top); }
            cx.stroke(); cx.restore();
        });
    }, beforeUpdate: function (g) {
        if (!/^fr-/.test(g.canvas.id)) return;
        var escuro = raiz.getAttribute("data-theme") === "dark", texto = escuro ? "#e2e8f0" : "#475569";
        var o = g.options, pilha = g.config.options.scales.x.stacked;
        ["x", "y"].forEach(function (e) { o.scales[e].ticks.color = texto; o.scales[e].grid.color = escuro ? "rgba(255,255,255,.08)" : "#f1f5f9"; });
        o.plugins.legend.labels.color = texto;
        if (o.plugins.datalabels && !pilha) o.plugins.datalabels.color = escuro ? "#f1f5f9" : "#1e293b";
    } });
    new MutationObserver(function () {
        Object.keys(Chart.instances).forEach(function (k) { var g = Chart.instances[k]; if (/^fr-/.test(g.canvas.id)) g.update("none"); });
    }).observe(raiz, { attributes: true, attributeFilter: ["data-theme"] });
})();

/* barras crescem uma depois da outra, quando o gráfico aparece na tela */
(function () {
    if (typeof Chart === "undefined" || !window.IntersectionObserver) return;
    var parado = window.matchMedia("(prefers-reduced-motion: reduce)");
    Chart.register({ id: "freqAnima", beforeInit: function (g) {
        if (!/^fr-/.test(g.canvas.id)) return;
        g.config.options.animation = parado.matches ? false : { duration: 1400, easing: "easeOutQuart",
            delay: function (c) { return c.type === "data" && c.mode === "default" ? c.dataIndex * 180 : 0; } };
    }, afterInit: function (g) {
        if (!/^fr-/.test(g.canvas.id) || parado.matches) return;
        var olho = new IntersectionObserver(function (v) {
            if (!v[0].isIntersecting) return;
            olho.disconnect();
            if (g.ctx) { g.reset(); g.update(); }
        }, { threshold: 0.35 });
        olho.observe(g.canvas);
    } });
})();
