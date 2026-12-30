/* ══════════════════════════════════════════════════════════════════
   FREQUÊNCIA — aba do sistema (antes era um módulo isolado em modal)
   Etapa 1: gerador de dias letivos + folha de chamada para imprimir.

   • Os dias continuam guardados neste aparelho, na MESMA chave de antes
     (freq_datas_v1_<turma>_<periodo>) — nada do que já existe se perde.
     Como o gerador novo guarda mais um detalhe (início, fim, dias da
     semana e dias soltos), isso fica em freq_gen_v1_<turma>_<periodo>.
   • Diagnóstico conta como 1º bimestre.
   • Quem pode editar: admin; professor TITULAR nas suas turmas, no ano
     ativo. Os demais só leem. ATENÇÃO: isso vale só no JavaScript.
   • Atalhos: Ctrl+Shift+F (vai/volta), ESC (volta) e toque longo de 5 s
     no botão "Novo aluno".
   • Impressão: copia a folha para #freq-print-area (filho do <body>) e
     imprime só ela; o visual da folha é o mesmo de sempre.
══════════════════════════════════════════════════════════════════ */
(function () {
    "use strict";

    var LS_DATAS = "freq_datas_v1";   /* chave antiga, mantida */
    var LS_GEN   = "freq_gen_v1";     /* configuração do gerador (nova) */

    var MESES   = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
    var MES_ABR = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
    var MES_CLS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
    var DIA_ABR = ["dom","seg","ter","qua","qui","sex","sáb"];
    var DIA_NOM = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
    var DIA_LET = ["D","S","T","Q","Q","S","S"];

    var F = { sub: "resultados", anteriorBtn: null, G: { ini: "", fim: "", wd: [1,2,3,4,5], man: {} }, extras: 0, ligado: false };

    /* ── utilidades ─────────────────────────────────────────────── */
    function $(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function pad(n) { return String(n).padStart(2, "0"); }
    function key(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
    function dt(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
    function br(k) { return k.slice(8) + "/" + k.slice(5, 7); }
    function dataValida(k) { return typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k); }
    function abaAtiva() { var a = $("aba-frequencia"); return !!(a && a.classList.contains("active")); }

    /* ── contexto: turma, período, ano, alunos (dados reais do sistema) ── */
    function ctx() {
        var u = null, cfg = {}, turma = "", sel = "", alunos = [], ano = null, lab = "";
        try { u = getUsuarioLogado(); } catch (e) {}
        try { cfg = sysGetConfig() || {}; } catch (e) {}
        try { turma = getTurmaAtual() || ""; } catch (e) {}
        try { sel = getPeriodo() || ""; } catch (e) {}
        var per = (sel === "DIAG") ? "1BIM" : sel;   /* diagnóstico = 1º bimestre */
        try {
            var po = (typeof periodosArr !== "undefined" ? periodosArr : []).filter(function (p) { return p.v === per; })[0];
            lab = po ? po.t : per;
        } catch (e) { lab = per; }
        try {
            alunos = getAlunos(per, turma) || [];
            if (!alunos.length && sel && sel !== per) alunos = getAlunos(sel, turma) || [];
        } catch (e) {}
        try { ano = alGetAnoSelecionado(); } catch (e) {}
        return {
            escola: cfg.escola || "Escola",
            professor: u ? (u.nome || u.name || "Professor(a)") : "Professor(a)",
            turma: turma || "", sel: sel, periodo: per || "geral", periodoLabel: lab || "—",
            alunos: alunos, ano: (ano && ano.ano) || cfg.ano || new Date().getFullYear(), viaDiag: sel === "DIAG"
        };
    }

    /* ── permissões ─────────────────────────────────────────────── */
    function listaTurmas() {
        try { if (typeof getTurmasStorage === "function") return getTurmasStorage() || []; } catch (e) {}
        try { return JSON.parse(localStorage.getItem("turmas_lista") || "[]"); } catch (e) { return []; }
    }
    function turmaObj(idOuNome) {
        var arr = listaTurmas();
        for (var i = 0; i < arr.length; i++) {
            var t = arr[i];
            if (t && typeof t === "object") { if (String(t.id) === String(idOuNome) || t.nome === idOuNome) return t; }
            else if (t === idOuNome) return t;
        }
        return null;
    }
    /* Admin edita tudo. Professor titular edita só as suas turmas, no ano ativo.
       Todos os outros (apoio, diretor, supervisor) só leem.
       NÃO usa verificarPermissaoEdicao(). Vínculo ausente = só leitura (exceto admin). */
    function podeLancarFaltas(turmaIdOuNome) {
        var u = null;
        try { u = getUsuarioLogado(); } catch (e) {}
        if (!u) return false;
        if (typeof isAdmin === "function" && isAdmin()) return true;
        if (typeof isProfessor !== "function" || !isProfessor()) return false;
        if (typeof alIsModoHistorico === "function" && alIsModoHistorico()) return false;
        var t = turmaObj(turmaIdOuNome);
        if (!t || typeof t !== "object") return false;
        return String(t.tipo_vinculo || "").toLowerCase() === "titular";
    }
    function motivoSomenteLeitura() {
        if (typeof isProfessor !== "function" || !isProfessor())
            return "Somente leitura: o seu perfil acompanha a frequência, mas não altera.";
        if (typeof alIsModoHistorico === "function" && alIsModoHistorico())
            return "Somente leitura: este é um ano letivo anterior.";
        var t = turmaObj(ctx().turma);
        if (t && typeof t === "object" && String(t.tipo_vinculo || "").toLowerCase() === "apoio")
            return "Somente leitura: você é professor de apoio nesta turma.";
        return "Somente leitura: só o professor titular da turma altera a frequência.";
    }
    function podeEditar() { return podeLancarFaltas(ctx().turma); }

    /* ── gerador: dias = período × dias da semana ± dias soltos ──── */
    function baseG(G, k) { return !!(G.ini && G.fim && k >= G.ini && k <= G.fim && G.wd.indexOf(dt(k).getDay()) >= 0); }
    function aulaG(G, k) { return Object.prototype.hasOwnProperty.call(G.man, k) ? !!G.man[k] : baseG(G, k); }
    function listaG(G) {
        var o = [];
        if (!G.ini || !G.fim || G.fim < G.ini) return o;
        for (var d = dt(G.ini); key(d) <= G.fim; d.setDate(d.getDate() + 1)) { var k = key(d); if (aulaG(G, k)) o.push(k); }
        return o;
    }
    /* Reconstrói início, fim, dias da semana e dias soltos a partir de uma lista de datas
       (é o que acontece com as folhas feitas no gerador antigo). */
    function inferir(datas) {
        var G = { ini: "", fim: "", wd: [1,2,3,4,5], man: {} };
        if (!datas.length) return G;
        var s = datas.slice().sort(), w = {}, set = {};
        G.ini = s[0]; G.fim = s[s.length - 1];
        s.forEach(function (k) { w[dt(k).getDay()] = 1; set[k] = 1; });
        G.wd = Object.keys(w).map(Number).sort();
        for (var d = dt(G.ini); key(d) <= G.fim; d.setDate(d.getDate() + 1)) {
            var k = key(d);
            if (G.wd.indexOf(d.getDay()) >= 0 && !set[k]) G.man[k] = false;
        }
        return G;
    }

    /* ── armazenamento (neste aparelho) ─────────────────────────── */
    function turmaSan(t) { return (t || "geral").replace(/[^a-zA-Z0-9]/g, "_"); }
    function chaveDatas(c, per) { return LS_DATAS + "_" + turmaSan(c.turma) + "_" + (per || c.periodo || "geral"); }
    function chaveGen(c) { return LS_GEN + "_" + turmaSan(c.turma) + "_" + (c.periodo || "geral"); }
    function lerDatas(chave) {
        try { var arr = JSON.parse(localStorage.getItem(chave) || "[]"); return (Array.isArray(arr) ? arr : []).filter(dataValida).sort(); }
        catch (e) { return []; }
    }
    /* Chaves novas usam o id da turma (cada ano tem as suas turmas) */
    function idTurma(c) { var t = turmaObj(c.turma); return t && typeof t === "object" ? t.id : null; }
    function base(c) { var id = idTurma(c); return id == null ? null : "av_freq_dias_" + id + "_" + c.periodo; }
    function doAno(c, L) { return L.every(function (k) { return +k.slice(0, 4) === +c.ano; }) ? L : []; }
    function carregar(c) {
        var b = base(c), datas = [];
        if (b && localStorage.getItem(b) !== null) datas = lerDatas(b);
        else {   /* folhas antigas: só as do ano selecionado */
            datas = doAno(c, lerDatas(chaveDatas(c)));
            if (!datas.length && c.periodo === "1BIM") datas = doAno(c, lerDatas(chaveDatas(c, "DIAG")));
        }
        var G = null;
        try { G = JSON.parse(localStorage.getItem(b + "_gen") || localStorage.getItem(chaveGen(c)) || "null"); } catch (e) {}
        if (!G || !Array.isArray(G.wd) || JSON.stringify(listaG(G)) !== JSON.stringify(datas)) G = inferir(datas);
        G.man = G.man || {};
        F.G = G;
        F.extras = parseInt(localStorage.getItem(b + "_extras") || localStorage.getItem(chaveDatas(c) + "_extras") || "0", 10) || 0;
        F.chave = b; F.auto = false; F.estado = "lendo"; F.erro = false; F.anterior = "";
        buscar(c, b);
    }
    async function buscar(c, b) {
        var nuvem = b && window.sbOnline ? await sbBuscarDiasLetivos(idTurma(c), c.periodo) : null;
        if (F.chave !== b) return;   /* já trocou de turma ou período */
        var local = listaG(F.G), pend = b && localStorage.getItem(b + "_pend");
        if (!nuvem) F.estado = "offline";
        else if (!pend && nuvem.length) {
            if (JSON.stringify(nuvem) !== JSON.stringify(local)) F.G = inferir(nuvem);
            try { localStorage.setItem(b, JSON.stringify(nuvem)); localStorage.setItem(b + "_gen", JSON.stringify(F.G)); } catch (e) {}
            F.auto = true; F.estado = "ok";
        } else if (!pend && !local.length) { F.auto = true; F.estado = "ok"; }
        else F.estado = "pendente";
        renderTudo();
    }
    var _envio = {};
    function enviar(c, b) {
        var id = idTurma(c), per = c.periodo;
        clearTimeout(_envio[b]);
        F.estado = "enviando";
        _envio[b] = setTimeout(async function () {
            var texto = localStorage.getItem(b);
            var ok = (await Promise.all([sbSalvarDiasLetivos(id, per, lerDatas(b)),
                new Promise(function (f) { setTimeout(f, 700); })]))[0];   /* a barra precisa aparecer */
            if (localStorage.getItem(b) !== texto) return;   /* mudou durante o envio: o próximo cuida */
            if (ok) localStorage.removeItem(b + "_pend");
            if (F.chave !== b) return;
            F.estado = ok ? "ok" : "pendente"; F.auto = ok; F.erro = !ok; renderTudo();
        }, 800);
    }
    function salvar() {
        var c = ctx(), b = base(c);
        if (!b) return toast("Selecione uma turma.");
        try {
            localStorage.setItem(b, JSON.stringify(listaG(F.G)));
            localStorage.setItem(b + "_extras", String(F.extras));
            localStorage.setItem(b + "_gen", JSON.stringify(F.G));
            localStorage.setItem(b + "_pend", "1");
        } catch (e) { return toast("Não foi possível salvar neste aparelho."); }
        if (F.auto && window.sbOnline) enviar(c, b);
        else if (F.estado === "ok") F.estado = "pendente";
    }
    /* o mesmo botão mostra a barra, o "salvo" e o erro */
    function renderStatus() {
        var el = $("fq-salvo");
        if (!el) return;
        var bt = el.querySelector(".fq-envio");
        if (!bt) {
            el.textContent = "";
            bt = document.createElement("button");
            bt.type = "button"; bt.innerHTML = "<i></i><span></span>";
            el.appendChild(bt);
        }
        var e = F.estado, classe = "", texto = "", acao = null;
        var tentar = function () { var c = ctx(), b = base(c); F.erro = false; salvar(); enviar(c, b); renderStatus(); };
        if (e === "lendo") texto = "Procurando no sistema…";
        else if (e === "enviando") { classe = "indo"; texto = "Salvando…"; }
        else if (e === "ok" && (listaG(F.G).length || F.anterior === "enviando")) { classe = "salvo" + (F.anterior === "enviando" || F.anterior === "salvou" ? " pulo" : ""); texto = "✓ Salvo no sistema"; }
        else if (e === "offline") { classe = "erro"; texto = "Erro: sem acesso ao banco. Não foi salvo no sistema"; }
        else if (e === "pendente" && podeEditar()) {
            if (F.erro) { classe = "erro"; texto = "Erro ao salvar. Tentar de novo"; acao = tentar; }
            else { texto = "Enviar para o sistema"; acao = confirmarEnvio; }
        }
        bt.hidden = !texto;
        var nova = "fq-envio " + classe;
        if (bt.className.replace(" pulo", "") !== nova.replace(" pulo", "")) bt.className = nova;
        bt.lastChild.textContent = texto;
        bt.onclick = acao;
        bt.disabled = !acao;
        F.anterior = e === "ok" && F.anterior === "enviando" ? "salvou" : e;
    }
    function confirmarEnvio() {
        var c = ctx(), L = listaG(F.G), b = base(c);
        var msg = "Enviar <b>" + L.length + " dias letivos</b>" + (L.length ? " (de " + br(L[0]) + " a " + br(L[L.length - 1]) + ")" : "") +
            " de <b>" + esc(c.turma) + " — " + esc(c.periodoLabel) + "</b>? Eles substituem os que estiverem no sistema.";
        mostrarModalConfirmacao("Enviar para o sistema", msg, function () { if (F.chave === b) { salvar(); enviar(c, b); renderStatus(); } });
    }

    /* ── aviso rápido ───────────────────────────────────────────── */
    var _toastT = null;
    function toast(msg) {
        var el = $("freq-toast");
        if (!el) return;
        el.textContent = msg; el.classList.add("visivel");
        clearTimeout(_toastT);
        _toastT = setTimeout(function () { el.classList.remove("visivel"); }, 2600);
    }

    /* ── tela: dias letivos ─────────────────────────────────────── */
    function renderDias() {
        var ini = $("fq-ini");
        if (!ini) return;
        var c = ctx(), G = F.G, ed = podeEditar(), fim = $("fq-fim");

        ini.min = fim.min = c.ano + "-01-01";
        ini.max = fim.max = c.ano + "-12-31";
        if (ini.value !== G.ini) ini.value = G.ini;
        if (fim.value !== G.fim) fim.value = G.fim;
        ini.disabled = fim.disabled = !ed;

        $("fq-wd").innerHTML = [1,2,3,4,5,6,0].map(function (n) {
            return '<button type="button" class="fq-wd' + (G.wd.indexOf(n) >= 0 ? " on" : "") + '" data-n="' + n + '"' + (ed ? "" : " disabled") + ">" + DIA_NOM[n] + "</button>";
        }).join("");

        var invalido = G.ini && G.fim && G.fim < G.ini;
        var L = listaG(G), D = L.length, b0 = 0, rem = 0, add = 0;
        if (G.ini && G.fim && !invalido) {
            for (var d = dt(G.ini); key(d) <= G.fim; d.setDate(d.getDate() + 1)) {
                var k = key(d);
                if (baseG(G, k)) { b0++; if (!aulaG(G, k)) rem++; }
                else if (aulaG(G, k)) add++;
            }
        }
        $("fq-tot").textContent = D;
        $("fq-totl").textContent = (D === 1 ? "dia letivo" : "dias letivos") + " em " + c.periodoLabel.toLowerCase();

        if (invalido) $("fq-eq").textContent = "O fim precisa ser depois do início.";
        else if (!G.ini || !G.fim) $("fq-eq").textContent = "Escolha o início e o fim do bimestre. O sistema conta os dias letivos para você.";
        else $("fq-eq").innerHTML = "<b>" + b0 + "</b> dias de aula na semana, de " + br(G.ini) + " a " + br(G.fim) +
            (rem ? "<br>− <b>" + rem + "</b> dia" + (rem === 1 ? "" : "s") + " que você desmarcou" : "") +
            (add ? "<br>+ <b>" + add + "</b> dia" + (add === 1 ? "" : "s") + " que você acrescentou" : "") +
            "<br>= <b>" + D + "</b> dias letivos";

        var pm = {}, pw = {}, mx = 1;
        L.forEach(function (k) {
            var m = (+k.slice(5, 7) - 1) + "|" + k.slice(0, 4), w = dt(k).getDay();
            pm[m] = (pm[m] || 0) + 1; pw[w] = (pw[w] || 0) + 1;
        });
        Object.keys(pm).forEach(function (m) { if (pm[m] > mx) mx = pm[m]; });
        $("fq-pm").innerHTML = Object.keys(pm).map(function (m) {
            return '<div class="fq-mb"><span>' + MES_ABR[+m.split("|")[0]] + '</span><i style="width:' + (pm[m] / mx * 100) + '%"></i><b>' + pm[m] + "</b></div>";
        }).join("") || '<span class="fq-nota">—</span>';
        $("fq-ps").innerHTML = [1,2,3,4,5,6,0].filter(function (w) { return pw[w]; }).map(function (w) {
            return '<span class="fq-tag">' + DIA_ABR[w] + " · <b>" + pw[w] + "</b></span>";
        }).join("") || '<span class="fq-nota">—</span>';

        var fora = L.some(function (k) { return +k.slice(0, 4) !== +c.ano; });
        var av = $("fq-aviso");
        av.style.display = fora ? "block" : "none";
        if (fora) av.textContent = "Atenção: há datas fora de " + c.ano + ", o ano letivo selecionado.";

        $("fq-dica").style.display = ed ? "" : "none";
        $("fq-cals").innerHTML = htmlCalendarios(G, ed, invalido);
    }
    function htmlCalendarios(G, ed, invalido) {
        if (!G.ini || !G.fim || invalido) return '<p class="fq-nota">O calendário aparece quando você escolher o início e o fim.</p>';
        var h = "", d = new Date(dt(G.ini).getFullYear(), dt(G.ini).getMonth(), 1), fim = dt(G.fim);
        for (; d <= fim; d.setMonth(d.getMonth() + 1)) {
            var y = d.getFullYear(), m = d.getMonth();
            h += '<div><div class="fq-mn">' + MESES[m] + " " + y + '</div><div class="fq-cal">';
            for (var i = 0; i < 7; i++) h += '<div class="h">' + DIA_LET[i] + "</div>";
            var primeiro = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
            for (i = 0; i < primeiro; i++) h += "<div></div>";
            for (var q = 1; q <= n; q++) {
                var k = y + "-" + pad(m + 1) + "-" + pad(q), w = new Date(y, m, q).getDay(), dentro = k >= G.ini && k <= G.fim;
                var cls = aulaG(G, k) ? "on" : !dentro ? "fo" : (G.wd.indexOf(w) >= 0 ? "sa" : "fd");
                h += '<div class="' + cls + '"' + (dentro && ed ? ' data-k="' + k + '"' : "") + ">" + q + "</div>";
            }
            h += "</div></div>";
        }
        return h;
    }

    /* ── tela: folha de chamada (o desenho é o de sempre) ───────── */
    function htmlTabela(c, datas) {
        var h = '<table class="freq-table"><thead><tr>';
        h += '<th class="freq-th-main freq-th-num">Nº</th>';
        h += '<th class="freq-th-main freq-th-aluno">ALUNOS</th>';
        datas.forEach(function (k) {
            var d = dt(k), m = d.getMonth();
            h += '<th class="freq-th-dia freq-mes-' + MES_CLS[m] + '"><span class="freq-dia-num">' + pad(d.getDate()) +
                 '</span><span class="freq-dia-mes">' + MES_ABR[m] + '</span></th>';
        });
        for (var e = 0; e < F.extras; e++) h += '<th class="freq-th-dia" style="background:#f8fafc;"></th>';
        h += '</tr></thead><tbody>';
        if (!c.alunos.length) {
            h += '<tr><td colspan="' + (datas.length + F.extras + 2) + '" style="padding:24px;text-align:center;color:#94a3b8;font-size:13px;font-weight:600;">Nenhum aluno encontrado para esta turma/período.</td></tr>';
        } else {
            c.alunos.forEach(function (nome, i) {
                h += '<tr><td class="freq-td-num">' + pad(i + 1) + '</td><td class="freq-td-aluno">' + esc(nome) + '</td>';
                datas.forEach(function () { h += '<td class="freq-td-celula"></td>'; });
                for (var x = 0; x < F.extras; x++) h += '<td class="freq-td-celula" style="background:#fafafa;"></td>';
                h += '</tr>';
            });
        }
        return h + '</tbody></table>';
    }
    function htmlFolha(c, datas) {
        function card(cls, icone, rotulo, id, valor, editavel) {
            return '<div class="freq-info-card"><div class="freq-info-icon ' + cls + '"><i class="fas ' + icone + '"></i></div><div>' +
                   '<div class="freq-info-label">' + rotulo + '</div>' +
                   '<div class="freq-info-val' + (editavel ? ' freq-editavel" contenteditable="true" spellcheck="false" title="Clique para editar' : '') + '" id="' + id + '">' + esc(valor) + '</div></div></div>';
        }
        var n = datas.length;
        return '<div class="freq-container">' +
            '<div class="freq-header"><div class="freq-header-left"><div class="freq-header-icon">' +
            '<i class="fas fa-calendar-check" style="color:#1e40af;font-size:20px;"></i></div>' +
            '<div><div class="freq-header-title">FREQUÊNCIA DA TURMA</div><div class="freq-header-sub">Registro diário de presença</div></div></div></div>' +
            '<div class="freq-info-grid">' +
                card('escola', 'fa-school', 'Escola', 'freq-val-escola', c.escola, true) +
                card('prof', 'fa-user-tie', 'Professor(a)', 'freq-val-prof', c.professor, true) +
                card('turma', 'fa-users', 'Turma', 'freq-val-turma', c.turma || '—', true) +
                card('periodo', 'fa-calendar-week', 'Período', 'freq-val-periodo', c.periodoLabel, true) +
                card('dias', 'fa-sun', 'Dias Letivos', 'freq-val-dias', n + ' dia' + (n !== 1 ? 's' : ''), false) +
            '</div><div class="freq-table-wrap" id="freq-table-wrap">' + htmlTabela(c, datas) + '</div></div>';
    }
    function renderFolha() {
        var box = $("fq-folha");
        if (!box) return;
        var c = ctx(), datas = listaG(F.G);
        var chave = c.turma + "|" + c.periodo + "|" + c.ano;
        if (box.getAttribute("data-ctx") !== chave || !box.querySelector(".freq-container")) {
            box.innerHTML = htmlFolha(c, datas);          /* turma/período/ano mudou: cabeçalho refeito com os dados atuais */
            box.setAttribute("data-ctx", chave);
        } else {
            var w = box.querySelector(".freq-table-wrap");  /* mesmo contexto: só tabela e total (o que você digitou nos cartões fica) */
            if (w) w.innerHTML = htmlTabela(c, datas);
            var v = box.querySelector("#freq-val-dias");
            if (v) v.textContent = datas.length + " dia" + (datas.length !== 1 ? "s" : "");
        }
        var info = $("fq-info-folha");
        if (info) info.textContent = datas.length
            ? datas.length + " dias letivos · " + c.alunos.length + " aluno" + (c.alunos.length === 1 ? "" : "s") + " · folha em A4 deitado"
            : "Configure os dias letivos para montar a folha.";
    }

    /* ── geral ──────────────────────────────────────────────────── */
    function renderTudo() {
        var c = ctx(), ed = podeEditar();
        var sub = $("fq-sub");
        if (sub) sub.textContent = (c.turma || "Selecione uma turma") + " · " + c.periodoLabel +
            (c.viaDiag || c.periodo === "1BIM" ? " (inclui o diagnóstico)" : "") + " · " + c.ano;
        var ro = $("fq-ro");
        if (ro) { ro.style.display = ed ? "none" : "flex"; if (!ed) $("fq-ro-txt").textContent = motivoSomenteLeitura(); }
        Array.prototype.forEach.call(document.querySelectorAll("#aba-frequencia .fq-ed"), function (b) { b.style.display = ed ? "" : "none"; });
        renderDias();
        renderFolha();
        renderStatus();
        if (window.freqFaltas && c.turma) freqFaltas({ id: idTurma(c), turma: c.turma, periodo: c.periodo, ano: c.ano, alunos: c.alunos }, ed, listaG(F.G), F.estado);
    }
    /* tirar um dia que já tem faltas pede confirmação (o banco apaga as faltas dele) */
    function mudou() {
        var novo = F.G, L = listaG(novo), b = base(ctx()), antes = b ? lerDatas(b) : [];
        var n = window.freqFaltasEm ? freqFaltasEm(antes.filter(function (k) { return L.indexOf(k) < 0; })) : 0;
        var ok = function () { F.G = novo; salvar(); renderTudo(); };
        if (!n) return ok();
        F.G = inferir(antes); renderTudo();
        mostrarModalConfirmacao("Há faltas nesses dias", "Essa mudança apaga <b>" + n + " falta(s)</b> já lançada(s). Continuar?", ok);
    }
    function aplicarSub(sub) {
        F.sub = sub;
        Array.prototype.forEach.call(document.querySelectorAll("#fq-tabs .fq-tab"), function (b) { b.classList.toggle("on", b.getAttribute("data-sub") === (sub === "imprimir" ? "dias" : sub)); });
        Array.prototype.forEach.call(document.querySelectorAll("#aba-frequencia .fq-sec"), function (s) { s.classList.toggle("on", s.id === "fq-sec-" + sub); });
    }
    function negado() { toast(motivoSomenteLeitura().replace("Somente leitura: ", "")); }

    function limpar() {
        if (!podeEditar()) return negado();
        var c = ctx();
        var fazer = function () { F.G = { ini: "", fim: "", wd: [1,2,3,4,5], man: {} }; F.extras = 0; mudou(); toast("Dias letivos removidos."); };
        var msg = "Remover todos os dias letivos e colunas extras de <b>" + esc(c.turma) + " — " + esc(c.periodoLabel) + "</b>?";
        if (typeof mostrarModalConfirmacao === "function") mostrarModalConfirmacao("Limpar período", msg, fazer);
        else if (window.confirm("Remover todos os dias letivos deste período?")) fazer();
    }

    function imprimir() {
        var datas = listaG(F.G);
        if (!datas.length) { toast("Configure os dias letivos primeiro."); aplicarSub("dias"); return; }
        aplicarSub("imprimir");
        renderFolha();
        var fonte = $("fq-folha").querySelector(".freq-container");
        if (!fonte) return;
        var velho = $("freq-print-area");
        if (velho && velho.parentNode) velho.parentNode.removeChild(velho);
        var area = document.createElement("div");
        area.id = "freq-print-area";
        var copia = fonte.cloneNode(true);
        Array.prototype.forEach.call(copia.querySelectorAll("[contenteditable]"), function (e) { e.removeAttribute("contenteditable"); });
        area.appendChild(copia);
        document.body.appendChild(area);
        document.body.classList.add("freq-imprimindo");
        var limparTudo = function () {
            document.body.classList.remove("freq-imprimindo");
            var a = $("freq-print-area");
            if (a && a.parentNode) a.parentNode.removeChild(a);
            window.removeEventListener("afterprint", limparTudo);
        };
        window.addEventListener("afterprint", limparTudo);
        setTimeout(function () { window.print(); setTimeout(limparTudo, 10000); }, 120);
    }

    /* ── ligações (uma vez só) ──────────────────────────────────── */
    function ligar() {
        if (F.ligado || !$("aba-frequencia")) return;
        F.ligado = true;
        $("fq-tabs").addEventListener("click", function (e) { var b = e.target.closest(".fq-tab"); if (b) aplicarSub(b.getAttribute("data-sub")); });
        $("fq-ini").addEventListener("change", function (e) { if (!podeEditar()) { renderDias(); return negado(); } F.G.ini = e.target.value || ""; mudou(); });
        $("fq-fim").addEventListener("change", function (e) { if (!podeEditar()) { renderDias(); return negado(); } F.G.fim = e.target.value || ""; mudou(); });
        $("fq-wd").addEventListener("click", function (e) {
            var b = e.target.closest(".fq-wd");
            if (!b) return;
            if (!podeEditar()) return negado();
            var n = +b.getAttribute("data-n"), i = F.G.wd.indexOf(n);
            if (i >= 0) { if (F.G.wd.length === 1) return toast("Deixe ao menos um dia da semana marcado."); F.G.wd.splice(i, 1); }
            else F.G.wd.push(n);
            mudou();
        });
        $("fq-cals").addEventListener("click", function (e) {
            var c = e.target.closest("[data-k]");
            if (!c) return;
            if (!podeEditar()) return negado();
            var k = c.getAttribute("data-k"), quer = !aulaG(F.G, k);
            if (quer === baseG(F.G, k)) delete F.G.man[k]; else F.G.man[k] = quer;
            mudou();
        });
        $("fq-limpar").addEventListener("click", limpar);
        $("fq-ver").addEventListener("click", function () {
            if (!listaG(F.G).length) return toast("Configure os dias letivos primeiro.");
            aplicarSub("imprimir"); renderFolha();
        });
        $("fq-xmais").addEventListener("click", function () {
            if (!podeEditar()) return negado();
            if (F.extras >= 10) return toast("Máximo de 10 colunas extras.");
            F.extras++; mudou();
        });
        $("fq-xmenos").addEventListener("click", function () { if (!podeEditar()) return negado(); if (F.extras > 0) { F.extras--; mudou(); } });
        $("fq-imprimir").addEventListener("click", imprimir);

        /* a aba acompanha os seletores da lateral (ano, turma, período) */
        document.addEventListener("change", function (e) {
            var id = e.target && e.target.id;
            if (id === "turmaSelect" || id === "periodo" || id === "al-seletor") { setTimeout(atualizarSeAberta, 60); setTimeout(atualizarSeAberta, 500); }
        }, true);
    }
    function atualizarSeAberta() { if (!abaAtiva()) return; carregar(ctx()); renderTudo(); }

    /* chamada pelo trocarAba("frequencia") */
    window.freqAbaAbriu = function () { ligar(); carregar(ctx()); aplicarSub(F.sub); renderTudo(); };

    /* ── atalhos: Ctrl+Shift+F, ESC e toque longo ───────────────── */
    function irParaAba() {
        var btn = $("btn-frequencia");
        if (!btn) return;
        var atual = document.querySelector(".nav-item.active");
        if (atual && atual !== btn) F.anteriorBtn = atual;
        btn.click();                       /* usa o mesmo caminho do menu */
    }
    function voltarDaAba() {
        var b = F.anteriorBtn || $("btn-lancamentos") || document.querySelector(".nav-item");
        if (b && b.id !== "btn-frequencia") b.click();
    }
    window.abrirFrequencia  = irParaAba;
    window.fecharFrequencia = voltarDaAba;
    window.podeLancarFaltas = podeLancarFaltas;

    document.addEventListener("keydown", function (e) {
        if (e.ctrlKey && e.shiftKey && (e.key === "F" || e.key === "f")) {
            e.preventDefault();
            if (abaAtiva()) voltarDaAba(); else irParaAba();
            return;
        }
        if (e.key === "Escape" && abaAtiva()) {
            var t = e.target, tag = t && t.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
            var modal = $("modal");
            if (modal && modal.style.display === "flex") return;   /* deixa o modal do sistema fechar primeiro */
            voltarDaAba();
        }
    });

    /* toque longo de 5 s no botão "Novo aluno" (acesso pelo celular) */
    function ligarToqueLongo() {
        var btn = $("btn-header-novo");
        if (!btn || btn._freqLongo) return;
        btn._freqLongo = true;
        var timer = null, disparou = false;
        function ini() { disparou = false; clearTimeout(timer); timer = setTimeout(function () { disparou = true; irParaAba(); }, 5000); }
        function fim() { clearTimeout(timer); }
        btn.addEventListener("touchstart", ini, { passive: true });
        btn.addEventListener("touchend", fim);
        btn.addEventListener("touchcancel", fim);
        btn.addEventListener("mousedown", ini);
        btn.addEventListener("mouseup", fim);
        btn.addEventListener("mouseleave", fim);
        btn.addEventListener("click", function (e) { if (disparou) { e.preventDefault(); e.stopImmediatePropagation(); disparou = false; } }, true);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ligarToqueLongo);
    else ligarToqueLongo();
})();
