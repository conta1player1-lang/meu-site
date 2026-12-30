/* Configurações > Sistema: cópia dos dados do banco (só administrador) */
(function () {
    "use strict";
    var TABELAS = ["anos_letivos", "turmas", "alunos", "matriculas", "lancamentos", "professor_turmas", "app_users", "sys_config",
        "frequencia_dias_letivos", "frequencia_faltas", "frequencia_observacoes", "rotinas", "atividades",
        "mensagens_loading", "mensagens_visualizadas", "acessos_sistema", "fotos_professores"];
    var sec = document.getElementById("cfg-sec-sistema");
    if (!sec) return;
    var card = document.createElement("div");
    card.id = "bk-card";
    card.innerHTML = '<h3><i class="fas fa-database"></i> Backup dos dados</h3>' +
        "<p>Gera um arquivo com os dados do banco, sem as senhas. Guarde em local seguro: ele tem informações de alunos.</p>" +
        '<button type="button" class="fq-envio" id="bk-botao"><i></i><span>Gerar backup</span></button><p id="bk-info"></p>';
    sec.appendChild(card);
    var botao = card.querySelector("#bk-botao"), texto = botao.lastChild, info = card.querySelector("#bk-info");
    function ultimo() { var u = localStorage.getItem("av_ultimo_backup"); info.textContent = u ? "Último backup neste aparelho: " + u : ""; }
    ultimo();

    /* lê a tabela inteira, de mil em mil */
    async function ler(tabela) {
        var linhas = [], ordem = true;
        for (var i = 0; ;) {
            var q = window.sbClient.from(tabela).select("*");
            if (ordem) q = tabela === "frequencia_observacoes" ? q.order("matricula_id").order("periodo") : q.order("id");
            var r = await q.range(i, i + 999);
            if (r.error && ordem && i === 0) { ordem = false; continue; }
            if (r.error) throw r.error;
            linhas = linhas.concat(r.data);
            if (r.data.length < 1000) return linhas;
            i += 1000;
        }
    }

    function estado(classe, t) { botao.className = "fq-envio " + classe; texto.textContent = t; }

    botao.addEventListener("click", async function () {
        if (typeof isAdmin !== "function" || !isAdmin()) return;
        if (!window.sbClient || !window.sbOnline) return estado("erro", "Sem acesso ao banco. Backup não gerado");
        botao.disabled = true;
        var dados = {}, falhas = [];
        for (var i = 0; i < TABELAS.length; i++) {
            estado("", "Copiando " + (i + 1) + " de " + TABELAS.length + "…");
            botao.firstChild.style.width = ((i + 1) / TABELAS.length * 100) + "%";
            try {
                var linhas = await ler(TABELAS[i]);
                if (TABELAS[i] === "app_users") linhas.forEach(function (u) { delete u.senha; });
                dados[TABELAS[i]] = linhas;
            } catch (e) { falhas.push(TABELAS[i]); }
        }
        botao.firstChild.style.width = "";
        botao.disabled = false;
        if (falhas.length === TABELAS.length) return estado("erro", "Erro: nada foi copiado. Tentar de novo");

        var agora = new Date(), dia = new Date(agora - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        var arquivo = new Blob([JSON.stringify({ sistema: "AV Leitura", gerado_em: agora.toISOString(), completo: !falhas.length, nao_copiadas: falhas, tabelas: dados }, null, 1)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(arquivo);
        a.download = "backup-av-leitura-" + dia + (falhas.length ? "-INCOMPLETO" : "") + ".json";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);

        var total = Object.keys(dados).reduce(function (s, k) { return s + dados[k].length; }, 0);
        if (falhas.length) {
            estado("erro", "Backup incompleto. Tentar de novo");
            info.textContent = "Não copiadas: " + falhas.join(", ");
        } else {
            estado("salvo pulo", "✓ Backup gerado (" + total + " registros)");
            try { localStorage.setItem("av_ultimo_backup", agora.toLocaleString("pt-BR")); } catch (e) {}
            ultimo();
        }
    });

    var trocar = window.trocarAba;
    window.trocarAba = function () {
        var r = trocar.apply(this, arguments);
        card.hidden = !(typeof isAdmin === "function" && isAdmin());
        return r;
    };
})();
