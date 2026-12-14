/* =========================================
   SUPABASE CONNECTION - REPORT BBM
========================================= */

const SUPABASE_URL = "https://nwtwluzbgsjdobjywest.supabase.co";

const SUPABASE_KEY = "sb_publishable_Xtwe8a9UKmcNNTfZin1-rw_eSU39rEY";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

console.log("SUPABASE REPORT BBM BERHASIL DIINISIALISASI");


/* =========================================
   DIAGNOSTIK KONEKSI SUPABASE REPORT
========================================= */

async function testReportSupabase() {
  console.log("========== DIAGNOSTIK REPORT BBM ==========");

  // TES 1: Ambil data tanpa filter tanggal
  const { data: sample, error: errorSample } =
    await supabaseClient
      .from("transaksi_bbm")
      .select("id, tanggal, driver, krp_nopol")
      .order("id", { ascending: false })
      .limit(5);

  console.log("TES 1 - DATA TANPA FILTER:", sample);
  console.log("TES 1 - ERROR:", errorSample);

  // TES 2: Ambil data bulan berjalan
  const now = new Date();

  const startDate = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    "01"
  ].join("-");

  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );

  const endDate = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, "0"),
    String(tomorrow.getDate()).padStart(2, "0")
  ].join("-");

  const { data: monthly, error: errorMonthly } =
    await supabaseClient
      .from("transaksi_bbm")
      .select("id, tanggal")
      .gte("tanggal", startDate)
      .lt("tanggal", endDate)
      .limit(10);

  console.log("TES 2 - DATA BULAN BERJALAN:", monthly);
  console.log("TES 2 - ERROR:", errorMonthly);

  console.log("========== SELESAI DIAGNOSTIK ==========");
}

// Jalankan setelah Supabase diinisialisasi
testReportSupabase();

/* =========================================================
   REPORT DATA BBM - SUPABASE
   SUMBER: TABEL transaksi_bbm
========================================================= */

window.reportData = window.reportData || [];

/* =========================================================
   LOADER REPORT
========================================================= */

function getReportLoader() {
  let loader = document.getElementById("loadReportLoader");

  if (!loader) {
    loader = document.createElement("div");
    loader.id = "loadReportLoader";

    loader.innerHTML = `
      <div class="loader-overlay">
        <div style="
          display:flex;
          flex-direction:column;
          align-items:center;
        ">
          <div class="spinner"></div>
          <p style="
            margin-top:10px;
            font-size:16px;
            color:#007ACC;
          ">
            Memuat laporan...
          </p>
        </div>
      </div>
    `;

    document.body.appendChild(loader);
  }

  return loader;
}

/* =========================================================
   KONVERSI DATA SUPABASE KE FORMAT REPORT
========================================================= */

function mapSupabaseReport(row) {
  return {
    ID: row.id,
    Date: row.tanggal,
    Fungsi: row.fungsi,
    WKP: row.wkp,
    Discription: row.discription,

    Driver: row.driver,
    "KRP-Nopol": row.krp_nopol,

    "KM awal": row.km_awal,
    "KM akhir": row.km_akhir,
    "Real perjalanan": row.real_perjalanan,

    "Rasio BBM (L)": row.rasio_bbm,
    "QTY (L)": row.qty,
    "Create reservation": row.create_reservation,
    "Rasio BBM terinput": row.rasio_bbm_terinput,

    "Jam submit data": row.jam_submit_data,
    "Jam update data": row.jam_update_data,

    "Tempat Pengisian": row.tempat_pengisian,
    "Foto KM": row.foto_km,
    "Foto Bukti": row.foto_bukti
  };
}

/* =========================================================
   AMBIL DATA SUPABASE
   BULAN BERJALAN: TANGGAL 1 SAMPAI HARI INI
========================================================= */

async function fetchSupabaseReportData(monthOnly = true) {
  const pageSize = 1000;
  let allRows = [];
  let from = 0;

  // Tanggal lokal hari ini
  const now = new Date();

  // Tanggal 1 bulan berjalan
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  // Batas akhir = besok (eksklusif)
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );

  function formatLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  const startDate = formatLocalDate(monthStart);
  const endDate = formatLocalDate(tomorrow);

  console.log("PERIODE REPORT BBM:", startDate, "sampai", formatLocalDate(now));

  while (true) {
    let query = supabaseClient
      .from("transaksi_bbm")
      .select("*")
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);

    // Report utama: tanggal 1 sampai hari ini
    if (monthOnly) {
      query = query.gte("tanggal", startDate).lt("tanggal", endDate);
    }

    const { data, error } = await query;

    if (error) {
      console.error("SUPABASE REPORT ERROR:", error);
      throw error;
    }

    if (!data || data.length === 0) {
      break;
    }

    allRows = allRows.concat(data);

    console.log("Data Supabase berhasil diambil:", allRows.length, "baris");

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return allRows.map(mapSupabaseReport);
}

/* =========================================================
   LOAD REPORT BBM - SUPABASE
   INITIAL LOADER + SILENT AUTO REFRESH
========================================================= */

window.__REPORT_LOADING__ = false;

async function loadReport(options = {}) {
  const silent = options.silent === true;

  // Cegah proses load bersamaan
  if (window.__REPORT_LOADING__) {
    console.log("Report sedang dimuat, permintaan dilewati.");
    return;
  }

  window.__REPORT_LOADING__ = true;

  // Periksa koneksi Supabase
  if (typeof supabaseClient === "undefined" || !supabaseClient) {
    console.error("SUPABASE CLIENT BELUM TERSEDIA!");
    window.__REPORT_LOADING__ = false;
    return;
  }

  const loader = getReportLoader();

  // Loader untuk refresh manual
  if (!silent) {
    loader.style.display = "flex";
  }

  try {
    // Ambil data terbaru dari Supabase
    const data = await fetchSupabaseReportData(true);

    if (!Array.isArray(data)) {
      throw new Error("Format data Supabase tidak valid.");
    }

    // Simpan data terbaru
    window.reportData = data;

    console.log("REPORT BBM BERHASIL DIPERBARUI:", data.length, "baris");

    // Pertahankan tampilan hasil filter
    if (!window.isReportFilterActive) {
      renderFilteredReport(window.reportData);

      // Sinkronkan tinggi baris
      if (typeof syncTableRowHeights === "function") {
        requestAnimationFrame(syncTableRowHeights);
      }
    } else {
      console.log("Filter aktif: tampilan hasil filter dipertahankan.");
    }

    // Catat waktu pembaruan
    window.lastReportUpdate = new Date();

    console.log("Report BBM berhasil ditampilkan.");
  } catch (error) {
    console.error("GAGAL MEMUAT REPORT BBM:");

    console.error("Nama Error:", error?.name);
    console.error("Pesan Error:", error?.message);
    console.error("Kode Error:", error?.code);
    console.error("Detail Error:", error?.details);
    console.error("Hint Error:", error?.hint);

    console.error("Objek Error Lengkap:", error);

    if (!silent && !window.reportData.length) {
      showReportError("Gagal memuat data Supabase. Periksa Console.");
    }
  } finally {
    window.__REPORT_LOADING__ = false;

    // Sembunyikan loader refresh manual
    if (!silent) {
      loader.style.display = "none";
    }

    // Sembunyikan loader awal
    const initialLoader = document.getElementById("initialReportLoader");

    if (initialLoader) {
      initialLoader.style.display = "none";
    }
  }
}

/* =========================================================
   AUTO LOAD PERTAMA 5 DETIK
   AUTO REFRESH SELANJUTNYA 30 DETIK
========================================================= */

(function initReportAutoRefresh() {
  if (window.__REPORT_AUTO_REFRESH_STARTED__) return;

  window.__REPORT_AUTO_REFRESH_STARTED__ = true;

  function startReportAuto() {
    console.log("Report BBM: Menunggu 5 detik...");

    // Load pertama
    setTimeout(async () => {
      await loadReport();

      // Auto refresh setiap 30 detik
      window.__REPORT_AUTO_REFRESH_TIMER__ = setInterval(() => {
        if (document.visibilityState !== "visible") {
          return;
        }

        // Refresh otomatis tanpa loader besar
        loadReport({ silent: true });
      }, 30000);
    }, 5000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startReportAuto, {
      once: true
    });
  } else {
    startReportAuto();
  }
})();

/* =========================================================
   PESAN ERROR / DATA KOSONG
========================================================= */
function showReportError(message) {
  const targets = [
    ["reportLeftBody", 4],
    ["reportCenterBody", 11],
    ["reportRightBody", 3]
  ];

  targets.forEach(([id, colspan]) => {
    const tbody = document.getElementById(id);

    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${colspan}"
              style="text-align:center;color:#b00020;">
            ${message}
          </td>
        </tr>
      `;
    }
  });
}

/* =========================================================
   FORMAT TANGGAL
========================================================= */
function formatReportDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

/* =========================================================
   FORMAT JAM
========================================================= */
function formatReportTime(value) {
  if (!value) return "";

  const date = new Date(value);

  if (isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
}

/* =========================================================
   MEMBUAT CELL FOTO
========================================================= */
function createReportPhotoCell(value) {
  const td = document.createElement("td");

  if (!value || typeof value !== "string" || !value.trim()) {
    td.innerHTML = `
      <span style="color:#888;">
        📷 Tidak ada foto
      </span>
    `;

    return td;
  }

  const originalURL = value.trim();

  // Cari ID file Google Drive
  const patterns = [
    /\/d\/([a-zA-Z0-9_-]{10,})/,
    /[?&]id=([a-zA-Z0-9_-]{10,})/,
    /file\/d\/([a-zA-Z0-9_-]{10,})/
  ];

  let fileId = "";

  for (const pattern of patterns) {
    const match = originalURL.match(pattern);

    if (match && match[1]) {
      fileId = match[1];
      break;
    }
  }

  const photoURL = fileId
    ? `https://lh3.googleusercontent.com/d/${fileId}=s220`
    : originalURL;

  const linkURL = fileId
    ? `https://drive.google.com/file/d/${fileId}/view`
    : originalURL;

  const link = document.createElement("a");

  link.href = linkURL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const img = document.createElement("img");

  img.src = photoURL;
  img.loading = "lazy";
  img.alt = "Foto BBM";

  // Simpan informasi foto untuk proses download Excel
  img.dataset.originalUrl = originalURL;
  img.dataset.displayUrl = photoURL;
  img.dataset.driveId = fileId;

  img.style.width = "70px";
  img.style.height = "70px";
  img.style.objectFit = "cover";
  img.style.borderRadius = "10px";
  img.style.cursor = "pointer";

  img.onerror = function () {
    this.onerror = null;

    if (fileId) {
      this.src = `https://drive.google.com/thumbnail?id=${fileId}&sz=w220`;
    } else {
      this.style.display = "none";
      td.innerHTML = `
        <span style="color:#888;">
          Foto tidak dapat ditampilkan
        </span>
      `;
    }
  };

  link.appendChild(img);
  td.appendChild(link);

  return td;
}

/* =========================================================
   MEMBUAT CELL DATA
========================================================= */
function createReportCell(key, row) {
  const value = row[key] ?? "";

  // Kolom foto
  if (key === "Foto KM" || key === "Foto Bukti") {
    return createReportPhotoCell(value);
  }

  const td = document.createElement("td");

  // Format tanggal
  if (key === "Date") {
    td.textContent = formatReportDate(value);
  }

  // Format jam
  else if (key === "Jam submit data" || key === "Jam update data") {
    td.textContent = formatReportTime(value);
  }

  // Kolom lainnya
  else {
    td.textContent = value;
  }

  return td;
}

/* =========================================================
   RENDER TIGA KONTTAINER REPORT
========================================================= */
function renderFilteredReport(data) {
  const leftBody = document.getElementById("reportLeftBody");

  const centerBody = document.getElementById("reportCenterBody");

  const rightBody = document.getElementById("reportRightBody");

  if (!leftBody || !centerBody || !rightBody) {
    console.error(
      "Elemen reportLeftBody, reportCenterBody, atau reportRightBody tidak ditemukan."
    );

    return;
  }

  // Kosongkan ketiga tabel
  leftBody.innerHTML = "";
  centerBody.innerHTML = "";
  rightBody.innerHTML = "";

  // Daftar kolom sesuai HTML
  const leftKeys = ["Date", "Fungsi", "WKP", "Discription"];

  const centerKeys = [
    "Driver",
    "KRP-Nopol",
    "KM awal",
    "KM akhir",
    "Real perjalanan",
    "Rasio BBM (L)",
    "QTY (L)",
    "Create reservation",
    "Rasio BBM terinput",
    "Jam submit data",
    "Jam update data"
  ];

  const rightKeys = ["Tempat Pengisian", "Foto KM", "Foto Bukti"];

  // Jika tidak ada data
  if (!Array.isArray(data) || data.length === 0) {
    leftBody.innerHTML = `
      <tr>
        <td colspan="4">Tidak ada data</td>
      </tr>
    `;

    centerBody.innerHTML = `
      <tr>
        <td colspan="11">Tidak ada data</td>
      </tr>
    `;

    rightBody.innerHTML = `
      <tr>
        <td colspan="3">Tidak ada data</td>
      </tr>
    `;

    return;
  }

  // Render setiap baris ke tiga tabel
  data.forEach((row) => {
    const leftTr = document.createElement("tr");
    const centerTr = document.createElement("tr");
    const rightTr = document.createElement("tr");

    leftKeys.forEach((key) => {
      leftTr.appendChild(createReportCell(key, row));
    });

    centerKeys.forEach((key) => {
      centerTr.appendChild(createReportCell(key, row));
    });

    rightKeys.forEach((key) => {
      rightTr.appendChild(createReportCell(key, row));
    });

    leftBody.appendChild(leftTr);
    centerBody.appendChild(centerTr);
    rightBody.appendChild(rightTr);
  });

  console.log("Tiga kontainer report berhasil dirender:", data.length, "baris");
}

/* =========================================================
   FILTER TANGGAL
========================================================= */
function parseReportDate(value) {
  if (!value) return null;

  // Jika format YYYY-MM-DD, gunakan waktu lokal
  const text = String(value);

  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  const date = new Date(value);

  return isNaN(date.getTime()) ? null : date;
}

/* =========================================================
   AMBIL SELURUH DATA SUPABASE UNTUK FILTER TANGGAL
========================================================= */

async function loadAllReportForFilter() {
  try {
    const data = await fetchSupabaseReportData(false);

    console.log("SELURUH RIWAYAT REPORT:", data.length, "baris");

    return data;
  } catch (error) {
    console.error("Gagal mengambil seluruh data Supabase:", error);

    alert("⚠️ Gagal mengambil seluruh data dari Supabase.");

    return null;
  }
}

/* =========================================================
   FILTER LOADING CONTROL
========================================================= */

function showFilterLoading(message) {
  const overlay = document.getElementById("filterLoadingOverlay");
  const text = document.getElementById("filterLoadingText");

  if (text) {
    text.textContent = message || "Sedang mengambil seluruh data...";
  }

  if (overlay) {
    overlay.classList.add("active");
  } else {
    console.error("Elemen filterLoadingOverlay tidak ditemukan!");
  }
}

function hideFilterLoading() {
  const overlay = document.getElementById("filterLoadingOverlay");

  if (overlay) {
    overlay.classList.remove("active");
  }
}

/* =========================================================
   FILTER REPORT
   TANGGAL + NOPOL + DRIVER + LOADING
========================================================= */

async function applyFilter() {
  // Cegah filter dijalankan berulang kali
  if (window.isFilteringReport) return;

  const dateFrom = document.getElementById("filterDateFrom")?.value;

  const dateTo = document.getElementById("filterDateTo")?.value;

  const nopol =
    document.getElementById("filterNopol")?.value.trim().toLowerCase() || "";

  const driver =
    document.getElementById("filterDriver")?.value.trim().toLowerCase() || "";

  if (!window.reportData || !window.reportData.length) {
    alert("⚠️ Data belum dimuat. Silakan klik Refresh Data terlebih dahulu.");

    return;
  }

  const fromDate = dateFrom ? parseReportDate(dateFrom) : null;

  const toDate = dateTo ? parseReportDate(dateTo) : null;

  if (fromDate && toDate && fromDate > toDate) {
    alert("Tanggal Dari tidak boleh lebih besar dari tanggal Sampai.");

    return;
  }

  // Aktifkan pengunci filter
  window.isFilteringReport = true;

  try {
    /* ==========================================
       TAMPILKAN LOADING
    ========================================== */

    showFilterLoading(
      dateFrom || dateTo
        ? "Sedang mengambil seluruh data..."
        : "Sedang memproses filter..."
    );

    // Beri kesempatan browser menampilkan overlay
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });

    /* ==========================================
       SUMBER DATA
       - Ada filter tanggal: getalldata
       - Tanpa filter tanggal: reportData
    ========================================== */

    let sourceData = window.reportData;

    if (dateFrom || dateTo) {
      const loadingText = document.getElementById("filterLoadingText");

      if (loadingText) {
        loadingText.textContent = "Mengambil seluruh riwayat data BBM...";
      }

      const allData = await loadAllReportForFilter();

      if (!allData) return;

      sourceData = allData;
    }

    /* ==========================================
       UPDATE TEKS LOADING
    ========================================== */

    const loadingText = document.getElementById("filterLoadingText");

    if (loadingText) {
      loadingText.textContent = "Memproses dan menampilkan data report...";
    }

    /* ==========================================
       PROSES FILTER
    ========================================== */

    const filtered = sourceData.filter((row) => {
      const rowDate = parseReportDate(row["Date"]);

      // Filter tanggal awal
      const matchFrom = !fromDate || (rowDate && rowDate >= fromDate);

      // Filter tanggal akhir
      const matchTo = !toDate || (rowDate && rowDate <= toDate);

      // Filter nopol
      const matchNopol =
        !nopol ||
        String(row["KRP-Nopol"] || "")
          .toLowerCase()
          .includes(nopol);

      // Filter driver
      const matchDriver =
        !driver ||
        String(row["Driver"] || "")
          .toLowerCase()
          .includes(driver);

      return matchFrom && matchTo && matchNopol && matchDriver;
    });

    /* ==========================================
   SIMPAN DAN TAMPILKAN HASIL FILTER
========================================== */

    // Tandai bahwa tampilan sedang menggunakan filter
    window.isReportFilterActive = true;

    // Simpan hasil filter
    window.filteredReportData = filtered;

    // Tampilkan hasil filter
    renderFilteredReport(window.filteredReportData);
    console.log(
      "Hasil filter:",
      filtered.length,
      "dari",
      sourceData.length,
      "baris"
    );
  } catch (error) {
    console.error("Kesalahan filter report:", error);

    alert("⚠️ Terjadi kesalahan saat memproses filter report.");
  } finally {
    /* ==========================================
       TUTUP LOADING
    ========================================== */

    hideFilterLoading();

    window.isFilteringReport = false;
  }
}

/* =========================================================
   RESET FILTER
========================================================= */
function resetFilter() {
  const fields = [
    "filterDateFrom",
    "filterDateTo",
    "filterNopol",
    "filterDriver"
  ];

  fields.forEach((id) => {
    const element = document.getElementById(id);

    if (element) {
      element.value = "";
    }
  });

  // Matikan status filter
  window.isReportFilterActive = false;

  // Hapus hasil filter sebelumnya
  window.filteredReportData = [];

  // Tampilkan kembali data bulanan terbaru
  renderFilteredReport(window.reportData);

  console.log("Filter direset. Data bulanan terbaru ditampilkan.");
}

document.addEventListener("DOMContentLoaded", () => {
  const leftContent = document.querySelector(".frame-left .frame-content");
  const centerContent = document.querySelector(".frame-center .frame-content");
  const rightContent = document.querySelector(".frame-right .frame-content");

  if (rightContent) {
    // Saat frame kanan di-scroll, sinkronkan ke kiri dan tengah
    rightContent.addEventListener("scroll", () => {
      const scrollTop = rightContent.scrollTop;
      if (leftContent) leftContent.scrollTop = scrollTop;
      if (centerContent) centerContent.scrollTop = scrollTop;
    });

    // Opsional: Agar saat scroll menggunakan mouse wheel di area kiri/tengah juga ikut bergeser
    if (leftContent) {
      leftContent.addEventListener("scroll", () => {
        rightContent.scrollTop = leftContent.scrollTop;
        if (centerContent) centerContent.scrollTop = leftContent.scrollTop;
      });
    }
    if (centerContent) {
      centerContent.addEventListener("scroll", () => {
        rightContent.scrollTop = centerContent.scrollTop;
        if (leftContent) leftContent.scrollTop = centerContent.scrollTop;
      });
    }
  }
});

/* =========================================
   UPDATE PROGRESS DOWNLOAD EXCEL
========================================= */

function updateExcelProgress(percent, message) {
  const loader = document.getElementById("excelDownloadLoader");

  if (!loader) return;

  const bar = loader.querySelector(".excel-progress-bar");
  const text = loader.querySelector(".excel-progress-text");
  const title = loader.querySelector(".excel-loader-title");

  if (bar) {
    bar.style.width = percent + "%";
  }

  if (text) {
    text.textContent = percent + "%";
  }

  if (title) {
    title.textContent = message;
  }
}

/* =========================================================
   DOWNLOAD EXCEL REPORT BBM
   3 FRAME + FOTO KM + FOTO BUKTI
========================================================= */

async function downloadTableAsExcel(
  bodyTableId,
  filename,
  includePhoto = false
) {
  // ================= LOADER =================

  let loader = document.getElementById("excelDownloadLoader");

  if (!loader) {
    loader = document.createElement("div");
    loader.id = "excelDownloadLoader";

    loader.innerHTML = `
      <div class="loader-overlay">
        <div class="spinner"></div>
        <p style="margin-top:10px;color:#007ACC;font-weight:bold;">
          Sedang membuat file Excel...
        </p>
      </div>
    `;

    document.body.appendChild(loader);
  }

  loader.style.display = "flex";

  try {
    if (typeof ExcelJS === "undefined") {
      throw new Error("ExcelJS belum dimuat.");
    }

    // ================= AMBIL TIGA FRAME =================

    const frameConfigs = [
      {
        selector: ".frame-left",
        bodyId: "reportLeftBody"
      },
      {
        selector: ".frame-center",
        bodyId: "reportCenterBody"
      },
      {
        selector: ".frame-right",
        bodyId: "reportRightBody"
      }
    ];

    const frames = frameConfigs.map((config) => {
      const frame = document.querySelector(`#report3D ${config.selector}`);

      const tbody = document.getElementById(config.bodyId);

      if (!frame || !tbody) {
        throw new Error(
          "Frame atau tabel " + config.bodyId + " tidak ditemukan."
        );
      }

      const header = Array.from(
        frame.querySelectorAll(".report-table thead th")
      ).map((th) => th.innerText.trim());

      const rows = Array.from(tbody.querySelectorAll("tr"));

      return {
        header,
        rows
      };
    });

    const leftRows = frames[0].rows;
    const centerRows = frames[1].rows;
    const rightRows = frames[2].rows;

    // ================= VALIDASI DATA =================

    if (!leftRows.length) {
      throw new Error("Tidak ada data laporan untuk didownload.");
    }

    if (
      leftRows.length !== centerRows.length ||
      leftRows.length !== rightRows.length
    ) {
      throw new Error("Jumlah baris ketiga frame tidak sama.");
    }

    const headers = [
      ...frames[0].header,
      ...frames[1].header,
      ...frames[2].header
    ];

    // ================= BUAT WORKBOOK =================

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Fuel Efficiency Monitoring System";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Report BBM", {
      views: [{ state: "frozen", ySplit: 1 }]
    });

    sheet.addRow(headers);

    // ================= HEADER STYLE =================

    const headerRow = sheet.getRow(1);

    headerRow.height = 30;

    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF007ACC" }
      };

      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 11
      };

      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true
      };

      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" }
      };
    });

    // ================= FUNGSI NILAI CELL =================

    function getCellValue(cell) {
      if (cell.querySelector("img")) {
        return includePhoto ? "" : "Ada Foto";
      }

      const link = cell.querySelector("a");

      if (link) {
        return link.innerText.trim() || "Foto";
      }

      return cell.innerText.trim();
    }

    // ================= FUNGSI AMBIL FOTO =================

    async function getPhotoBase64(img) {
      if (!img) return null;

      const fileId = img.dataset.driveId || "";

      const urls = [
        img.dataset.displayUrl,
        img.dataset.originalUrl,
        img.currentSrc,
        img.src
      ];

      if (fileId) {
        urls.push(
          `https://lh3.googleusercontent.com/d/${fileId}=w600`,
          `https://drive.google.com/thumbnail?id=${fileId}&sz=w600`,
          `https://drive.google.com/uc?export=view&id=${fileId}`
        );
      }

      const uniqueURLs = [...new Set(urls.filter(Boolean))];

      for (const url of uniqueURLs) {
        try {
          const image = new Image();

          // Harus ditetapkan sebelum src
          image.crossOrigin = "anonymous";

          const loaded = await new Promise((resolve) => {
            image.onload = () => resolve(true);
            image.onerror = () => resolve(false);

            image.src = url;
          });

          if (!loaded) continue;

          if (!image.naturalWidth || !image.naturalHeight) {
            continue;
          }

          const canvas = document.createElement("canvas");

          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;

          const ctx = canvas.getContext("2d");

          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

          // Jika CORS tidak diizinkan, bagian ini akan error
          const base64 = canvas.toDataURL("image/jpeg", 0.9);

          return {
            base64,
            extension: "jpeg"
          };
        } catch (error) {
          console.warn("Gagal mengambil foto:", url, error);
        }
      }

      return null;
    }

    // ================= POSISI KOLOM FOTO =================

    const leftCount = frames[0].header.length;
    const centerCount = frames[1].header.length;

    const rightStartColumn = leftCount + centerCount;

    // ================= LOOP DATA =================

    for (let i = 0; i < leftRows.length; i++) {
      const rowCells = [
        ...Array.from(leftRows[i].querySelectorAll("td")),
        ...Array.from(centerRows[i].querySelectorAll("td")),
        ...Array.from(rightRows[i].querySelectorAll("td"))
      ];

      // Masukkan data teks
      const rowValues = rowCells.map(getCellValue);

      const excelRow = sheet.addRow(rowValues);

      excelRow.height = includePhoto ? 65 : 25;

      // ================= STYLE BODY =================

      excelRow.eachCell((cell) => {
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true
        };

        cell.border = {
          top: {
            style: "thin",
            color: { argb: "FFD9E2F3" }
          },
          bottom: {
            style: "thin",
            color: { argb: "FFD9E2F3" }
          },
          left: {
            style: "thin",
            color: { argb: "FFD9E2F3" }
          },
          right: {
            style: "thin",
            color: { argb: "FFD9E2F3" }
          }
        };
      });

      // ================= FOTO KM DAN FOTO BUKTI =================

      if (includePhoto) {
        const rightCells = Array.from(rightRows[i].querySelectorAll("td"));

        for (let j = 0; j < rightCells.length; j++) {
          const img = rightCells[j].querySelector("img");

          if (!img) continue;

          const columnIndex = rightStartColumn + j;

          try {
            const photo = await getPhotoBase64(img);

            if (!photo) {
              console.warn(
                "Foto tidak berhasil dimasukkan pada baris:",
                i + 1,
                "kolom:",
                headers[columnIndex]
              );

              continue;
            }

            const imageId = workbook.addImage({
              base64: photo.base64,
              extension: photo.extension
            });

            sheet.addImage(imageId, {
              tl: {
                col: columnIndex + 0.15,
                row: i + 1.1
              },

              ext: {
                width: 90,
                height: 55
              },

              editAs: "oneCell"
            });
          } catch (error) {
            console.error("Gagal memasukkan foto Excel:", error);
          }
        }
      }
    }

    // ================= LEBAR KOLOM =================

    sheet.columns.forEach((column, index) => {
      column.width = 22;

      if (
        headers[index] === "Discription" ||
        headers[index] === "Create reservation"
      ) {
        column.width = 30;
      }

      if (headers[index] === "Foto KM" || headers[index] === "Foto Bukti") {
        column.width = 20;
      }
    });

    // ================= FILTER =================

    sheet.autoFilter = {
      from: {
        row: 1,
        column: 1
      },
      to: {
        row: 1,
        column: headers.length
      }
    };

    // ================= PRINT =================

    sheet.pageSetup.orientation = "landscape";
    sheet.pageSetup.fitToPage = true;
    sheet.pageSetup.fitToWidth = 1;
    sheet.pageSetup.fitToHeight = 0;

    // ================= DOWNLOAD =================

    const buffer = await workbook.xlsx.writeBuffer();

    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });

    const date = new Date().toISOString().split("T")[0];

    saveAs(blob, `${filename}_${date}.xlsx`);

    alert("File Excel berhasil dibuat.");
  } catch (error) {
    console.error("DOWNLOAD EXCEL ERROR:", error);

    alert("Gagal download Excel:\n" + error.message);
  } finally {
    loader.style.display = "none";
  }
}

/* =========================================================
   TOMBOL PILIH DOWNLOAD
========================================================= */

function pilihDownloadExcel() {
  const includePhoto = confirm(
    "Klik OK untuk download Excel DENGAN FOTO KM dan FOTO BUKTI.\n\n" +
      "Klik Cancel untuk download TANPA FOTO."
  );

  downloadTableAsExcel("reportLeftBody", "Report_BBM", includePhoto);
}

function syncTableRowHeights() {
  const leftBody = document.getElementById("reportLeftBody");
  const centerBody = document.getElementById("reportCenterBody");
  const rightBody = document.getElementById("reportRightBody");

  if (!leftBody || !centerBody || !rightBody) return;

  const leftRows = leftBody.querySelectorAll("tr");
  const centerRows = centerBody.querySelectorAll("tr");
  const rightRows = rightBody.querySelectorAll("tr");

  // Cari jumlah baris terbanyak
  const maxRows = Math.max(
    leftRows.length,
    centerRows.length,
    rightRows.length
  );

  for (let i = 0; i < maxRows; i++) {
    let maxHeight = 60; // Minimal 60px

    // Cari tinggi tertinggi di baris ke-i dari ketiga tabel
    if (leftRows[i]) maxHeight = Math.max(maxHeight, leftRows[i].offsetHeight);
    if (centerRows[i])
      maxHeight = Math.max(maxHeight, centerRows[i].offsetHeight);
    if (rightRows[i])
      maxHeight = Math.max(maxHeight, rightRows[i].offsetHeight);

    // Paksa semua tabel di baris ke-i agar setinggi maxHeight
    if (leftRows[i]) leftRows[i].style.height = `${maxHeight}px`;
    if (centerRows[i]) centerRows[i].style.height = `${maxHeight}px`;
    if (rightRows[i]) rightRows[i].style.height = `${maxHeight}px`;
  }
}

