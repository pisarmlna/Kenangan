// Semua foto disimpan di localStorage browser (tanpa server).
// Foto dikecilkan dulu supaya muat.
let items = JSON.parse(localStorage.getItem("kenangan") || "[]");
let filter = "Semua";

const $ = (id) => document.getElementById(id);

// Kecilkan foto jadi maksimal 1000px lalu ubah jadi teks (base64)
function kecilkan(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const skala = Math.min(1, 1000 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * skala;
        canvas.height = img.height * skala;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function simpan() {
  try {
    localStorage.setItem("kenangan", JSON.stringify(items));
  } catch (e) {
    alert("Penyimpanan penuh! Hapus beberapa foto dulu.");
  }
}

function tampilkan() {
  // Tombol filter
  const tempat = [...new Set(items.map((i) => i.place))];
  let html = `<button class="chip ${filter === "Semua" ? "on" : ""}" data-p="Semua">Semua</button>`;
  tempat.forEach((t) => {
    html += `<button class="chip ${filter === t ? "on" : ""}" data-p="${t}">${t}</button>`;
  });
  $("chips").innerHTML = html;

  // Galeri
  const daftar = items.filter((i) => filter === "Semua" || i.place === filter);
  $("grid").innerHTML = daftar
    .map(
      (i) => `
    <div class="item">
      <img src="${i.img}" alt="${i.place}">
      <div class="cap">
        <b>${i.place}</b>
        ${i.date} ${i.caption ? "· " + i.caption : ""}
        <br><button class="del" data-id="${i.id}">Hapus</button>
      </div>
    </div>`
    )
    .join("");
}

// Klik tombol Simpan
$("save").onclick = async () => {
  const place = $("place").value.trim();
  const files = $("file").files;
  if (!place || files.length === 0) {
    alert("Isi nama tempat dan pilih foto dulu ya!");
    return;
  }
  for (const f of files) {
    items.push({
      id: Date.now() + Math.random(),
      place,
      date: $("date").value,
      caption: $("caption").value.trim(),
      img: await kecilkan(f),
    });
  }
  simpan();
  filter = place;
  $("file").value = "";
  $("caption").value = "";
  tampilkan();
};

// Klik filter / hapus
$("chips").onclick = (e) => {
  const p = e.target.dataset.p;
  if (p) { filter = p; tampilkan(); }
};
$("grid").onclick = (e) => {
  const id = e.target.dataset.id;
  if (id && confirm("Hapus foto ini?")) {
    items = items.filter((i) => String(i.id) !== id);
    simpan();
    tampilkan();
  }
};

$("date").value = new Date().toISOString().slice(0, 10);
tampilkan();
