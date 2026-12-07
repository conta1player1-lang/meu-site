/* efeitos.js — movimento de entrada (apenas visual).
   Observa o DOM e liga/desliga a classe .fx-entra por ~1,4 s.
   NÃO chama nem altera nenhuma função do sistema.
   Para desligar tudo: remova a tag <script src="efeitos.js"> do index.html. */
(function () {
    "use strict";
    var DUR = 1400; /* maior que o último atraso + duração (320 + 800 ms) */
    var reduz = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduz || !window.MutationObserver) return;

    function entrar(el) {
        if (!el) return;
        clearTimeout(el._fxT);
        el.classList.remove("fx-entra");
        void el.offsetWidth; /* reinicia as animações */
        el.classList.add("fx-entra");
        el._fxT = setTimeout(function () { el.classList.remove("fx-entra"); }, DUR);
    }

    /* 1) Troca de aba: dispara quando uma aba GANHA a classe "active" */
    var mo = new MutationObserver(function (lista) {
        lista.forEach(function (m) {
            var antes = " " + (m.oldValue || "") + " ";
            if (m.target.classList.contains("active") && antes.indexOf(" active ") < 0) entrar(m.target);
        });
    });
    document.querySelectorAll(".content-body").forEach(function (aba) {
        mo.observe(aba, { attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    });

    /* 2) Troca de período ou de turma (captura: roda antes do onchange inline) */
    document.addEventListener("change", function (e) {
        var id = e.target && e.target.id;
        if (id === "periodo" || id === "turmaSelect") entrar(document.querySelector(".content-body.active"));
    }, true);
})();
