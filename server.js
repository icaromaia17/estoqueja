// Carrega as variaveis do arquivo .env para dentro de process.env
require('dotenv').config();

// Importa o Express, o framework que cria o servidor e as rotas HTTP
const express = require('express');
// Importa o CORS, que permite o navegador chamar a API mesmo de outra origem
const cors = require('cors');
// Importa a funcao que cria o cliente de conexao com o Supabase
const { createClient } = require('@supabase/supabase-js');
// Importa o modulo path, usado para montar caminhos de pastas
const path = require('path');

// Le a URL do projeto Supabase definida no .env
const SUPABASE_URL = process.env.SUPABASE_URL;
// Le a chave de servico do Supabase definida no .env (nunca vai para o GitHub)
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

// Se faltar alguma das variaveis, avisa o erro no terminal
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Faltam SUPABASE_URL e/ou SUPABASE_SERVICE_KEY no arquivo .env');
  // Encerra o programa com codigo de erro, pois a API nao funciona sem o banco
  process.exit(1);
}

// Cria o cliente que usaremos em todas as rotas para falar com o banco
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Cria a aplicacao Express
const app = express();
// Define a porta: a da hospedagem (Render) ou 3000 no computador local
const PORT = process.env.PORT || 3000;

// Libera o acesso de outras origens a API
app.use(cors());
// Permite ler o corpo (body) das requisicoes em formato JSON
app.use(express.json());
// Serve os arquivos da interface (HTML, CSS, JS) que ficam na pasta public
app.use(express.static(path.join(__dirname, 'public')));

// Rota de verificacao: confirma que o servidor esta no ar
app.get('/health', (req, res) => {
  // Responde 200 (OK) com um JSON simples
  res.status(200).json({ status: 'ok' });
});

// ---------------------------------------------------------------
// FUNCOES AUXILIARES
// ---------------------------------------------------------------

// Envolve uma rota async: se der erro inesperado, manda para o tratador de erros (500)
const rota = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Converte o :id da URL em numero inteiro positivo (ou null se for invalido)
function lerId(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Converte um valor do body em numero (devolve NaN se vier vazio ou invalido)
function numero(valor) {
  if (valor === undefined || valor === null || valor === '') return NaN;
  return Number(valor);
}

// Traduz os erros do banco para o status HTTP correto
function erroBanco(res, error) {
  // 23505 = valor duplicado em coluna unica (ex.: nome de categoria repetido)
  if (error.code === '23505') return res.status(409).json({ erro: 'Ja existe um registro com esse valor' });
  // 23503 = violacao de chave estrangeira (ex.: excluir categoria que tem produtos)
  if (error.code === '23503') return res.status(409).json({ erro: 'Registro vinculado a outros dados, nao pode ser removido' });
  // 23514 = violacao de CHECK (ex.: quantidade negativa)
  if (error.code === '23514') return res.status(400).json({ erro: 'Valor invalido para o banco de dados' });
  // Qualquer outro erro do banco e erro interno
  return res.status(500).json({ erro: error.message });
}

// Valida o body de categoria; devolve { erro } ou { dados }
function validarCategoria(body) {
  if (typeof body.nome !== 'string' || body.nome.trim() === '') return { erro: 'O campo nome e obrigatorio' };
  if (body.descricao !== undefined && body.descricao !== null && typeof body.descricao !== 'string') return { erro: 'O campo descricao deve ser texto' };
  return { dados: { nome: body.nome.trim(), descricao: body.descricao ? body.descricao.trim() : null } };
}

// Valida o body de produto; devolve { erro } ou { dados }
function validarProduto(body) {
  if (typeof body.nome !== 'string' || body.nome.trim() === '') return { erro: 'O campo nome e obrigatorio' };
  const categoriaId = lerId(body.categoria_id);
  if (!categoriaId) return { erro: 'O campo categoria_id e obrigatorio e deve ser um numero valido' };
  const preco = numero(body.preco);
  if (Number.isNaN(preco)) return { erro: 'O campo preco e obrigatorio e deve ser numerico' };
  if (preco < 0) return { erro: 'O preco nao pode ser negativo' };
  // quantidade e estoque_minimo sao opcionais (padrao 0)
  const quantidade = body.quantidade === undefined ? 0 : numero(body.quantidade);
  if (!Number.isInteger(quantidade)) return { erro: 'A quantidade deve ser um numero inteiro' };
  if (quantidade < 0) return { erro: 'A quantidade nao pode ser negativa' };
  const minimo = body.estoque_minimo === undefined ? 0 : numero(body.estoque_minimo);
  if (!Number.isInteger(minimo)) return { erro: 'O estoque_minimo deve ser um numero inteiro' };
  if (minimo < 0) return { erro: 'O estoque_minimo nao pode ser negativo' };
  return { dados: { nome: body.nome.trim(), categoria_id: categoriaId, preco, quantidade, estoque_minimo: minimo } };
}

// Deixa o produto "plano": traz o nome da categoria junto e indica se esta com estoque baixo
function formatarProduto(p) {
  const { categorias, ...resto } = p;
  return {
    ...resto,
    categoria_nome: categorias ? categorias.nome : null,
    estoque_baixo: p.quantidade <= p.estoque_minimo
  };
}

// Busca um produto pelo id (com nome da categoria). Devolve { data, error }
function buscarProduto(id) {
  return supabase.from('produtos').select('*, categorias(nome)').eq('id', id).maybeSingle();
}

// ---------------------------------------------------------------
// CATEGORIAS
// ---------------------------------------------------------------

// GET /api/categorias -> lista todas as categorias
app.get('/api/categorias', rota(async (req, res) => {
  const { data, error } = await supabase.from('categorias').select('*').order('nome');
  if (error) return erroBanco(res, error);
  return res.status(200).json(data);
}));

// GET /api/categorias/:id -> busca uma categoria pelo id
app.get('/api/categorias/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { data, error } = await supabase.from('categorias').select('*').eq('id', id).maybeSingle();
  if (error) return erroBanco(res, error);
  // maybeSingle devolve null quando nao encontra nada -> 404
  if (!data) return res.status(404).json({ erro: 'Categoria nao encontrada' });
  return res.status(200).json(data);
}));

// POST /api/categorias -> cria uma categoria (201); nome repetido -> 409
app.post('/api/categorias', rota(async (req, res) => {
  const { erro, dados } = validarCategoria(req.body || {});
  if (erro) return res.status(400).json({ erro });
  const { data, error } = await supabase.from('categorias').insert(dados).select().single();
  if (error) return erroBanco(res, error);
  return res.status(201).json(data);
}));

// PUT /api/categorias/:id -> atualiza uma categoria
app.put('/api/categorias/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { erro, dados } = validarCategoria(req.body || {});
  if (erro) return res.status(400).json({ erro });
  const { data, error } = await supabase.from('categorias').update(dados).eq('id', id).select().maybeSingle();
  if (error) return erroBanco(res, error);
  if (!data) return res.status(404).json({ erro: 'Categoria nao encontrada' });
  return res.status(200).json(data);
}));

// DELETE /api/categorias/:id -> remove; se tiver produtos o banco bloqueia (RESTRICT) -> 409
app.delete('/api/categorias/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { data, error } = await supabase.from('categorias').delete().eq('id', id).select();
  if (error) {
    if (error.code === '23503') return res.status(409).json({ erro: 'Nao e possivel excluir: a categoria possui produtos' });
    return erroBanco(res, error);
  }
  // Nenhuma linha apagada significa que o id nao existe
  if (data.length === 0) return res.status(404).json({ erro: 'Categoria nao encontrada' });
  return res.status(204).send();
}));

// ---------------------------------------------------------------
// PRODUTOS
// ---------------------------------------------------------------

// GET /api/produtos -> lista produtos. Filtros por query string (todos opcionais):
//   ?estoqueBaixo=true  -> so produtos com quantidade <= estoque minimo
//   ?categoria=ID       -> so produtos da categoria
//   ?busca=texto        -> nome contendo o texto
app.get('/api/produtos', rota(async (req, res) => {
  let consulta = supabase.from('produtos').select('*, categorias(nome)').order('nome');
  if (req.query.categoria !== undefined) {
    const cat = lerId(req.query.categoria);
    if (!cat) return res.status(400).json({ erro: 'Parametro categoria invalido' });
    consulta = consulta.eq('categoria_id', cat);
  }
  if (req.query.busca) consulta = consulta.ilike('nome', `%${req.query.busca}%`);
  const { data, error } = await consulta;
  if (error) return erroBanco(res, error);
  let lista = data.map(formatarProduto);
  // O banco nao compara duas colunas pelo cliente JS, entao filtramos aqui
  if (req.query.estoqueBaixo === 'true') lista = lista.filter((p) => p.estoque_baixo);
  return res.status(200).json(lista);
}));

// GET /api/produtos/:id/movimentacoes -> historico de movimentacoes de um produto
// (declarada antes de /api/produtos/:id apenas por organizacao; nao ha conflito)
app.get('/api/produtos/:id/movimentacoes', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { data: produto, error: erroProduto } = await buscarProduto(id);
  if (erroProduto) return erroBanco(res, erroProduto);
  if (!produto) return res.status(404).json({ erro: 'Produto nao encontrado' });
  const { data, error } = await supabase.from('movimentacoes').select('*').eq('produto_id', id).order('data_movimentacao', { ascending: false });
  if (error) return erroBanco(res, error);
  return res.status(200).json(data);
}));

// GET /api/produtos/:id -> busca um produto pelo id
app.get('/api/produtos/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { data, error } = await buscarProduto(id);
  if (error) return erroBanco(res, error);
  if (!data) return res.status(404).json({ erro: 'Produto nao encontrado' });
  return res.status(200).json(formatarProduto(data));
}));

// Confere se a categoria existe (usado ao criar/editar produto). Devolve true/false
async function categoriaExiste(id) {
  const { data } = await supabase.from('categorias').select('id').eq('id', id).maybeSingle();
  return Boolean(data);
}

// POST /api/produtos -> cria um produto (201)
app.post('/api/produtos', rota(async (req, res) => {
  const { erro, dados } = validarProduto(req.body || {});
  if (erro) return res.status(400).json({ erro });
  if (!(await categoriaExiste(dados.categoria_id))) return res.status(400).json({ erro: 'categoria_id nao existe' });
  const { data, error } = await supabase.from('produtos').insert(dados).select('*, categorias(nome)').single();
  if (error) return erroBanco(res, error);
  return res.status(201).json(formatarProduto(data));
}));

// PUT /api/produtos/:id -> atualiza um produto
app.put('/api/produtos/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { erro, dados } = validarProduto(req.body || {});
  if (erro) return res.status(400).json({ erro });
  if (!(await categoriaExiste(dados.categoria_id))) return res.status(400).json({ erro: 'categoria_id nao existe' });
  const { data, error } = await supabase.from('produtos').update(dados).eq('id', id).select('*, categorias(nome)').maybeSingle();
  if (error) return erroBanco(res, error);
  if (!data) return res.status(404).json({ erro: 'Produto nao encontrado' });
  return res.status(200).json(formatarProduto(data));
}));

// DELETE /api/produtos/:id -> remove; produto com movimentacoes e bloqueado pelo banco -> 409
app.delete('/api/produtos/:id', rota(async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Id invalido' });
  const { data, error } = await supabase.from('produtos').delete().eq('id', id).select();
  if (error) {
    if (error.code === '23503') return res.status(409).json({ erro: 'Nao e possivel excluir: o produto possui movimentacoes' });
    return erroBanco(res, error);
  }
  if (data.length === 0) return res.status(404).json({ erro: 'Produto nao encontrado' });
  return res.status(204).send();
}));

// ---------------------------------------------------------------
// MOVIMENTACOES
// ---------------------------------------------------------------

// GET /api/movimentacoes -> lista (mais recentes primeiro). Filtros opcionais:
//   ?tipo=entrada|saida   ?produtoId=ID
app.get('/api/movimentacoes', rota(async (req, res) => {
  let consulta = supabase.from('movimentacoes').select('*, produtos(nome)').order('data_movimentacao', { ascending: false });
  if (req.query.tipo !== undefined) {
    if (!['entrada', 'saida'].includes(req.query.tipo)) return res.status(400).json({ erro: "tipo deve ser 'entrada' ou 'saida'" });
    consulta = consulta.eq('tipo', req.query.tipo);
  }
  if (req.query.produtoId !== undefined) {
    const pid = lerId(req.query.produtoId);
    if (!pid) return res.status(400).json({ erro: 'Parametro produtoId invalido' });
    consulta = consulta.eq('produto_id', pid);
  }
  const { data, error } = await consulta;
  if (error) return erroBanco(res, error);
  const lista = data.map(({ produtos, ...m }) => ({ ...m, produto_nome: produtos ? produtos.nome : null }));
  return res.status(200).json(lista);
}));

// POST /api/movimentacoes -> registra entrada/saida e atualiza a quantidade do produto
// Passos: valida -> busca produto -> calcula nova quantidade -> atualiza produto -> grava movimentacao
app.post('/api/movimentacoes', rota(async (req, res) => {
  const body = req.body || {};
  const produtoId = lerId(body.produto_id);
  if (!produtoId) return res.status(400).json({ erro: 'O campo produto_id e obrigatorio e deve ser um numero valido' });
  if (!['entrada', 'saida'].includes(body.tipo)) return res.status(400).json({ erro: "O campo tipo deve ser 'entrada' ou 'saida'" });
  const qtd = numero(body.quantidade);
  if (!Number.isInteger(qtd) || qtd <= 0) return res.status(400).json({ erro: 'A quantidade deve ser um inteiro maior que zero' });

  const { data: produto, error: erroProduto } = await buscarProduto(produtoId);
  if (erroProduto) return erroBanco(res, erroProduto);
  if (!produto) return res.status(404).json({ erro: 'Produto nao encontrado' });

  // Regra de negocio: saida nao pode deixar o estoque negativo
  const novaQuantidade = body.tipo === 'entrada' ? produto.quantidade + qtd : produto.quantidade - qtd;
  if (novaQuantidade < 0) {
    return res.status(400).json({ erro: `Estoque insuficiente: disponivel ${produto.quantidade}, solicitado ${qtd}` });
  }

  // Atualiza a quantidade SO se ela ainda for a que lemos (evita duas saidas ao mesmo tempo
  // gerarem estoque errado). Se mudou no meio do caminho, nenhuma linha e atualizada.
  const { data: atualizado, error: erroUpdate } = await supabase
    .from('produtos').update({ quantidade: novaQuantidade })
    .eq('id', produtoId).eq('quantidade', produto.quantidade).select('*, categorias(nome)');
  if (erroUpdate) return erroBanco(res, erroUpdate);
  if (atualizado.length === 0) return res.status(409).json({ erro: 'O estoque foi alterado por outra operacao. Tente novamente.' });

  // Grava o registro da movimentacao
  const { data: mov, error: erroMov } = await supabase
    .from('movimentacoes').insert({ produto_id: produtoId, tipo: body.tipo, quantidade: qtd }).select().single();
  if (erroMov) {
    // Desfaz a alteracao de estoque para nao ficar inconsistente
    await supabase.from('produtos').update({ quantidade: produto.quantidade }).eq('id', produtoId);
    return erroBanco(res, erroMov);
  }
  return res.status(201).json({ movimentacao: mov, produto: formatarProduto(atualizado[0]) });
}));

// Qualquer rota /api que nao existe cai aqui e responde 404
app.use('/api', (req, res) => {
  res.status(404).json({ erro: 'Rota nao encontrada' });
});

// Tratador de erros: recebe erros nao previstos das rotas
app.use((err, req, res, next) => {
  // Se o JSON enviado estiver mal formado, responde 400
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON invalido no corpo da requisicao' });
  }
  // Mostra o erro no terminal para facilitar a correcao
  console.error(err);
  // Para qualquer outro erro, responde 500
  return res.status(500).json({ erro: 'Erro interno do servidor' });
});

// Inicia o servidor e fica escutando na porta definida
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
