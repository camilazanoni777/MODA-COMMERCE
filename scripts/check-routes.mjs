import assert from "node:assert/strict";

// Executar com o servidor local ligado. Não interage com dados do navegador.
const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const routes = [
  ["/", 200, "Moda Commerce"],
  ["/loja/casa-lume", 200, "Leveza para habitar o dia."],
  ["/loja/linha-violeta", 200, "Seu ritmo. Suas regras."],
  ["/loja/casa-lume/catalogo", 200, "Vestido Aurora"],
  ["/loja/linha-violeta/catalogo", 200, "Top Órbita"],
  ["/loja/casa-lume/produto/vestido-aurora", 200, "Vestido Aurora"],
  ["/loja/casa-lume/produto/camisa-brisa", 200, "Camisa Brisa"],
  ["/loja/casa-lume/produto/calca-horizonte", 200, "Calça Horizonte"],
  ["/loja/linha-violeta/produto/top-orbita", 200, "Top Órbita"],
  ["/loja/linha-violeta/produto/saia-pulso", 200, "Saia Pulso"],
  ["/loja/linha-violeta/produto/jaqueta-vertice", 200, "Jaqueta Vértice"],
  ["/loja/casa-lume/sacola", 200, "Modo demonstração"],
  ["/loja/linha-violeta/sacola", 200, "Modo demonstração"],
  ["/loja/inexistente", 404, "Não encontramos esta página."],
  ["/loja/casa-lume/produto/inexistente", 404, "Não encontramos esta página."],
  ["/loja/casa-lume/produto/top-orbita", 404, "Não encontramos esta página."],
  ["/loja/linha-violeta/produto/vestido-aurora", 404, "Não encontramos esta página."],
];
for (const [route, status, content] of routes) {
  const response = await fetch(new URL(route, base));
  assert.equal(response.status, status, `${route}: status inesperado`);
  assert.ok((await response.text()).includes(content), `${route}: conteúdo esperado ausente`);
  console.log(`${status} ${route}`);
}
for (const slug of ["aurora", "brisa", "horizonte", "orbita", "pulso", "vertice"]) {
  for (const suffix of ["", "-detail"]) {
    const path = `/illustrations/${slug}${suffix}.svg`;
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get("content-type")?.includes("image/svg+xml"), path);
  }
}
console.log("17 rotas e 12 ilustrações verificadas.");
