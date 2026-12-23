const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (s) =>
  document.querySelector(s) ||
  (console.warn("Elemen tidak ditemukan:", s), document.createElement("div"));
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const BATAS_BARIS = 10;
let daftarKomoditas = [],
  daftarProvinsi = [],
  bobot = {},
  bobotTabelAda = true;
let dataTabel = [],
  tampilSemua = false;

function pesan(sel, teks, galat = false) {
  const el = $(sel);
  el.textContent = teks;
  el.className = "msg " + (galat ? "err" : "ok");
}
function isiPilihan(sel, items, pilih) {
  $(sel).innerHTML = items
    .map((i) => `<option${i === pilih ? " selected" : ""}>${esc(i)}</option>`)
    .join("");
}

// Penjaga halaman: harus login DAN berperan admin. (Pengaman sebenarnya tetap RLS di database.)
async function jaga() {
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session) {
    location.replace("login.html");
    return false;
  }
  const { data: profil, error } = await sb
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  if (error || !profil || profil.role !== "admin") {
    await sb.auth.signOut();
    alert("Akun ini belum terdaftar sebagai admin.");
    location.replace("index.html");
    return false;
  }
  $("#email").textContent = session.user.email;
  document.body.classList.remove("tunggu");
  return true;
}

async function muatReferensi() {
  const t = await sb
    .from("harga_pangan")
    .select("tanggal")
    .order("tanggal", { ascending: false })
    .limit(1);
  if (t.error) throw t.error;
  const terakhir = t.data[0]?.tanggal ?? new Date().toISOString().slice(0, 10);
  const r = await sb
    .from("harga_pangan")
    .select("komoditas,provinsi")
    .eq("tanggal", terakhir);
  if (r.error) throw r.error;
  daftarKomoditas = [...new Set(r.data.map((x) => x.komoditas))].sort();
  daftarProvinsi = [...new Set(r.data.map((x) => x.provinsi))].sort();
  const b = await sb.from("saw_bobot").select("komoditas,bobot");
  if (b.error) bobotTabelAda = false;
  else
    bobot = Object.fromEntries(
      b.data.map((x) => [x.komoditas, Number(x.bobot)]),
    );
  return terakhir;
}

// ---------- Input / ubah harga ----------
async function simpanHarga() {
  const tanggal = $("#f-tanggal").value,
    komoditas = $("#f-komoditas").value,
    provinsi = $("#f-provinsi").value;
  const harga = Number($("#f-harga").value);
  if (!tanggal || !Number.isInteger(harga) || harga <= 0)
    return pesan(
      "#msg-form",
      "Isi tanggal dan harga (bilangan bulat > 0).",
      true,
    );
  $("#btn-simpan").disabled = true;
  const { data, error } = await sb
    .from("harga_pangan")
    .upsert(
      { tanggal, komoditas, provinsi, harga },
      { onConflict: "tanggal,komoditas,provinsi" },
    )
    .select();
  $("#btn-simpan").disabled = false;
  if (error)
    return pesan("#msg-form", "Gagal menyimpan: " + error.message, true);
  if (!data.length)
    return pesan(
      "#msg-form",
      "Tidak ada baris yang tersimpan. Cek izin admin (RLS).",
      true,
    );
  pesan(
    "#msg-form",
    `Tersimpan: ${komoditas}, ${provinsi}, ${tanggal} = ${rp(harga)}`,
  );
  $("#f-harga").value = "";
  if (
    $("#d-tanggal").value === tanggal &&
    $("#d-komoditas").value === komoditas
  )
    muatTabel();
}

// ---------- Tabel data + Edit / Hapus ----------
function renderTabel() {
  const tampil = tampilSemua ? dataTabel : dataTabel.slice(0, BATAS_BARIS);
  $("#tbody").innerHTML =
    tampil
      .map(
        (r) =>
          `<tr><td>${esc(r.provinsi)}</td><td>${rp(r.harga)}</td><td>` +
          `<button class="btn outline" data-aksi="edit" data-prov="${esc(r.provinsi)}">Edit</button> ` +
          `<button class="btn danger" data-aksi="hapus" data-prov="${esc(r.provinsi)}">Hapus</button></td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="3">Tidak ada data untuk tanggal dan komoditas ini.</td></tr>';
  const btn = $("#btn-lagi");
  btn.hidden = dataTabel.length <= BATAS_BARIS;
  btn.textContent = tampilSemua
    ? "← Tampilkan lebih sedikit"
    : `Lihat Selengkapnya (${dataTabel.length} provinsi) →`;
}

async function muatTabel() {
  const tanggal = $("#d-tanggal").value,
    komoditas = $("#d-komoditas").value;
  pesan("#msg-data", "Memuat...");
  const { data, error } = await sb
    .from("harga_pangan")
    .select("provinsi,harga")
    .eq("tanggal", tanggal)
    .eq("komoditas", komoditas)
    .order("provinsi");
  if (error) return pesan("#msg-data", "Gagal memuat: " + error.message, true);
  dataTabel = data;
  tampilSemua = false;
  renderTabel();
  pesan("#msg-data", `${data.length} data, ${komoditas}, ${tanggal}`);
}

async function aksiTabel(e) {
  const btn = e.target.closest("button[data-aksi]");
  if (!btn) return;
  const prov = btn.dataset.prov,
    row = dataTabel.find((r) => r.provinsi === prov);
  const tanggal = $("#d-tanggal").value,
    komoditas = $("#d-komoditas").value;
  if (btn.dataset.aksi === "edit" && row) {
    $("#f-tanggal").value = tanggal;
    $("#f-komoditas").value = komoditas;
    $("#f-provinsi").value = prov;
    $("#f-harga").value = row.harga;
    $("#input").scrollIntoView({ behavior: "smooth" });
    $("#f-harga").focus();
    pesan("#msg-form", `Mengubah ${prov}. Ubah harga lalu klik Simpan harga.`);
  } else if (
    btn.dataset.aksi === "hapus" &&
    confirm(`Hapus harga ${komoditas} di ${prov} (${tanggal})?`)
  ) {
    const { data, error } = await sb
      .from("harga_pangan")
      .delete()
      .eq("tanggal", tanggal)
      .eq("komoditas", komoditas)
      .eq("provinsi", prov)
      .select();
    if (error)
      return pesan("#msg-data", "Gagal menghapus: " + error.message, true);
    if (!data.length)
      return pesan(
        "#msg-data",
        "Tidak ada baris yang terhapus. Cek izin admin (RLS).",
        true,
      );
    muatTabel();
  }
}

// ---------- Bobot SAW ----------
function hitungTotalBobot() {
  const inputs = [...document.querySelectorAll("#bobot-grid input")];
  const total = inputs.reduce((s, i) => s + (Number(i.value) || 0), 0);
  inputs.forEach((i) => {
    const pct = total > 0 ? ((Number(i.value) || 0) / total) * 100 : 0;
    i.closest("label").querySelector("span").textContent = pct.toFixed(1) + "%";
  });
  $("#total-bobot").textContent =
    total > 0
      ? `Total bobot mentah: ${total}. Persen di atas = bobot yang dipakai SAW.`
      : "Total bobot harus lebih dari 0.";
}
function renderBobot() {
  if (!bobotTabelAda) {
    $("#bobot-grid").innerHTML = "";
    return pesan(
      "#msg-bobot",
      "Tabel saw_bobot belum ada. Jalankan 02_admin.sql di Supabase SQL Editor.",
      true,
    );
  }
  $("#bobot-grid").innerHTML = daftarKomoditas
    .map(
      (k) =>
        `<label>${esc(k)} <span style="font-weight:600;color:#1F6B4A"></span><input type="number" min="0" step="0.1" data-k="${esc(k)}" value="${bobot[k] ?? 1}"></label>`,
    )
    .join("");
  document
    .querySelectorAll("#bobot-grid input")
    .forEach((i) => i.addEventListener("input", hitungTotalBobot));
  hitungTotalBobot();
}
async function simpanBobot() {
  const rows = [...document.querySelectorAll("#bobot-grid input")].map((i) => ({
    komoditas: i.dataset.k,
    bobot: Number(i.value) || 0,
  }));
  if (!rows.some((r) => r.bobot > 0))
    return pesan("#msg-bobot", "Minimal satu bobot harus lebih dari 0.", true);
  const { data, error } = await sb
    .from("saw_bobot")
    .upsert(rows, { onConflict: "komoditas" })
    .select();
  if (error)
    return pesan("#msg-bobot", "Gagal menyimpan: " + error.message, true);
  if (!data.length)
    return pesan(
      "#msg-bobot",
      "Tidak ada yang tersimpan. Cek izin admin (RLS).",
      true,
    );
  pesan("#msg-bobot", "Bobot tersimpan. Halaman publik langsung memakainya.");
}

async function mulai() {
  if (!(await jaga())) return;
  try {
    const terakhir = await muatReferensi();
    isiPilihan("#f-komoditas", daftarKomoditas);
    isiPilihan("#f-provinsi", daftarProvinsi);
    isiPilihan("#d-komoditas", daftarKomoditas);
    $("#f-tanggal").value = terakhir;
    $("#d-tanggal").value = terakhir;
    renderBobot();
    $("#btn-simpan").addEventListener("click", simpanHarga);
    $("#btn-muat").addEventListener("click", muatTabel);
    $("#tbody").addEventListener("click", aksiTabel);
    $("#btn-lagi").addEventListener("click", () => {
      tampilSemua = !tampilSemua;
      renderTabel();
    });
    $("#btn-bobot").addEventListener("click", simpanBobot);
    $("#btn-keluar").addEventListener("click", async () => {
      await sb.auth.signOut();
      location.replace("login.html");
    });
    muatTabel();
  } catch (e) {
    pesan("#msg-data", "Gagal memuat data awal: " + (e.message || e), true);
  }
}
mulai();
