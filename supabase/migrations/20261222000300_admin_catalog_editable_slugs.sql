begin;
-- Edição de slugs de negócio pelo painel. IDs e vínculos de empresa continuam imutáveis.
-- RLS limita a owner/manager de escopo empresarial; vitrines locais não usam estes slugs.
grant update(slug) on public.products,public.categories,public.collections to authenticated;
commit;
