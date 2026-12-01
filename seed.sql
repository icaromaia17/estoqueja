insert into categorias (nome, descricao) values
  ('Bebidas', 'Refrigerantes, sucos e águas'),
  ('Mercearia', 'Alimentos não perecíveis'),
  ('Higiene', 'Produtos de higiene pessoal'),
  ('Limpeza', 'Produtos de limpeza doméstica')
on conflict (nome) do nothing;

insert into produtos (nome, categoria_id, preco, quantidade, estoque_minimo)
select v.nome, c.id, v.preco, v.quantidade, v.estoque_minimo
from (values
  ('Refrigerante 2L',    'Bebidas',   9.50, 24, 10),
  ('Suco de Laranja 1L', 'Bebidas',   6.90,  4,  8),
  ('Arroz 5kg',          'Mercearia', 28.90, 30, 10),
  ('Feijão 1kg',         'Mercearia', 8.49,  6, 10),
  ('Sabonete',           'Higiene',   2.50, 60, 20),
  ('Detergente 500ml',   'Limpeza',   2.99,  0,  5)
) as v(nome, categoria, preco, quantidade, estoque_minimo)
join categorias c on c.nome = v.categoria;

insert into movimentacoes (produto_id, tipo, quantidade)
select p.id, m.tipo, m.quantidade
from (values
  ('Refrigerante 2L',    'entrada', 40),
  ('Refrigerante 2L',    'saida',   16),
  ('Suco de Laranja 1L', 'entrada', 20),
  ('Suco de Laranja 1L', 'saida',   16),
  ('Arroz 5kg',          'entrada', 50),
  ('Arroz 5kg',          'saida',   20),
  ('Feijão 1kg',         'entrada', 30),
  ('Feijão 1kg',         'saida',   24),
  ('Sabonete',           'entrada', 80),
  ('Sabonete',           'saida',   20),
  ('Detergente 500ml',   'entrada', 25),
  ('Detergente 500ml',   'saida',   25)
) as m(nome, tipo, quantidade)
join produtos p on p.nome = m.nome;
