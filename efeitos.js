/* efeitos.js — movimento (apenas visual).
   Observa o DOM e reage a eventos; NÃO chama nem altera nenhuma função do sistema.
   Para desligar tudo: remova a tag <script src="efeitos.js"> do index.html.
   - .fx-entra : liga por ~1,4 s ao trocar de aba, período ou turma (A1/A5)
   - contagem  : números dos cards sobem até o valor real (A4)
   - .fx-salvo : pulso na célula após uma nota ser registrada (A10) */
(function () {
    "use strict";
    var DUR = 1400; /* maior que o último atraso + duração (320 + 800 ms) */
    var reduz = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduz || !window.MutationObserver) return;

    /* ── A4: números que contam ─────────────────────────────────── */
    function suave(p) { return 1 - Math.pow(1 - p, 3); }
    function contar(raiz) {
        var alvos = raiz.querySelectorAll(".val-num, #rel-total-new");
        Array.prototype.forEach.call(alvos, function (el) {
            if (el.children.length) return;
            var orig = el.textContent, m = /^(\D*?)(\d+)([.,](\d+))?(\D*)$/.exec(orig.trim());
            if (!m) return; /* só mexe em texto puramente numérico (com prefixo/sufixo) */
            var alvo = parseFloat(m[2] + (m[4] ? "." + m[4] : ""));
            if (!isFinite(alvo) || alvo === 0) return;
            var dec = m[4] ? m[4].length : 0, sep = m[3] ? m[3].charAt(0) : ".";
            var ini = performance.now(), ult = null;
            function fmt(v) { var s = v.toFixed(dec); return m[1] + (sep === "," ? s.replace(".", ",") : s) + m[5]; }
            (function passo(agora) {
                if (ult !== null && el.textContent !== ult) return; /* alguém alterou o texto: não interfere */
                var p = Math.min(1, (agora - ini) / 600);
                ult = p < 1 ? fmt(alvo * suave(p)) : orig; /* termina SEMPRE no texto original */
                el.textContent = ult;
                if (p < 1) requestAnimationFrame(passo);
            })(ini);
        });
    }

    /* ── A1/A5: entradas por navegação ──────────────────────────── */
    function entrar(el, aposRender) {
        if (!el) return;
        clearTimeout(el._fxT);
        el.classList.remove("fx-entra");
        void el.offsetWidth; /* reinicia as animações */
        el.classList.add("fx-entra");
        el._fxT = setTimeout(function () { el.classList.remove("fx-entra"); }, DUR);
        if (aposRender) requestAnimationFrame(function () { contar(el); }); /* depois do onchange inline */
        else contar(el);
    }

    /* Troca de aba: dispara quando uma aba GANHA a classe "active" */
    var mo = new MutationObserver(function (lista) {
        lista.forEach(function (m) {
            var antes = " " + (m.oldValue || "") + " ";
            if (m.target.classList.contains("active") && antes.indexOf(" active ") < 0) {
                entrar(m.target, false);
                /* aba Recomendações: refaz a foto quando já está visível (o render pode ter ocorrido escondido) */
                if (m.target.id === "aba-relatorio") setTimeout(function () { snap = medir(); }, 300);
            }
        });
    });
    document.querySelectorAll(".content-body").forEach(function (aba) {
        mo.observe(aba, { attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    });

    /* ── Recomendações: alunos sobem/descem e brilho em quem chegou a fluente ── */
    var T_MOVER = 1100, T_CONTAR = 1100; /* ms — ajuste aqui para deixar mais lento ou mais rápido */
    function suaveIO(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
    var corpoRel = document.getElementById("rel-tabela-body");
    var snap = null, gatilho = null;

    function chaveRel() {
        var tu = document.getElementById("rel-turma"), an = document.getElementById("rel-ano-letivo");
        return (tu ? tu.textContent : "") + "|" + (an ? an.textContent : "");
    }
    /* Foto da tabela: posição, pontos e se o nível é "fluente", por nome do aluno */
    function medir() {
        var sel = document.getElementById("periodo");
        var r = { ok: !!corpoRel && corpoRel.offsetParent !== null, idx: sel ? sel.selectedIndex : -1, chave: chaveRel(), linhas: {} };
        if (!corpoRel) return r;
        var total = 0;
        Array.prototype.forEach.call(corpoRel.rows, function (tr) {
            var nome = tr.cells[0] ? tr.cells[0].textContent.trim() : "";
            var b = tr.querySelector(".badge-nivel");
            total++;
            r.linhas[nome] = {
                tr: tr, top: tr.offsetTop,
                score: tr.cells[1] ? parseInt(tr.cells[1].textContent, 10) : NaN,
                flu: !!(b && b.classList.contains("fluente"))
            };
            if (!nome || !tr.offsetHeight) r.ok = false;
        });
        if (Object.keys(r.linhas).length !== total) r.ok = false; /* nomes repetidos: não arrisca */
        return r;
    }
    function tweenNum(el, de, para) {
        var orig = el.textContent, ini = performance.now(), ult = null;
        (function passo(agora) {
            if (ult !== null && el.textContent !== ult) return; /* alguém alterou: não interfere */
            var p = Math.min(1, (agora - ini) / T_CONTAR);
            ult = p < 1 ? String(Math.round(de + (para - de) * suaveIO(p))) : orig;
            el.textContent = ult;
            if (p < 1) requestAnimationFrame(passo);
        })(ini);
    }
    if (corpoRel && corpoRel.animate) {
        new MutationObserver(function () {
            var antes = snap, agora = medir();
            snap = agora;
            var g = gatilho; gatilho = null;
            /* Só anima quando a tabela foi recriada por uma TROCA DE PERÍODO feita nesta aba */
            if (!g || performance.now() - g.t > 1000) return;
            if (!antes || !antes.ok || !agora.ok || antes.chave !== agora.chave) return;
            var avancou = agora.idx > antes.idx; /* brilho só ao avançar no tempo */
            var i = 0;
            Object.keys(agora.linhas).forEach(function (nome) {
                var n = agora.linhas[nome], a = antes.linhas[nome];
                if (!a) { /* aluno que não estava na tela anterior: só aparece */
                    n.tr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: Math.min(i++, 10) * 25, fill: "backwards" });
                    return;
                }
                var d = a.top - n.top;
                if (Math.abs(d) > 1) {
                    n.tr.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }],
                                 { duration: T_MOVER, easing: "cubic-bezier(.45,.05,.25,1)" });
                }
                if (isFinite(a.score) && isFinite(n.score) && a.score !== n.score && n.tr.cells[1]) tweenNum(n.tr.cells[1], a.score, n.score);
                if (avancou && n.flu && !a.flu) { /* CHEGOU a fluente neste período */
                    var b = n.tr.querySelector(".badge-nivel");
                    if (b) { b.classList.add("fx-fluente"); setTimeout(function () { b.classList.remove("fx-fluente"); }, 3000); }
                }
            });
        }).observe(corpoRel, { childList: true });
    }

    /* ── A10: pulso ao registrar nota ───────────────────────────── */
    function pulsar(el) {
        el.classList.remove("fx-salvo");
        void el.offsetWidth;
        el.classList.add("fx-salvo");
        setTimeout(function () { el.classList.remove("fx-salvo"); }, 500);
    }

    /* Captura: roda antes do onchange inline, então só agenda o que fazer depois */
    document.addEventListener("change", function (e) {
        var t = e.target;
        if (!t) return;
        if (t.id === "periodo") { /* só vale se a aba Recomendações está aberta */
            var ar = document.getElementById("aba-relatorio");
            if (ar && ar.classList.contains("active")) gatilho = { t: performance.now() };
        }
        if (t.id === "periodo" || t.id === "turmaSelect") {
            entrar(document.querySelector(".content-body.active"), true);
            return;
        }
        if (t.classList && t.classList.contains("select-hab")) {
            var td = t.closest("td"), tr = t.closest("tr");
            if (!td || !tr) return;
            var linha = tr.sectionRowIndex, col = td.cellIndex;
            requestAnimationFrame(function () {
                /* salvarNota() termina em carregar(), que recria a tabela. Se o select
                   antigo ainda está na página, a nota NÃO foi registrada (ex.: sem
                   permissão) e não há pulso. */
                if (document.body.contains(t)) return;
                var corpo = document.getElementById("tabela-body");
                var cel = corpo && corpo.rows[linha] && corpo.rows[linha].cells[col];
                var sel = cel && cel.querySelector(".select-hab");
                if (sel) pulsar(sel);
            });
        }
    }, true);
})();
