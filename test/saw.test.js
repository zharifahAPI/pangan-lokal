const test = require("node:test");
const assert = require("node:assert/strict");
const { hitungSAW } = require("../saw.js");

const rows = [
  { komoditas: "Beras", provinsi: "A", harga: 10000 },
  { komoditas: "Beras", provinsi: "B", harga: 20000 },
  { komoditas: "Cabai", provinsi: "A", harga: 50000 },
  { komoditas: "Cabai", provinsi: "B", harga: 40000 },
];

test("provinsi termurah di semua komoditas mendapat skor 1", () => {
  const r = hitungSAW([
    { komoditas: "Beras", provinsi: "A", harga: 10 },
    { komoditas: "Beras", provinsi: "B", harga: 20 },
  ]);
  assert.equal(r[0].provinsi, "A");
  assert.equal(r[0].skor, 1);
  assert.equal(r[1].skor, 0.5);
});

test("bobot sama: skor = rata-rata nilai ternormalisasi", () => {
  const r = Object.fromEntries(hitungSAW(rows).map((x) => [x.provinsi, x.skor]));
  assert.ok(Math.abs(r.A - 0.9) < 1e-9); // (1 + 0.8) / 2
  assert.ok(Math.abs(r.B - 0.75) < 1e-9); // (0.5 + 1) / 2
});

test("mengubah bobot bisa mengubah peringkat", () => {
  assert.equal(hitungSAW(rows, { Beras: 1, Cabai: 10 })[0].provinsi, "B");
  assert.equal(hitungSAW(rows, { Beras: 10, Cabai: 1 })[0].provinsi, "A");
});

test("komoditas yang tidak ada di suatu provinsi menurunkan skornya", () => {
  const r = hitungSAW([
    { komoditas: "Beras", provinsi: "A", harga: 10 },
    { komoditas: "Cabai", provinsi: "A", harga: 10 },
    { komoditas: "Beras", provinsi: "B", harga: 10 },
  ]);
  assert.equal(r[0].provinsi, "A");
});

test("data kosong tidak error", () => {
  assert.deepEqual(hitungSAW([]), []);
});
