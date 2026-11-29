-- Script de criacao do banco (PostgreSQL / Supabase). Rodar no SQL Editor.

-- 1) CATEGORIAS (nao depende de ninguem, por isso vem primeiro)
create table categorias (
  id        bigint generated always as identity primary key,
  nome      text not null unique,
  descricao text
);

-- 2) PRODUTOS (depende de categorias)
create table produtos (
  id             bigint generated always as identity primary key,
  nome           text not null,
  categoria_id   bigint not null references categorias(id) on delete restrict,
  preco          numeric(10,2) not null check (preco >= 0),
  quantidade     integer not null default 0 check (quantidade >= 0),
  estoque_minimo integer not null default 0 check (estoque_minimo >= 0),
  criado_em      timestamptz not null default now()
);

-- 3) MOVIMENTACOES (depende de produtos)
create table movimentacoes (
  id                bigint generated always as identity primary key,
  produto_id        bigint not null references produtos(id) on delete restrict,
  tipo              text not null check (tipo in ('entrada', 'saida')),
  quantidade        integer not null check (quantidade > 0),
  data_movimentacao timestamptz not null default now()
);

create index idx_produtos_categoria on produtos(categoria_id);
create index idx_movimentacoes_produto on movimentacoes(produto_id);
