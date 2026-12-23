const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (s) => document.querySelector(s);
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const geser = (iso, hari) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
};

async function ambilHari(tanggal) {
  const { data, error } = await sb
    .from("harga_pangan")
    .select("komoditas,provinsi,harga")
    .eq("tanggal", tanggal);
  if (error) throw error;
  return data;
}

// SAW: semua komoditas = kriteria cost, bobot sama. r = harga_min / harga; data kosong -> 0
function hitungSAW(rows) {
  const kom = [...new Set(rows.map((r) => r.komoditas))];
  const prov = [...new Set(rows.map((r) => r.provinsi))];
  const min = {};
  kom.forEach(
    (k) =>
      (min[k] = Math.min(
        ...rows.filter((r) => r.komoditas === k).map((r) => r.harga),
      )),
  );
  const w = 1 / kom.length;
  return prov
    .map((p) => ({
      provinsi: p,
      skor: rows
        .filter((r) => r.provinsi === p)
        .reduce((s, r) => s + w * (min[r.komoditas] / r.harga), 0),
    }))
    .sort((a, b) => b.skor - a.skor);
}

function isiPilihan(sel, items, pilih) {
  sel.innerHTML = items
    .map((i) => `<option${i === pilih ? " selected" : ""}>${esc(i)}</option>`)
    .join("");
}

function gambarTren(titik) {
  const svg = $("#chart");
  if (!titik.length) {
    svg.innerHTML = '<text x="20" y="40" font-size="14">Belum ada data.</text>';
    return;
  }
  const hs = titik.map((t) => t.harga),
    lo = Math.min(...hs),
    hi = Math.max(...hs),
    r = hi - lo || 1;
  const x = (i) => 50 + (i * 490) / Math.max(titik.length - 1, 1);
  const y = (h) => 140 - ((h - lo) / r) * 110;
  svg.innerHTML =
    `<polyline fill="none" stroke="#1F6B4A" stroke-width="3" points="${titik.map((t, i) => `${x(i)},${y(t.harga)}`).join(" ")}"/>` +
    `<text x="4" y="${y(hi) + 4}" font-size="11" fill="#55615A">${(hi / 1000).toFixed(1)}rb</text>` +
    `<text x="4" y="${y(lo) + 4}" font-size="11" fill="#55615A">${(lo / 1000).toFixed(1)}rb</text>` +
    `<text x="50" y="165" font-size="11" fill="#55615A">${titik[0].tanggal}</text>` +
    `<text x="540" y="165" font-size="11" fill="#55615A" text-anchor="end">${titik[titik.length - 1].tanggal}</text>`;
}

const BATAS_BARIS = 5; // jumlah baris yang tampil sebelum "Lihat selengkapnya"
let barisHtml = [],
  tampilSemua = false;

function renderTabel() {
  const tampil = tampilSemua ? barisHtml : barisHtml.slice(0, BATAS_BARIS);
  $("#tabel tbody").innerHTML =
    tampil.join("") ||
    '<tr><td colspan="3">Tidak ada data untuk tanggal ini.</td></tr>';
  const btn = $("#btn-lagi");
  btn.hidden = barisHtml.length <= BATAS_BARIS;
  btn.textContent = tampilSemua
    ? "← Tampilkan lebih sedikit"
    : `Lihat selengkapnya (${barisHtml.length} provinsi) →`;
}

async function tampilkan() {
  const status = $("#status");
  try {
    status.textContent = "Memuat...";
    const tgl = $("#f-tanggal").value,
      kom = $("#f-komoditas").value,
      prov = $("#f-provinsi").value;
    const [hariIni, kemarin, tren] = await Promise.all([
      ambilHari(tgl),
      ambilHari(geser(tgl, -1)),
      sb
        .from("harga_pangan")
        .select("tanggal,harga")
        .eq("komoditas", kom)
        .eq("provinsi", prov)
        .gte("tanggal", geser(tgl, -29))
        .lte("tanggal", tgl)
        .order("tanggal"),
    ]);
    if (tren.error) throw tren.error;

    const saw = hitungSAW(hariIni);
    $("#rekom-nama").textContent = saw[0]?.provinsi ?? "-";
    $("#rekom-skor").textContent = saw[0]
      ? "Skor preferensi " + saw[0].skor.toFixed(3)
      : "Tidak ada data";
    $("#ranking").innerHTML = saw
      .slice(0, 5)
      .map(
        (h, i) =>
          `<div class="row"><span>${i + 1}. ${esc(h.provinsi)}</span><span>${h.skor.toFixed(3)}</span></div><div class="bar"><i style="width:${h.skor * 100}%"></i></div>`,
      )
      .join("");

    const lalu = Object.fromEntries(
      kemarin
        .filter((r) => r.komoditas === kom)
        .map((r) => [r.provinsi, r.harga]),
    );
    const baris = hariIni
      .filter((r) => r.komoditas === kom)
      .sort((a, b) => a.harga - b.harga);
    $("#judul-tabel").textContent = `Harga ${kom} per provinsi, ${tgl}`;
    barisHtml = baris.map((r, i) => {
      const p = lalu[r.provinsi],
        pct = p ? ((r.harga - p) / p) * 100 : null;
      const ket =
        pct == null
          ? "-"
          : pct === 0
            ? "0%"
            : `<span style="color:${pct < 0 ? "#1F6B4A" : "#B3261E"}">${pct < 0 ? "↓" : "↑"} ${Math.abs(pct).toFixed(1)}%</span>`;
      return `<tr><td>${esc(r.provinsi)}</td><td class="${i === 0 ? "best" : ""}">${rp(r.harga)}</td><td>${ket}</td></tr>`;
    });
    tampilSemua = false;
    renderTabel();

    $("#judul-grafik").textContent = `Tren ${kom}, ${prov} (30 hari)`;
    gambarTren(tren.data);
    status.textContent = `Data per ${tgl}`;
  } catch (e) {
    status.textContent = "Gagal memuat data: " + (e.message || e);
  }
}

async function mulai() {
  try {
    const { data, error } = await sb
      .from("harga_pangan")
      .select("tanggal")
      .order("tanggal", { ascending: false })
      .limit(1);
    if (error) throw error;
    if (!data.length) {
      $("#status").textContent = "Tabel masih kosong. Impor data dulu.";
      return;
    }
    const terakhir = data[0].tanggal;
    const rows = await ambilHari(terakhir);
    $("#f-tanggal").value = terakhir;
    isiPilihan(
      $("#f-komoditas"),
      [...new Set(rows.map((r) => r.komoditas))].sort(),
      "Beras Medium",
    );
    isiPilihan(
      $("#f-provinsi"),
      [...new Set(rows.map((r) => r.provinsi))].sort(),
      "Jawa Timur",
    );
    $("#btn-tampil").addEventListener("click", tampilkan);
    $("#btn-lagi").addEventListener("click", () => {
      tampilSemua = !tampilSemua;
      renderTabel();
    });
    tampilkan();
  } catch (e) {
    $("#status").textContent =
      "Gagal terhubung ke Supabase: " + (e.message || e);
  }
}
mulai();
