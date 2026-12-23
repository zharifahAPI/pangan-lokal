// SAW: tiap komoditas = kriteria cost. r = harga_min / harga; bobot dinormalkan; data kosong -> 0
function hitungSAW(rows, bobot = {}) {
  const kom = [...new Set(rows.map((r) => r.komoditas))];
  const prov = [...new Set(rows.map((r) => r.provinsi))];
  const min = {};
  kom.forEach((k) => (min[k] = Math.min(...rows.filter((r) => r.komoditas === k).map((r) => r.harga))));
  const totalW = kom.reduce((s, k) => s + (bobot[k] ?? 1), 0) || 1; // bobot dinormalkan
  return prov.map((p) => ({
    provinsi: p,
    skor: rows.filter((r) => r.provinsi === p).reduce((s, r) => s + ((bobot[r.komoditas] ?? 1) / totalW) * (min[r.komoditas] / r.harga), 0),
  })).sort((a, b) => b.skor - a.skor);
}

// Supaya bisa dites di Node (CI); di browser baris ini diabaikan
if (typeof module !== "undefined") module.exports = { hitungSAW };
