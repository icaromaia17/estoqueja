# EstoqueJa - Controle de Estoque

API REST em Node.js + Express com banco PostgreSQL no Supabase (nuvem) e interface web
(mobile first) que consome a propria API com fetch e DOM.
Projeto da disciplina Desenvolvimento de API's (OAT2 - Parte B), UNEX.

## Integrantes
- Enzo Cabral Lopes
- Ícaro Assis Oliveira Maia
- João de Oliveira Carneiro

## Descricao do projeto
Sistema para um pequeno comercio controlar produtos, categorias e as movimentacoes de
entrada e saida do estoque. Cada movimentacao atualiza a quantidade do produto, e uma
saida nao pode deixar o estoque negativo.

## Como instalar e executar
1. Instale o Node.js e rode `npm install`
2. Copie `.env.example` para `.env` e preencha `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`
3. Crie as tabelas no Supabase rodando o arquivo `banco.sql` no SQL Editor
4. Rode `npm start` e acesse http://localhost:3000

## Regras de negocio
- Cada movimentacao (entrada/saida) atualiza a quantidade do produto.
- Saida maior que o estoque disponivel -> 400.
- Preco, quantidade e estoque minimo nao podem ser negativos (400).
- Categoria com produtos e produto com movimentacoes nao podem ser excluidos (409).
- Produto com estoque baixo = quantidade **menor ou igual** ao estoque minimo.

## Estrutura
- `server.js` - API (Express + Supabase), com comentarios em cada instrucao
- `public/index.html`, `public/style.css` e `public/script.js` - interface mobile first (Bootstrap, fetch + DOM)
- `banco.sql` - criacao das tabelas | `docs/requests.http` - requisicoes de teste

## Endpoints
Erros devolvem JSON no formato `{ "erro": "mensagem" }`. Tabelas: `categorias`, `produtos`, `movimentacoes`.

| Metodo | Rota | Descricao | Exemplo de corpo | Exemplo de resposta |
|---|---|---|---|---|
| GET | /health | Verifica se o servidor esta no ar | - | 200 `{ "status": "ok" }` |
| GET | /api/categorias | Lista categorias | - | 200 `[ { "id": 1, "nome": "Bebidas", "descricao": null } ]` |
| GET | /api/categorias/:id | Busca categoria por id | - | 200 `{ "id": 1, "nome": "Bebidas", "descricao": null }`; 400 id invalido; 404 |
| POST | /api/categorias | Cria categoria | `{ "nome": "Bebidas", "descricao": "Sucos" }` | 201 `{ "id": 1, "nome": "Bebidas", "descricao": "Sucos" }`; 400 sem nome; 409 nome repetido |
| PUT | /api/categorias/:id | Atualiza categoria | `{ "nome": "Bebidas geladas" }` | 200 categoria atualizada; 400; 404; 409 |
| DELETE | /api/categorias/:id | Remove categoria | - | 204 sem corpo; 404; 409 se tiver produtos |
| GET | /api/produtos | Lista produtos. Query: `estoqueBaixo=true`, `categoria=ID`, `busca=texto` | - | 200 `[ { "id": 1, "nome": "Refrigerante 2L", "categoria_id": 1, "categoria_nome": "Bebidas", "preco": 9.5, "quantidade": 10, "estoque_minimo": 5, "estoque_baixo": false } ]` |
| GET | /api/produtos/:id | Busca produto por id | - | 200 produto (igual ao item acima); 400; 404 |
| POST | /api/produtos | Cria produto | `{ "nome": "Refrigerante 2L", "categoria_id": 1, "preco": 9.5, "quantidade": 10, "estoque_minimo": 5 }` | 201 produto criado; 400 (campo ausente, preco/quantidade negativos, categoria inexistente) |
| PUT | /api/produtos/:id | Atualiza produto | mesmo corpo do POST | 200 produto atualizado; 400; 404 |
| DELETE | /api/produtos/:id | Remove produto | - | 204 sem corpo; 404; 409 se tiver movimentacoes |
| GET | /api/produtos/:id/movimentacoes | Historico de movimentacoes do produto | - | 200 `[ { "id": 3, "produto_id": 1, "tipo": "saida", "quantidade": 3, "data_movimentacao": "2026-11-29T12:00:00Z" } ]`; 404 |
| GET | /api/movimentacoes | Lista movimentacoes (mais recentes primeiro). Query: `tipo=entrada\|saida`, `produtoId=ID` | - | 200 `[ { "id": 3, "produto_id": 1, "produto_nome": "Refrigerante 2L", "tipo": "saida", "quantidade": 3, "data_movimentacao": "..." } ]` |
| POST | /api/movimentacoes | Registra entrada/saida e atualiza o estoque | `{ "produto_id": 1, "tipo": "saida", "quantidade": 3 }` | 201 `{ "movimentacao": { ... }, "produto": { ... } }`; 400 (tipo/quantidade invalidos ou estoque insuficiente); 404 produto inexistente; 409 estoque alterado ao mesmo tempo |

Qualquer erro inesperado responde 500 `{ "erro": "Erro interno do servidor" }`; rota `/api/...` inexistente responde 404.

## Link publicado
Não publicado. O sistema foi executado localmente (http://localhost:3000), com o banco hospedado no Supabase.
