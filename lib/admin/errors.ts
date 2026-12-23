export class AdminError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function checkDb(error: { code?: string; message?: string } | null) {
  if (!error) return;
  if (error.code === '42501') throw new AdminError('Você não tem permissão para esta operação.', 403);
  if (error.code === '23505') throw new AdminError('Já existe um registro com este slug, SKU ou posição. Escolha outro.');
  if (error.code === '23503') throw new AdminError('O vínculo informado não pertence à empresa ou está em uso.');
  if (error.code === '23514') throw new AdminError('Dados inválidos ou saldo insuficiente. O físico deve cobrir o reservado.');
  throw new AdminError('Não foi possível concluir a operação no banco. Tente novamente.', 503);
}
