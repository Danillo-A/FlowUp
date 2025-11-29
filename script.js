/* 
  FlowUp – Simples (JS mínimo)
  ---------------------------------------------------------
  Este arquivo contém toda a lógica do CRUD de tarefas:
  - cria/edita/exclui
  - filtra por status
  - busca por texto
  - atualiza KPIs
  - persiste dados no localStorage
*/

(function(){
  // ====== Configuração ======
  // Chave usada no localStorage para salvar/ler a lista de tarefas
  const KEY = "flowup.basic.v1";

  // ====== Atalhos para query ======
  const $  = (q)=>document.querySelector(q);
  const $$ = (q)=>document.querySelectorAll(q);

  // ====== Estado global simples ======
  let tasks = load();   // carrega do localStorage
  let filter = "todas"; // filtro atual ("todas" | "pendente" | "em_andamento" | "concluida")
  let query  = "";      // texto de busca

  // ====== Referências do formulário ======
  const form   = $("#form");
  const id     = $("#id");      // hidden: usado para saber se é edição
  const titulo = $("#titulo");
  const resp   = $("#resp");
  const status = $("#status");
  const prazo  = $("#prazo");

  // ====== Referências da lista e KPIs ======
  const tbody     = $("#tbody");     // onde as linhas da tabela são inseridas
  const empty     = $("#empty");     // mensagem de vazio
  const tableWrap = $("#tableWrap"); // contêiner da tabela (some/aparece)
  const kTotal    = $("#k-total");
  const kDone     = $("#k-done");
  const kDoing    = $("#k-doing");
  const kLate     = $("#k-late");

  // ====== Inicialização ======
  render(); // desenha tudo na primeira carga

  // Foco rápido no campo "Título" ao clicar no botão do cabeçalho
  $("#focusTitulo").onclick = ()=> titulo.focus();

  // ====== Filtros por status ======
  // Cada .chip tem um data-filter correspondente ao status desejado
  $$(".chip").forEach(btn=>{
    btn.onclick = ()=>{
      // remove/ativa classe visual de seleção
      $$(".chip").forEach(c=>c.classList.remove("active"));
      btn.classList.add("active");

      // aplica filtro e re-renderiza
      filter = btn.dataset.filter;
      render();
    };
  });

  // ====== Busca por texto ======
  // Filtra por ocorrência do termo no título ou responsável
  $("#search").oninput = (e) => {
    query = e.target.value.toLowerCase();
    render();
  };

  // ====== Limpeza do formulário ======
  $("#limpar").onclick = () => clearForm();

  // ====== Submit do formulário (criar/editar) ======
  form.onsubmit = (e)=>{
    e.preventDefault();

    // Monta o objeto da tarefa com dados do form
    const record = {
      id: id.value || uid(), // se id vazio, cria um novo
      title: titulo.value.trim(),
      assignee: resp.value.trim(),
      status: status.value,
      // se prazo informado, converte para ISO; caso contrário, vazio
      dueDate: prazo.value ? new Date(prazo.value).toISOString() : "",
      // createdAt preserva a data original caso esteja editando
      createdAt: id.value
        ? (tasks.find(t=>t.id===id.value)?.createdAt || new Date().toISOString())
        : new Date().toISOString()
    };

    // Validação simples: título é obrigatório
    if(!record.title){
      alert("Informe o título.");
      return;
    }

    // Decide se é edição (encontrou índice) ou criação (não encontrou)
    const ix = tasks.findIndex(t=>t.id===record.id);
    if(ix>=0) tasks[ix] = { ...tasks[ix], ...record }; // editar
    else tasks.unshift(record);                        // novo (adiciona no topo)

    // Persiste e atualiza UI
    save();
    clearForm();
    render();
  };

  // ====== Preenche formulário ao editar ======
  function fillForm(t){
    id.value      = t.id;
    titulo.value  = t.title;
    resp.value    = t.assignee || "";
    status.value  = t.status;
    prazo.value   = t.dueDate ? t.dueDate.slice(0,10) : ""; // ISO -> yyyy-mm-dd
    titulo.focus();
  }

  // ====== Limpa e reseta o formulário ======
  function clearForm(){
    id.value = "";
    form.reset(); // limpa campos visuais
  }

  // ====== Renderização principal ======
  function render(){
    // 1) Aplica filtro de status
    let list = tasks.filter(t => filter==="todas" ? true : t.status===filter);

    // 2) Aplica busca por texto (título + responsável)
    if(query) list = list.filter(t => (t.title+" "+t.assignee).toLowerCase().includes(query));

    // 3) Ordena por prazo (itens sem prazo vão para o fim)
    list.sort((a,b)=>(a.dueDate||"9999").localeCompare(b.dueDate||"9999"));

    // 4) Monta a tabela
    tbody.innerHTML = ""; // limpa conteúdo anterior
    if(list.length===0){
      // Caso vazio, mostra mensagem e esconde a tabela
      empty.style.display = "block";
      tableWrap.style.display = "none";
    } else {
      empty.style.display = "none";
      tableWrap.style.display = "block";

      list.forEach(t=>{
        const tr = document.createElement("tr");
        // Cada linha traz 3 ações:
        // - Editar: preenche o formulário com os dados
        // - Concluir/Reabrir: alterna status entre concluída e pendente
        // - Excluir: remove a tarefa da lista
        tr.innerHTML = `
          <td><div style="font-weight:700">${esc(t.title)}</div></td>
          <td><span class="status ${cls(t.status)}">${lbl(t.status)}</span></td>
          <td>${esc(t.assignee||"—")}</td>
          <td>${t.dueDate ? fmt(t.dueDate) : "—"}</td>
          <td>
            <div class="actions">
              <button class="btn-sm" data-act="edit">Editar</button>
              <button class="btn-sm" data-act="done">${t.status==="concluida"?"Reabrir":"Concluir"}</button>
              <button class="btn-sm btn-danger" data-act="del">Excluir</button>
            </div>
          </td>
        `;

        // Wire-up dos botões de ação:
        tr.querySelector('[data-act="edit"]').onclick = ()=> fillForm(t);

        tr.querySelector('[data-act="done"]').onclick = ()=>{
          t.status = t.status==="concluida" ? "pendente" : "concluida";
          save(); render();
        };

        tr.querySelector('[data-act="del"]').onclick = ()=>{
          if(confirm("Excluir a tarefa?")){
            tasks = tasks.filter(x=>x.id!==t.id);
            save(); render();
          }
        };

        tbody.appendChild(tr);
      });
    }

    // 5) Atualiza os KPIs com base em TODAS as tarefas (não só a lista filtrada)
    const total = tasks.length;
    const done  = tasks.filter(t=>t.status==="concluida").length;
    const doing = tasks.filter(t=>t.status==="em_andamento").length;
    const late  = tasks.filter(t=>{
      if(t.status==="concluida" || !t.dueDate) return false;
      // compara apenas a data (ignorando hora)
      const d=new Date(t.dueDate), hoje=new Date();
      d.setHours(0,0,0,0); hoje.setHours(0,0,0,0);
      return d < hoje;
    }).length;

    // Preenche os números na tela
    kTotal.textContent = total;
    kDone.textContent  = done;
    kDoing.textContent = doing;
    kLate.textContent  = late;
  }

  // ====== Helpers visuais e utilitários ======

  // Converte código de status para rótulo legível
  function lbl(s){ return s==="pendente"?"Pendente":s==="em_andamento"?"Em Andamento":"Concluída"; }

  // Mapeia status para classe CSS do badge
  function cls(s){ return s==="pendente"?"s-pendente":s==="em_andamento"?"s-em_andamento":"s-concluida"; }

  // Formata ISO-date em dd/mm/aaaa
  function fmt(iso){
    const d=new Date(iso);
    const dd=String(d.getDate()).padStart(2,'0');
    const mm=String(d.getMonth()+1).padStart(2,'0');
    return `${dd}/${mm}/${d.getFullYear()}`;
  }

  // Gera id simples (suficiente para app local)
  function uid(){ return Math.random().toString(36).slice(2,9); }

  // Salva estado no localStorage
  function save(){ localStorage.setItem(KEY, JSON.stringify(tasks)); }

  // Lê estado do localStorage (ou retorna array vazio)
  function load(){
    try{ return JSON.parse(localStorage.getItem(KEY) || "[]"); }
    catch { return []; }
  }

  // Escapa caracteres especiais para evitar quebras no HTML
  function esc(s){
    return (s||"").replace(/[&<>"']/g, m=>({
      "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"
    }[m]));
  }
})();
