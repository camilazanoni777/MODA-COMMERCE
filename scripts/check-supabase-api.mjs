// Teste exclusivamente local: cria duas identidades descartáveis e remove-as ao final.
// Chaves e senhas ficam apenas na memória deste processo; nunca são exibidas.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const status = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL("../node_modules/supabase/dist/supabase.js", import.meta.url)), "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
const base = status.API_URL;
assert.equal(base, "http://127.0.0.1:55321", "Teste permitido somente no Supabase local do Moda Commerce.");
const publicKey = status.ANON_KEY ?? status.PUBLISHABLE_KEY;
const adminKey = status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
assert.ok(publicKey && adminKey, "Chaves locais ausentes no status do CLI.");
const companyA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const companyB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const productA = "a4000000-0000-4000-8000-000000000001";
const productB = "b4000000-0000-4000-8000-000000000001";
const created = [];
let originalName;

function sql(command) {
  return execFileSync("docker", ["exec", "-i", "supabase_db_moda-commerce", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-At"], { input: command, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
}
async function request(path, { token, admin = false, method = "GET", body } = {}) {
  const key = admin ? adminKey : publicKey;
  const response = await fetch(`${base}${path}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
async function identity(company, role = 'manager', branchId) {
  const email = `api-${randomUUID()}@example.test`;
  const password = `${randomUUID()}Aa1!`;
  const result = await request("/auth/v1/admin/users", { admin: true, method: "POST", body: { email, password, email_confirm: true } });
  assert.equal(result.status, 200, "Criar identidade local de teste");
  const id = result.data.id;
  assert.match(id, /^[0-9a-f-]{36}$/);
  created.push(id);
  assert.ok(['manager','sales'].includes(role));
  sql(`insert into public.company_members(company_id,user_id,role,access_scope) values ('${company}','${id}','${role}','${branchId ? 'branches' : 'company'}');`);
  if (branchId) sql(`insert into public.member_branches(company_id,user_id,branch_id) values ('${company}','${id}','${branchId}');`);
  const login = await request("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } });
  assert.equal(login.status, 200, "Login real do Auth local");
  assert.ok(login.data.access_token, "JWT emitido pelo Auth");
  return login.data.access_token;
}
try {
  const tokenA = await identity(companyA);
  const tokenB = await identity(companyB);
  for (const [token, own, other] of [[tokenA, companyA, companyB], [tokenB, companyB, companyA]]) {
    const user = await request('/auth/v1/user', { token });
    assert.equal(user.status, 200);
    assert.equal(user.data.role, 'authenticated', 'RLS testada com JWT comum, sem service_role');
    const companies = await request("/rest/v1/companies?select=id", { token });
    assert.equal(companies.status, 200);
    assert.deepEqual(companies.data.map((row) => row.id), [own]);
    const hidden = await request(`/rest/v1/stock_balances?company_id=eq.${other}&select=physical`, { token });
    assert.equal(hidden.status, 200);
    assert.deepEqual(hidden.data, []);
  }
  console.log("Auth real: duas identidades autenticadas; RLS separa empresas e saldos via JWT.");
  const own = await request(`/rest/v1/products?id=eq.${productA}&select=name`, { token: tokenA });
  assert.equal(own.status, 200);
  originalName = own.data[0].name;
  const changed = await request(`/rest/v1/products?id=eq.${productA}`, { token: tokenA, method: "PATCH", body: { name: "Aurora — teste temporário da API" } });
  assert.equal(changed.status, 200);
  assert.equal(changed.data.length, 1);
  const blocked = await request(`/rest/v1/products?id=eq.${productB}`, { token: tokenA, method: "PATCH", body: { name: "Alteração não permitida" } });
  assert.equal(blocked.status, 200);
  assert.deepEqual(blocked.data, []);
  const stillB = await request(`/rest/v1/products?id=eq.${productB}&select=name`, { token: tokenB });
  assert.equal(stillB.data[0].name, "Top Órbita");
  console.log("API: A edita seu produto; UPDATE de produto B não afeta linhas.");
  const denied = await request("/rest/v1/rpc/record_stock_movement", { token: tokenA, method: "POST", body: {
    p_company_id: companyB, p_variant_id: "b5000000-0000-4000-8000-000000000001", p_stock_location_id: "b2000000-0000-4000-8000-000000000001",
    p_kind: "receipt", p_quantity_delta: 1, p_reason: "Teste de isolamento API", p_request_id: randomUUID(),
  } });
  assert.equal(denied.status, 403);
  assert.equal(denied.data.code, "42501");
  const before = await request(`/rest/v1/stock_balances?variant_id=eq.a5000000-0000-4000-8000-000000000001&select=physical,reserved,available`, { token: tokenA });
  assert.equal(before.status, 200);
  const failedRequestId = randomUUID();
  const negative = await request("/rest/v1/rpc/record_stock_movement", { token: tokenA, method: "POST", body: {
    p_company_id: companyA, p_variant_id: "a5000000-0000-4000-8000-000000000001", p_stock_location_id: "a2000000-0000-4000-8000-000000000001",
    p_kind: "adjustment", p_quantity_delta: -2147483647, p_reason: "Teste de saldo negativo API", p_request_id: failedRequestId,
  } });
  assert.equal(negative.status, 400);
  assert.equal(negative.data.code, "23514");
  const after = await request(`/rest/v1/stock_balances?variant_id=eq.a5000000-0000-4000-8000-000000000001&select=physical,reserved,available`, { token: tokenA });
  assert.equal(after.status, 200);
  assert.deepEqual(after.data, before.data, 'Ajuste rejeitado preserva saldo');
  const incomplete = await request(`/rest/v1/stock_movements?request_id=eq.${failedRequestId}&select=id`, { token: tokenA });
  assert.equal(incomplete.status, 200);
  assert.deepEqual(incomplete.data, [], 'Ajuste rejeitado nao deixa historico incompleto');
  const publicCatalog = await request("/rest/v1/storefront_products?select=name");
  assert.equal(publicCatalog.status, 200);
  assert.equal(publicCatalog.data.length, 6);
  const privateBalance = await request("/rest/v1/stock_balances?select=physical");
  assert.equal(privateBalance.status, 401);
  for (const table of ['company_members', 'cash_registers', 'stock_movements']) {
    const privateData = await request(`/rest/v1/${table}?select=*`);
    assert.equal(privateData.status, 401, `Visitante nao pode ler ${table}`);
  }
  const soldOut = await request('/rest/v1/storefront_variants?size=eq.G&product_slug=in.(vestido-aurora,top-orbita)&color=in.(Areia,Lilás)&select=store_slug,in_stock');
  assert.equal(soldOut.status, 200);
  assert.equal(soldOut.data.length, 2);
  assert.ok(soldOut.data.every((variant) => variant.in_stock === false));
  assert.deepEqual(soldOut.data.map((variant) => variant.store_slug).sort(), ['casa-lume', 'linha-violeta']);
  console.log("RPC: empresa alheia e saldo negativo bloqueados; visitante vê catálogo, sem saldo interno.");

  const branchManager = await identity(companyA, 'manager', 'a1000000-0000-4000-8000-000000000001');
  const cashier = await identity(companyA, 'sales', 'a1000000-0000-4000-8000-000000000001');
  for (const token of [branchManager, cashier]) {
    const branches = await request('/rest/v1/branches?select=code', { token });
    assert.equal(branches.status, 200);
    assert.deepEqual(branches.data.map((branch) => branch.code), ['CENTRO']);
    const north = await request('/rest/v1/stock_balances?stock_location_id=eq.a2000000-0000-4000-8000-000000000002&select=physical', { token });
    assert.equal(north.status, 200);
    assert.deepEqual(north.data, [], 'Filial Norte nao pode ser consultada por membro da Centro');
  }
  for (const [token, location] of [[branchManager, 'a2000000-0000-4000-8000-000000000002'], [cashier, 'a2000000-0000-4000-8000-000000000001']]) {
    const forbiddenMovement = await request('/rest/v1/rpc/record_stock_movement', { token, method: 'POST', body: {
      p_company_id: companyA, p_variant_id: 'a5000000-0000-4000-8000-000000000001', p_stock_location_id: location,
      p_kind: 'adjustment', p_quantity_delta: 1, p_reason: 'Teste escopo da filial', p_request_id: randomUUID(),
    } });
    assert.equal(forbiddenMovement.status, 403);
    assert.equal(forbiddenMovement.data.code, '42501');
  }
  for (const view of ['storefront_categories','storefront_collections','storefront_images']) {
    const projection = await request(`/rest/v1/${view}?select=*`);
    assert.equal(projection.status, 200, view);
    assert.ok(projection.data.length > 0, view);
  }
  console.log('Filiais: gerente Centro não acessa Norte; operador de caixa não faz ajuste administrativo. Catálogo normalizado público aprovado.');
} finally {
  if (originalName !== undefined) sql(`update public.products set name = '${originalName.replaceAll("'", "''")}' where id = '${productA}';`);
  for (const id of created) {
    sql(`delete from public.member_branches where user_id = '${id}';`);
    sql(`delete from public.company_members where user_id = '${id}';`);
    const removed = await request(`/auth/v1/admin/users/${id}`, { admin: true, method: "DELETE" });
    assert.equal(removed.status, 200, "Remover somente identidade descartável criada pelo teste");
  }
  console.log("Limpeza: produto restaurado e identidades temporárias removidas.");
}
