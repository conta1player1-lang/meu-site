/* FREQUÊNCIA, Etapa 3: lançar faltas (grade e chamada do dia). Sem marca = presente. */
(function () {
    "use strict";
    var S = { c: null, ed: false, datas: [], est: "", chave: "", lido: 0, mat: {}, falt: {}, modo: innerWidth < 800 ? "dia" : "grade", dia: "" };
    var PEND = "av_freq_pend_v1", enviando = false;
    var IR = '<button type="button" class="fq-btn pri" data-ir="dias"><i class="fas fa-calendar-alt"></i> Salvar dias letivos</button>';
    function $(id) { return document.getElementById(id); }
    function ler(k) { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) { return {}; } }
    function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
    function norm(n) { return typeof normalizarAluno === "function" ? normalizarAluno(n) : n; }
    function br(k) { return k.slice(8) + "/" + k.slice(5, 7); }
    function hoje() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
    function kFalt() { return "av_freq_falt_" + S.c.id + "_" + S.c.periodo; }
    function kMat() { return "av_freq_mat_" + S.c.id; }

    /* valor atual: o que ainda não foi enviado vale mais que o que veio do banco */
    function valor(nome, data) {
        var m = S.mat[norm(nome)], p = m && ler(PEND)[m + "|" + data];
        return p ? p.v : ((S.falt[norm(nome)] || {})[data] || "");
    }

    async function buscar() {
        var chave = S.chave, c = S.c;
        if (!window.sbOnline) return;
        var al = await sbBuscarAlunos(c.turma), rows = await sbBuscarFaltas(c.id, c.periodo);
        if (chave !== S.chave) return;
        if (al) { al.forEach(function (a) { S.mat[norm(a.nome)] = a.matricula_id; }); gravar(kMat(), S.mat); }
        if (rows) {
            S.falt = {};
            rows.forEach(function (r) {
                var n = norm(r.matriculas.alunos.nome);
                (S.falt[n] = S.falt[n] || {})[r.data] = r.justificada ? "J" : "F";
            });
            gravar(kFalt(), S.falt);
        }
        desenhar(); enviar();
    }

    async function enviar() {
        if (enviando || !window.sbOnline) return;
        enviando = true;
        var fila = ler(PEND), ks = Object.keys(fila);
        for (var i = 0; i < ks.length; i++) {
            var p = fila[ks[i]], r = await sbSalvarFalta(p.m, p.d, p.v === "-" ? "" : p.v);
            var agora = ler(PEND);
            if (r !== "erro" && agora[ks[i]] && agora[ks[i]].v === p.v) { delete agora[ks[i]]; gravar(PEND, agora); }
        }
        enviando = false;
        desenhar();
        if (Object.keys(ler(PEND)).some(function (k) { return !fila[k] || fila[k].v !== ler(PEND)[k].v; })) enviar();
    }

    function marcar(nome, data, v) {
        if (!S.ed || data > hoje() || (window.avTrava && avTrava.travado("freq"))) return;
        var n = norm(nome), m = S.mat[n];
        if (!m) return;
        var o = S.falt[n] = S.falt[n] || {};
        if (v) o[data] = v; else delete o[data];
        gravar(kFalt(), S.falt);
        var fila = ler(PEND); fila[m + "|" + data] = { m: m, d: data, v: v || "-" }; gravar(PEND, fila);
        desenhar(); enviar();
    }

    function conta(nome) {
        var T = 0, F = 0, J = 0, seg = 0, max = 0;
        S.datas.forEach(function (d) {
            if (d > hoje()) return;
            var v = valor(nome, d); T++;
            if (v) { F++; if (v === "J") J++; seg++; max = Math.max(max, seg); } else seg = 0;
        });
        return { T: T, F: F, J: J, max: max };
    }
    function resumo(nome) {
        var r = conta(nome), m = S.mat[norm(nome)], fila = ler(PEND);
        if (!m) return "Aluno ainda não está no sistema";
        var t = "—";
        if (r.T) {
            var f = Math.round(r.F / r.T * 1000) / 10, j = Math.round(r.J / r.T * 1000) / 10;
            var num = function (x) { return String(Math.round(x * 10) / 10).replace(".", ","); };
            t = '<span class="ff-barra"><i class="s" style="width:' + (f - j) + '%"></i><i class="j" style="width:' + j + '%"></i></span> ' +
                num(f) + "% · " + num(j) + "% just.";
            var L = window.freqLimites ? freqLimites() : { atencao: 90, presenca_bim: 75 };
            if (r.F / r.T * 100 > 100 - L.presenca_bim) t += ' <b class="ff-selo alto">Acima do limite</b>';
            else if (r.F / r.T * 100 > 100 - L.atencao + 1e-9) t += ' <b class="ff-selo">Atenção</b>';
        }
        if (r.max >= 3) t += " <small>" + r.max + " faltas seguidas</small>";
        if (Object.keys(fila).some(function (k) { return fila[k].m === m; })) t += " <small>" + (enviando ? "Enviando…" : "Não enviado") + "</small>";
        return t;
    }

    function desenhar() {
        var box = $("ff-box");
        if (!box || !S.c) return;
        var al = S.c.alunos, passadas = S.datas.filter(function (d) { return d <= hoje(); });
        if (S.est !== "ok" && S.est !== "offline") { box.innerHTML = '<p class="fq-nota">Primeiro deixe os dias letivos como "Salvo no sistema".</p>' + IR; return; }
        if (!al.length || !passadas.length) { box.innerHTML = '<p class="fq-nota">' + (al.length ? "Ainda não há dia letivo até hoje neste período." : "Nenhum aluno nesta turma/período.") + "</p>" + (S.datas.length ? "" : IR); return; }
        if (passadas.indexOf(S.dia) < 0) S.dia = passadas[passadas.length - 1];
        var h = '<div class="ff-topo"><button type="button" class="fq-btn' + (S.modo === "grade" ? " pri" : "") + '" data-modo="grade">Grade</button>' +
            '<button type="button" class="fq-btn' + (S.modo === "dia" ? " pri" : "") + '" data-modo="dia">Chamada do dia</button>';
        if (S.modo === "dia") {
            h += '<select class="fq-dt" id="ff-dia">' + passadas.map(function (d) { return '<option value="' + d + '"' + (d === S.dia ? " selected" : "") + ">" + br(d) + "</option>"; }).join("") + "</select></div>";
            h += al.map(function (n, i) {
                var v = valor(n, S.dia), off = !S.ed || !S.mat[norm(n)] ? " disabled" : "";
                return '<div class="ff-al"><span>' + esc(n) + "<br><small>" + resumo(n) + '</small></span><div>' +
                    [["", "Presente"], ["F", "Falta"], ["J", "Justificada"]].map(function (o) {
                        return '<button type="button" class="ff-op ' + (v === o[0] ? "on " + (o[0] || "P") : "") + '" data-i="' + i + '" data-v="' + o[0] + '"' + off + ">" + o[1] + "</button>";
                    }).join("") + "</div></div>";
            }).join("");
        } else {
            h += '<span class="fq-nota">Clique: falta → justificada → limpa</span></div><div class="ff-rola"><table class="ff-tab"><thead><tr><th class="c1">Aluno</th><th class="c2">Faltas</th><th class="c3">Just.</th>' +
                S.datas.map(function (d) { return "<th>" + br(d) + "</th>"; }).join("") + "<th>Faltas no período e situação</th></tr></thead><tbody>" +
                al.map(function (n, i) {
                    var r = conta(n);
                    return '<tr><td class="c1">' + esc(n) + '</td><td class="c2">' + r.F + '</td><td class="c3">' + r.J + "</td>" +
                        S.datas.map(function (d) {
                            var v = valor(n, d), off = !S.ed || d > hoje() || !S.mat[norm(n)] ? " disabled" : "";
                            return '<td><button type="button" class="ff-cel ' + v + '" data-i="' + i + '" data-d="' + d + '"' + off + ">" + v + "</button></td>";
                        }).join("") + '<td class="res">' + resumo(n) + "</td></tr>";
                }).join("") + "</tbody></table></div>";
        }
        var rola = box.querySelector(".ff-rola"), x = rola ? rola.scrollLeft : 0;
        box.innerHTML = h;
        if (window.avTrava && S.ed) {
            if (!S.trava) S.trava = avTrava.botao("freq", aplicarTrava);
            box.querySelector(".ff-topo").appendChild(S.trava);
            aplicarTrava();
        }
        if (box.querySelector(".ff-rola")) box.querySelector(".ff-rola").scrollLeft = x;
        /* toque no quadradinho marcado; continua de onde estava se a tela redesenhar */
        var t = S.toque, passou = t ? Date.now() - t.quando : 999;
        var alvo = passou < 300 && box.querySelector(t.sel);
        if (alvo) { alvo.style.animationDelay = -passou + "ms"; alvo.classList.add("ff-toque"); }
    }

    /* sem redesenhar a tela, para a animação do cadeado não ser cortada */
    function aplicarTrava() {
        var sim = avTrava.travado("freq");
        avTrava.pintar(S.trava, sim);
        Array.prototype.forEach.call($("ff-box").querySelectorAll(".ff-tab, .ff-al"), function (el) { el.inert = sim; el.classList.toggle("travada", sim); });
    }

    /* chamada pela aba a cada atualização */
    window.freqFaltas = function (c, ed, datas, est) {
        var chave = c.id + "|" + c.periodo + "|" + c.ano;
        S.c = c; S.ed = ed; S.datas = datas; S.est = est;
        if (chave !== S.chave || Date.now() - S.lido > 15000) {
            if (chave !== S.chave) { S.chave = chave; S.mat = ler(kMat()); S.falt = ler(kFalt()); S.dia = ""; }
            S.lido = Date.now(); buscar();
        }
        desenhar();
    };
    window.freqFaltasEm = function (dias) {
        var n = 0;
        ((S.c && S.c.alunos) || []).forEach(function (a) { dias.forEach(function (d) { if (valor(a, d)) n++; }); });
        return n;
    };

    var sec = document.createElement("section");
    sec.className = "fq-sec"; sec.id = "fq-sec-faltas";
    sec.innerHTML = '<div class="fq-card" id="ff-box"></div>';
    $("fq-sec-imprimir").before(sec);
    var tab = document.createElement("button");
    tab.type = "button"; tab.className = "fq-tab"; tab.setAttribute("data-sub", "faltas");
    tab.innerHTML = '<i class="fas fa-user-check"></i> Lançar faltas';
    document.querySelector('#fq-tabs [data-sub="imprimir"]').before(tab);
    sec.addEventListener("click", function (e) {
        if (S.trava && !e.target.closest("button") && window.avTrava && avTrava.travado("freq")) { S.trava.classList.remove("treme"); void S.trava.offsetWidth; S.trava.classList.add("treme"); }
        var b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.ir) return document.querySelector('#fq-tabs [data-sub="dias"]').click();
        if (b.dataset.modo) { S.modo = b.dataset.modo; return desenhar(); }
        var nome = S.c.alunos[+b.dataset.i];
        S.toque = { quando: Date.now(), sel: '[data-i="' + b.dataset.i + '"]' + (b.dataset.d ? '[data-d="' + b.dataset.d + '"]' : '[data-v="' + b.dataset.v + '"]') };
        if (b.dataset.d) { var v = valor(nome, b.dataset.d); marcar(nome, b.dataset.d, v === "" ? "F" : v === "F" ? "J" : ""); }
        else marcar(nome, S.dia, b.dataset.v);
    });
    sec.addEventListener("change", function (e) { if (e.target.id === "ff-dia") { S.dia = e.target.value; desenhar(); } });
    window.addEventListener("online", function () { setTimeout(enviar, 1500); });
})();
