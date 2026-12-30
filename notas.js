/* FREQUÊNCIA: ordem das opções e anotações do professor no Resumo */
(function () {
    "use strict";
    var PEND = "av_freq_obs_pend", ED = false;
    function ler() { try { return JSON.parse(localStorage.getItem(PEND) || "{}"); } catch (e) { return {}; } }
    function gravar(v) { try { localStorage.setItem(PEND, JSON.stringify(v)); } catch (e) {} }
    function norm(n) { return typeof normalizarAluno === "function" ? normalizarAluno(n) : n; }

    /* Resumo, Lançar faltas, Dias letivos (a folha abre por "Ver folha de chamada") */
    var tabs = document.getElementById("fq-tabs");
    var imp = tabs.querySelector('[data-sub="imprimir"]');
    if (imp) imp.remove();
    ["resultados", "faltas", "dias"].forEach(function (s) { tabs.appendChild(tabs.querySelector('[data-sub="' + s + '"]')); });
    tabs.querySelector('[data-sub="resultados"]').innerHTML = '<i class="fas fa-chart-bar"></i> Resumo';

    async function enviar(chave) {
        var p = ler()[chave];
        if (!p || !window.sbOnline) return false;
        var t = window.sbClient.from("frequencia_observacoes"), r;
        try {
            r = p.t ? await t.upsert({ matricula_id: p.m, periodo: p.p, texto: p.t }, { onConflict: "matricula_id,periodo" })
                    : await t.delete().eq("matricula_id", p.m).eq("periodo", p.p);
        } catch (e) { return false; }
        if (r.error) return false;
        var fila = ler();
        if (fila[chave] && fila[chave].t === p.t) { delete fila[chave]; gravar(fila); }
        return true;
    }

    async function montar() {
        var u = window.freqUltimo, per = u.c.periodo;
        var linhas = document.querySelectorAll("#fr-box .table-container tbody tr");
        var alunos = await sbBuscarAlunos(u.c.turma);
        if (!alunos) return;
        var mat = {};
        alunos.forEach(function (a) { mat[norm(a.nome)] = a.matricula_id; });
        var textos = {};
        try {
            var r = await window.sbClient.from("frequencia_observacoes").select("matricula_id,texto")
                .eq("periodo", per).in("matricula_id", alunos.map(function (a) { return a.matricula_id; }).filter(Boolean));
            if (!r.error) r.data.forEach(function (x) { textos[x.matricula_id] = x.texto; });
        } catch (e) {}
        u.ordem.forEach(function (a, i) {
            var tr = linhas[i], m = mat[norm(a.n)];
            if (!tr || !tr.isConnected || !m) return;
            var chave = m + "|" + per, pend = ler()[chave];
            var nota = document.createElement("div"), aviso = document.createElement("small");
            nota.className = "fr-nota"; aviso.className = "fr-nota-aviso";
            nota.textContent = pend ? pend.t : textos[m] || "";
            var marcar = function (ok) { aviso.textContent = ok ? "" : "Salva só neste aparelho"; };
            if (ED) {
                nota.contentEditable = "true";
                nota.setAttribute("data-ph", "Escrever anotação…");
                nota.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); nota.blur(); } };
                var antes = nota.textContent;
                nota.onblur = async function () {
                    var t = nota.textContent.trim().slice(0, 300);
                    nota.textContent = t;
                    if (t === antes) return;
                    antes = t;
                    var fila = ler(); fila[chave] = { m: m, p: per, t: t }; gravar(fila);
                    marcar(await enviar(chave));
                };
            }
            tr.cells[5].append(nota, aviso);
            if (pend) enviar(chave).then(marcar);
        });
    }

    var faltas = window.freqFaltas, extras = window.freqExtras;
    window.freqFaltas = function (c, ed) { ED = ed; faltas.apply(null, arguments); };
    window.freqExtras = function () { extras(); montar(); };
})();
