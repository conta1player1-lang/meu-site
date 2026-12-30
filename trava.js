/* Trava de segurança: Lançamentos e Frequência */
(function () {
    "use strict";
    var CADEADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="arco" d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><rect x="5.5" y="10.5" width="13" height="10" rx="2.2" fill="currentColor"/></svg>';
    function $(id) { return document.getElementById(id); }
    function chave(aba) { return "av_trava_" + aba + "_" + (($("turmaSelect") || {}).value || "") + "_" + (($("periodo") || {}).value || ""); }
    function travado(aba) { try { return localStorage.getItem(chave(aba)) === "1"; } catch (e) { return false; } }
    function pintar(bt, sim) {
        bt.classList.toggle("on", sim);
        bt.setAttribute("aria-pressed", sim);
        bt.querySelector("b").textContent = sim ? "Travado" : "Destravado";
    }
    /* cria o botão deslizante; aoMudar aplica a trava na tela */
    function botao(aba, aoMudar) {
        var bt = document.createElement("button");
        bt.type = "button"; bt.className = "trava no-print";
        bt.title = "Clique para travar ou destravar";
        bt.innerHTML = '<span class="trilho"><span class="setas">›››</span><span class="bola">' + CADEADO + "</span></span><b></b>";
        pintar(bt, travado(aba));
        bt.onclick = function () {
            var sim = !travado(aba);
            try { localStorage.setItem(chave(aba), sim ? "1" : "0"); } catch (e) {}
            pintar(bt, sim); aoMudar();
        };
        return bt;
    }
    function tremer() {
        var bt = this.querySelector(".trava");
        if (!bt) return;
        bt.classList.remove("treme"); void bt.offsetWidth; bt.classList.add("treme");
    }
    window.avTrava = { botao: botao, travado: travado, pintar: pintar };

    /* Lançamentos: a tabela inteira fica sem clique e sem teclado */
    var aba = $("aba-lancamentos"), tabela = aba && aba.querySelector(".table-container table");
    if (!tabela) return;
    var linha = document.createElement("div");
    linha.className = "trava-linha no-print";
    function aplicar() {
        var sim = travado("lanc");
        tabela.inert = sim;
        tabela.classList.toggle("travada", sim);
        pintar(bt, sim);
    }
    var bt = botao("lanc", aplicar);
    linha.appendChild(bt);
    tabela.parentNode.before(linha);
    aplicar();
    tabela.parentNode.addEventListener("click", function () { if (travado("lanc")) tremer.call(aba); });
    document.addEventListener("change", function (e) { if (e.target.id === "turmaSelect" || e.target.id === "periodo") setTimeout(aplicar, 0); });
    var trocar = window.trocarAba;
    window.trocarAba = function () { var r = trocar.apply(this, arguments); aplicar(); return r; };
    window.addEventListener("load", function () { setTimeout(aplicar, 1500); });
})();
