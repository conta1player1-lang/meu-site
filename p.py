def sub(f,a,b):
    s=open(f,encoding='utf-8').read(); assert s.count(a)==1,(f,a); open(f,'w',encoding='utf-8').write(s.replace(a,b))
sub('sw.js',"av-leitura-v51","av-leitura-v52")
sub('sw.js',"'/frequencia.js',","'/frequencia.js', '/faltas.js',")
sub('index.html','<script src="frequencia.js"></script>','<script src="frequencia.js"></script>\n    <script src="faltas.js"></script>')
sub('frequencia.js','        renderStatus();\n    }\n    function mudou() { salvar(); renderTudo(); }','''        renderStatus();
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
    }''')
sub('frequencia.js','F.estado = ok ? "ok" : "pendente"; F.auto = ok; renderStatus();','F.estado = ok ? "ok" : "pendente"; F.auto = ok; renderTudo();')
sub('supabase.js','        /* Verifica se ainda há lançamentos nesta matrícula */','''        /* Faltas do período removido (Diagnóstico e 1º bimestre dividem as mesmas) */
        var perF = periodo === "DIAG" ? "1BIM" : periodo, resta = { count: 0 };
        if (perF === "1BIM") resta = await window.sbClient.from("lancamentos")
            .select("id", { count: "exact", head: true }).eq("matricula_id", matriculaId).in("periodo", ["DIAG", "1BIM"]);
        if (!resta.error && !resta.count) await window.sbClient.from("frequencia_faltas")
            .delete().eq("matricula_id", matriculaId).eq("periodo", perF);

        /* Verifica se ainda há lançamentos nesta matrícula */''')
open('supabase.js','a',encoding='utf-8').write('''
/* ── FREQUÊNCIA: faltas ── */
async function sbBuscarFaltas(turmaId, periodo) {
    if (!window.sbClient) return null;
    try {
        var r = await window.sbClient.from("frequencia_faltas")
            .select("data,justificada,matriculas!inner(turma_id,alunos(nome))")
            .eq("periodo", periodo).eq("matriculas.turma_id", turmaId).range(0, 999);
        return r.error ? null : r.data;
    } catch (e) { return null; }
}
/* estado: "F" falta, "J" justificada, "" presente. "recusado" = a data não é dia letivo */
async function sbSalvarFalta(matriculaId, data, estado) {
    if (!window.sbClient) return "erro";
    try {
        var t = window.sbClient.from("frequencia_faltas");
        var r = estado
            ? await t.upsert({ matricula_id: matriculaId, data: data, justificada: estado === "J" }, { onConflict: "matricula_id,data" })
            : await t.delete().eq("matricula_id", matriculaId).eq("data", data);
        return !r.error ? "ok" : r.error.code === "P0001" ? "recusado" : "erro";
    } catch (e) { return "erro"; }
}
''')
