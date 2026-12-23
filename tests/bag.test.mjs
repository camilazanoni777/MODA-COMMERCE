import test from "node:test";
import assert from "node:assert/strict";
import { bagKey, readBag, subtotal } from "../lib/bag.ts";
import { getProduct, getProducts } from "../data/products.ts";

const lume = getProducts("casa-lume");
const violeta = getProducts("linha-violeta");
const item = (variantId, quantity = 1) => ({ productId: "lume-vestido", variantId, quantity });

test("sacolas usam chaves diferentes e mantêm variantes em linhas distintas", () => {
  assert.notEqual(bagKey("casa-lume"), bagKey("linha-violeta"));
  const raw = JSON.stringify([item("aurora-0-M", 2), item("aurora-1-P")]);
  const bag = readBag(raw, lume);
  assert.equal(bag.length, 2);
  assert.deepEqual(readBag(JSON.stringify(bag), lume), bag);
  assert.equal(subtotal(bag, lume), 86970);
  assert.deepEqual(readBag(raw, violeta), []);
});

test("subtotal da segunda marca é inteiro e independente", () => {
  const bag = readBag(JSON.stringify([
    { productId: "violeta-top", variantId: "orbita-0-P", quantity: 1 },
    { productId: "violeta-top", variantId: "orbita-1-M", quantity: 1 },
  ]), violeta);
  assert.equal(subtotal(bag, violeta), 25980);
  assert.ok(Number.isSafeInteger(subtotal(bag, violeta)));
  assert.equal(subtotal(bag.slice(0, 1), violeta), 12990);
});

test("variante esgotada, produto alheio e variante inválida são rejeitados", () => {
  assert.deepEqual(readBag(JSON.stringify([
    item("aurora-0-G"), item("orbita-0-P"),
    { productId: "violeta-top", variantId: "orbita-0-P", quantity: 1 },
  ]), lume), []);
});

test("quantidades inválidas são rejeitadas e estoque limita linhas duplicadas", () => {
  assert.deepEqual(readBag(JSON.stringify([
    item("aurora-0-M", -1), item("aurora-0-M", 0),
    item("aurora-0-M", 1.5), item("aurora-0-M", "2"),
  ]), lume), []);
  assert.deepEqual(readBag(JSON.stringify([item("aurora-0-M", 4), item("aurora-0-M", 4)]), lume), [item("aurora-0-M", 5)]);
});

test("armazenamento corrompido não quebra a sacola e preços externos não são usados", () => {
  for (const raw of [null, "não é JSON", "{}", "null", "[null,4,{}]"]) assert.deepEqual(readBag(raw, lume), []);
  const bag = readBag(JSON.stringify([{ ...item("aurora-0-M"), priceCents: 1 }]), lume);
  assert.equal(subtotal(bag, lume), 28990);
});

test("resolução de catálogo e produto respeita a loja inclusive slugs especiais", () => {
  assert.equal(getProduct("casa-lume", "top-orbita"), undefined);
  assert.equal(getProduct("linha-violeta", "vestido-aurora"), undefined);
  assert.equal(getProduct("casa-lume", "inexistente"), undefined);
  for (const slug of ["inexistente", "__proto__", "constructor"]) assert.deepEqual(getProducts(slug), []);
  for (const product of [...lume, ...violeta]) assert.ok(Number.isSafeInteger(product.priceCents));
});
