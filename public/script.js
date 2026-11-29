const $ = (id) => document.getElementById(id);
function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
const dinheiro = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const modalProduto = new bootstrap.Modal($('modal-produto'));

function avisar(msg, erro) {
  const a = $('aviso');
  $('aviso-texto').textContent = msg;
  a.classList.toggle('text-bg-danger', Boolean(erro));
  a.classList.toggle('text-bg-success', !erro);
  bootstrap.Toast.getOrCreateInstance(a, { delay: 4000 }).show();
}

async function api(url, metodo = 'GET', corpo) {
  const resp = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  if (resp.status === 204) return null;
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(dados.erro || 'Erro inesperado');
  return dados;
}
async function tentar(acao) { try { await acao(); } catch (e) { avisar(e.message, true); } }

let categorias = [];

document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabbar button').forEach((x) => {
    x.classList.toggle('active', x === b);
    x.setAttribute('aria-current', x === b);
  });
  ['produtos', 'mov', 'cat'].forEach((v) => { $('view-' + v).hidden = v !== b.dataset.view; });
  if (b.dataset.view === 'mov') tentar(carregarMovimentacoes);
}));

async function carregarCategorias() {
  categorias = await api('/api/categorias');
  const filtro = $('filtro-categoria'), pCat = $('p-categoria');
  filtro.replaceChildren(new Option('Todas as categorias', ''));
  pCat.replaceChildren();
  categorias.forEach((c) => { filtro.add(new Option(c.nome, c.id)); pCat.add(new Option(c.nome, c.id)); });
  const lista = $('lista-cat'); lista.replaceChildren();
  if (!categorias.length) lista.append(el('div', 'col-12 text-body-secondary py-3', 'Nenhuma categoria. Cadastre a primeira acima.'));
  categorias.forEach((c) => {
    const col = el('div', 'col-12 col-md-6');
    const card = el('div', 'card item-card h-100');
    const corpo = el('div', 'card-body');
    corpo.append(el('h3', 'h6 mb-1', c.nome), el('p', 'text-body-secondary small mb-3', c.descricao || 'Sem descrição'));
    const ac = el('div', 'd-flex gap-2');
    const ed = el('button', 'btn btn-outline-primary flex-fill', 'Editar'); ed.onclick = () => editarCategoria(c);
    const ex = el('button', 'btn btn-outline-danger flex-fill', 'Excluir');
    ex.onclick = () => tentar(async () => {
      if (!confirm(`Excluir a categoria "${c.nome}"?`)) return;
      await api('/api/categorias/' + c.id, 'DELETE');
      avisar('Categoria excluída'); await carregarCategorias();
    });
    ac.append(ed, ex); corpo.append(ac); card.append(corpo); col.append(card); lista.append(col);
  });
}
function editarCategoria(c) {
  $('cat-id').value = c.id; $('cat-nome').value = c.nome; $('cat-desc').value = c.descricao || '';
  $('cat-salvar').textContent = 'Salvar alterações'; $('cat-cancelar').hidden = false; $('cat-nome').focus();
}
function limparFormCategoria() {
  $('form-cat').reset(); $('cat-id').value = '';
  $('cat-salvar').textContent = 'Adicionar categoria'; $('cat-cancelar').hidden = true;
}
$('cat-cancelar').onclick = limparFormCategoria;
$('form-cat').addEventListener('submit', (ev) => {
  ev.preventDefault();
  tentar(async () => {
    const id = $('cat-id').value;
    const corpo = { nome: $('cat-nome').value, descricao: $('cat-desc').value };
    await api(id ? '/api/categorias/' + id : '/api/categorias', id ? 'PUT' : 'POST', corpo);
    avisar(id ? 'Categoria atualizada' : 'Categoria criada');
    limparFormCategoria(); await carregarCategorias();
  });
});

async function carregarProdutos() {
  const q = new URLSearchParams();
  if ($('busca').value.trim()) q.set('busca', $('busca').value.trim());
  if ($('filtro-categoria').value) q.set('categoria', $('filtro-categoria').value);
  if ($('so-baixo').checked) q.set('estoqueBaixo', 'true');
  const produtos = await api('/api/produtos?' + q);
  const lista = $('lista-produtos'); lista.replaceChildren();
  if (!produtos.length) lista.append(el('div', 'col-12 text-body-secondary py-3', 'Nenhum produto encontrado.'));
  produtos.forEach((p) => {
    const col = el('div', 'col-12 col-md-6');
    const card = el('div', 'card item-card h-100' + (p.estoque_baixo ? ' baixo' : ''));
    const corpo = el('div', 'card-body');
    const topo = el('div', 'd-flex justify-content-between align-items-start gap-2');
    const nome = el('h3', 'h6 mb-0', p.nome);
    if (p.estoque_baixo) nome.append(' ', el('span', 'badge text-bg-danger ms-1', 'Estoque baixo'));
    topo.append(nome, el('span', 'fs-3 fw-bold lh-1', String(p.quantidade)));
    const meta = el('p', 'text-body-secondary small mt-1 mb-3', `${p.categoria_nome} · ${dinheiro(p.preco)} · mínimo ${p.estoque_minimo}`);
    const ac = el('div', 'd-flex gap-2');
    const ed = el('button', 'btn btn-outline-primary flex-fill', 'Editar'); ed.onclick = () => abrirFormProduto(p);
    const ex = el('button', 'btn btn-outline-danger flex-fill', 'Excluir');
    ex.onclick = () => tentar(async () => {
      if (!confirm(`Excluir o produto "${p.nome}"?`)) return;
      await api('/api/produtos/' + p.id, 'DELETE');
      avisar('Produto excluído'); await carregarProdutos();
    });
    ac.append(ed, ex); corpo.append(topo, meta, ac); card.append(corpo); col.append(card); lista.append(col);
  });
}
function abrirFormProduto(p) {
  if (!categorias.length) return avisar('Cadastre uma categoria antes de criar produtos', true);
  $('form-produto').reset();
  $('dlg-titulo').textContent = p ? 'Editar produto' : 'Novo produto';
  $('p-id').value = p ? p.id : '';
  if (p) {
    $('p-nome').value = p.nome; $('p-categoria').value = p.categoria_id; $('p-preco').value = p.preco;
    $('p-qtd').value = p.quantidade; $('p-min').value = p.estoque_minimo;
  }
  modalProduto.show();
}
$('novo-produto').onclick = () => abrirFormProduto(null);
$('form-produto').addEventListener('submit', (ev) => {
  ev.preventDefault();
  tentar(async () => {
    const id = $('p-id').value;
    const corpo = {
      nome: $('p-nome').value, categoria_id: Number($('p-categoria').value), preco: Number($('p-preco').value),
      quantidade: Number($('p-qtd').value), estoque_minimo: Number($('p-min').value)
    };
    await api(id ? '/api/produtos/' + id : '/api/produtos', id ? 'PUT' : 'POST', corpo);
    modalProduto.hide();
    avisar(id ? 'Produto atualizado' : 'Produto cadastrado'); await carregarProdutos();
  });
});
['busca', 'filtro-categoria', 'so-baixo'].forEach((id) => $(id).addEventListener('input', () => tentar(carregarProdutos)));

async function carregarMovimentacoes() {
  const todos = await api('/api/produtos');
  const sel = $('mov-produto'), atual = sel.value;
  sel.replaceChildren();
  todos.forEach((p) => sel.add(new Option(`${p.nome} (em estoque: ${p.quantidade})`, p.id)));
  if (atual) sel.value = atual;
  const movs = await api('/api/movimentacoes');
  const ul = $('lista-mov'); ul.replaceChildren();
  if (!movs.length) ul.append(el('li', 'list-group-item text-body-secondary', 'Nenhuma movimentação registrada ainda.'));
  movs.slice(0, 30).forEach((m) => {
    const li = el('li', 'list-group-item');
    const topo = el('div', 'd-flex justify-content-between align-items-baseline');
    const entrada = m.tipo === 'entrada';
    topo.append(el('strong', '', m.produto_nome), el('span', 'fw-semibold ' + (entrada ? 'text-success' : 'text-danger'), `${entrada ? '+' : '-'}${m.quantidade}`));
    li.append(topo, el('small', 'text-body-secondary', `${entrada ? 'Entrada' : 'Saída'} em ${new Date(m.data_movimentacao).toLocaleString('pt-BR')}`));
    ul.append(li);
  });
}
$('form-mov').addEventListener('submit', (ev) => {
  ev.preventDefault();
  tentar(async () => {
    const r = await api('/api/movimentacoes', 'POST', {
      produto_id: Number($('mov-produto').value), tipo: $('mov-tipo').value, quantidade: Number($('mov-qtd').value)
    });
    $('mov-qtd').value = '';
    avisar(`Registrado! ${r.produto.nome} agora tem ${r.produto.quantidade} em estoque`);
    await Promise.all([carregarProdutos(), carregarMovimentacoes()]);
  });
});

tentar(async () => { await carregarCategorias(); await carregarProdutos(); });
