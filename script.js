// Foto & video disimpan di IndexedDB (database di browser), muat jauh lebih besar dari localStorage.
let items = [];
let filterCat = "Semua";
let filterPlace = "Semua";
let db;
let urls = [];

const $ = (id) => document.getElementById(id);
const bulan = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function tgl(d) {
  if (!d) return "";
  const p = d.split("-");
  return p[2] + " " + bulan[+p[1] - 1] + " " + p[0];
}

// ---------- Database ----------
function bukaDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("kenangan2", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("m", { keyPath: "id" });
    r.onsuccess = () => { db = r.result; res(); };
    r.onerror = () => rej(r.error);
  });
}
function ambilSemua() {
  return new Promise((res, rej) => {
    const q = db.transaction("m").objectStore("m").getAll();
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
function tulis(o) {
  return new Promise((res, rej) => {
    const t = db.transaction("m", "readwrite");
    t.objectStore("m").put(o);
    t.oncomplete = res;
    t.onerror = () => rej(t.error);
  });
}
function hapusDB(id) {
  return new Promise((res) => {
    const t = db.transaction("m", "readwrite");
    t.objectStore("m").delete(id);
    t.oncomplete = res;
  });
}

// ---------- Kecilkan foto (video disimpan apa adanya) ----------
function kecilkan(file) {
  return new Promise((resolve) => {
    const u = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * skala;
      c.height = img.height * skala;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob((b) => resolve(b || file), "image/jpeg", 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(u); resolve(file); };
    img.src = u;
  });
}

// ---------- Tampilan ----------
function tampilkan() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];

  // Tombol kategori
  const hitung = {};
  items.forEach((i) => { hitung[i.cat] = (hitung[i.cat] || 0) + 1; });
  const cats = Object.keys(hitung).sort();
  if (filterCat !== "Semua" && !hitung[filterCat]) { filterCat = "Semua"; filterPlace = "Semua"; }

  let h = `<button class="chip ${filterCat === "Semua" ? "on" : ""}" data-c="Semua">Semua (${items.length})</button>`;
  cats.forEach((c) => {
    h += `<button class="chip ${filterCat === c ? "on" : ""}" data-c="${esc(c)}">${esc(c)} (${hitung[c]})</button>`;
  });
  $("chips").innerHTML = h;
  $("catlist").innerHTML = cats.map((c) => `<option value="${esc(c)}">`).join("");

  // Tombol tempat di dalam kategori
  let sub = "";
  if (filterCat !== "Semua") {
    const tempat = [...new Set(items.filter((i) => i.cat === filterCat).map((i) => i.place))].sort();
    if (filterPlace !== "Semua" && !tempat.includes(filterPlace)) filterPlace = "Semua";
    sub = `<button class="chip ${filterPlace === "Semua" ? "on" : ""}" data-p="Semua">Semua tempat</button>`;
    tempat.forEach((t) => {
      sub += `<button class="chip ${filterPlace === t ? "on" : ""}" data-p="${esc(t)}">${esc(t)}</button>`;
    });
  }
  $("subchips").innerHTML = sub;

  // Galeri
  const daftar = items
    .filter((i) => (filterCat === "Semua" || i.cat === filterCat) && (filterPlace === "Semua" || i.place === filterPlace))
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id);

  $("grid").innerHTML = daftar.map((i) => {
    const u = URL.createObjectURL(i.blob);
    urls.push(u);
    const media = i.type === "video"
      ? `<video src="${u}#t=0.1" controls preload="metadata" playsinline></video>`
      : `<img src="${u}" alt="${esc(i.place)}">`;
    return `<div class="item">${media}
      <div class="cap">
        <span class="tag">${esc(i.cat)}</span>
        <b>${esc(i.place)}</b>
        ${esc(tgl(i.date))}${i.caption ? " · " + esc(i.caption) : ""}
        <br><button class="del" data-id="${i.id}">Hapus</button>
      </div></div>`;
  }).join("");
  $("empty").hidden = items.length > 0;
}

// ---------- Aksi ----------
$("save").onclick = async () => {
  const cat = $("cat").value.trim();
  const place = $("place").value.trim() || cat;
  const files = $("file").files;
  if (!cat || files.length === 0) {
    alert("Isi kategori dan pilih foto/video dulu ya!");
    return;
  }
  const btn = $("save");
  btn.disabled = true;
  btn.textContent = "Menyimpan...";
  let t = Date.now();
  try {
    for (const f of files) {
      const video = f.type.startsWith("video/");
      const blob = video ? f : await kecilkan(f);
      const o = { id: t++, cat, place, date: $("date").value, caption: $("caption").value.trim(), type: video ? "video" : "image", blob };
      await tulis(o);
      items.push(o);
    }
  } catch (e) {
    alert("Gagal menyimpan. Mungkin penyimpanan HP penuh atau file terlalu besar.");
  }
  btn.disabled = false;
  btn.textContent = "Simpan kenangan";
  filterCat = cat;
  filterPlace = "Semua";
  $("file").value = "";
  $("caption").value = "";
  tampilkan();
};

$("chips").onclick = (e) => {
  const c = e.target.dataset.c;
  if (c) { filterCat = c; filterPlace = "Semua"; tampilkan(); }
};
$("subchips").onclick = (e) => {
  const p = e.target.dataset.p;
  if (p) { filterPlace = p; tampilkan(); }
};
$("grid").onclick = async (e) => {
  const id = e.target.dataset.id;
  if (id && confirm("Hapus ini?")) {
    await hapusDB(Number(id));
    items = items.filter((i) => String(i.id) !== id);
    tampilkan();
  }
};

// ---------- Mulai ----------
$("date").value = new Date().toISOString().slice(0, 10);
bukaDB().then(ambilSemua).then((r) => { items = r; tampilkan(); }).catch(() => {
  alert("Browser ini tidak mendukung penyimpanan. Coba pakai Chrome biasa (bukan mode incognito).");
});
