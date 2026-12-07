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
            if (m.target.classList.contains("active") && antes.indexOf(" active ") < 0) entrar(m.target, false);
        });
    });
    document.querySelectorAll(".content-body").forEach(function (aba) {
        mo.observe(aba, { attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    });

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
