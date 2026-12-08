const CSV_PATH = "ksu-enrollment-stats.csv";
const ACADEMIC_YEARS = [2567, 2568, 2569, 2570];
const BACHELOR_NORMAL_LEVEL = "ปริญญาตรี หลักสูตรปกติ";

const state = {
  rows: [],
  facultyFilter: "ALL",
  levelFilter: "ALL",
  yearChart: null,
  facultyChart: null,
};

const els = {
  errorBanner: document.getElementById("errorBanner"),
  facultyFilter: document.getElementById("facultyFilter"),
  levelFilter: document.getElementById("levelFilter"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  filterStatus: document.getElementById("filterStatus"),
  kpiTotalStudents: document.getElementById("kpiTotalStudents"),
  kpiTotalSub: document.getElementById("kpiTotalSub"),
  kpi2569Students: document.getElementById("kpi2569Students"),
  kpi2569Sub: document.getElementById("kpi2569Sub"),
  kpiYoYChange: document.getElementById("kpiYoYChange"),
  kpiYoYSub: document.getElementById("kpiYoYSub"),
  kpiBachelorShare: document.getElementById("kpiBachelorShare"),
  kpiBachelorSub: document.getElementById("kpiBachelorSub"),
  tableCount: document.getElementById("tableCount"),
  programTableBody: document.getElementById("programTableBody"),
};

function formatInt(num) {
  return Number(num || 0).toLocaleString("th-TH");
}

function showError(message) {
  els.errorBanner.textContent = message;
  els.errorBanner.classList.remove("hidden");
}

function normalizeRow(raw) {
  return {
    academic_year: Number(raw.academic_year),
    as_of_date: (raw.as_of_date || "").toString().trim(),
    faculty: (raw.faculty || "").toString().trim(),
    level: (raw.level || "").toString().trim(),
    session: (raw.session || "").toString().trim(),
    program: (raw.program || "").toString().trim(),
    students: Number(raw.students) || 0,
  };
}

function populateFilters(rows) {
  const facultyTotals = new Map();
  const levelTotals = new Map();

  for (const r of rows) {
    facultyTotals.set(r.faculty, (facultyTotals.get(r.faculty) || 0) + r.students);
    levelTotals.set(r.level, (levelTotals.get(r.level) || 0) + r.students);
  }

  const faculties = [...facultyTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const levels = [...levelTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  for (const faculty of faculties) {
    const opt = document.createElement("option");
    opt.value = faculty;
    opt.textContent = faculty;
    els.facultyFilter.appendChild(opt);
  }

  for (const level of levels) {
    const opt = document.createElement("option");
    opt.value = level;
    opt.textContent = level;
    els.levelFilter.appendChild(opt);
  }
}

function getFilteredRows() {
  return state.rows.filter((r) => {
    const matchFaculty = state.facultyFilter === "ALL" || r.faculty === state.facultyFilter;
    const matchLevel = state.levelFilter === "ALL" || r.level === state.levelFilter;
    return matchFaculty && matchLevel;
  });
}

function sumStudents(rows) {
  return rows.reduce((acc, r) => acc + r.students, 0);
}

function updateKPIs(filteredRows) {
  const totalAll = sumStudents(filteredRows);
  const rows2568 = filteredRows.filter((r) => r.academic_year === 2568);
  const rows2569 = filteredRows.filter((r) => r.academic_year === 2569);
  const total2568 = sumStudents(rows2568);
  const total2569 = sumStudents(rows2569);

  // 1. ผู้รายงานตัวรวมจากผลรวมคอลัมน์ students
  els.kpiTotalStudents.textContent = `${formatInt(totalAll)} คน`;
  els.kpiTotalSub.textContent = `จาก ${formatInt(filteredRows.length)} รายการสาขา (ปี 2567–2570)`;

  // 2. ผู้รายงานตัวปีการศึกษา 2569
  els.kpi2569Students.textContent = `${formatInt(total2569)} คน`;
  els.kpi2569Sub.textContent = `เทียบปี 2568 (${formatInt(total2568)} คน)`;

  // 3. ร้อยละการเปลี่ยนแปลงจากปี 2568
  els.kpiYoYChange.classList.remove("is-positive", "is-negative");
  if (total2568 === 0) {
    els.kpiYoYChange.textContent = "–";
    els.kpiYoYSub.textContent = "ไม่มีข้อมูลปี 2568 สำหรับเปรียบเทียบ";
  } else {
    const pctChange = ((total2569 - total2568) / total2568) * 100;
    const sign = pctChange > 0 ? "+" : "";
    els.kpiYoYChange.textContent = `${sign}${pctChange.toFixed(2)}%`;
    if (pctChange > 0) {
      els.kpiYoYChange.classList.add("is-positive");
    } else if (pctChange < 0) {
      els.kpiYoYChange.classList.add("is-negative");
    }
    const diff = total2569 - total2568;
    const diffSign = diff > 0 ? "+" : "";
    els.kpiYoYSub.textContent = `ต่างจากปี 2568 อยู่ ${diffSign}${formatInt(diff)} คน`;
  }

  // 4. สัดส่วนปริญญาตรีหลักสูตรปกติของปี 2569
  // คำนวณภายใต้คณะที่เลือก (และหากเลือกระดับการศึกษาอื่น แสดงสัดส่วนในกลุ่มที่กรองพร้อมระบุฐานเทียบ)
  const facultyRows2569 = state.rows.filter(
    (r) =>
      r.academic_year === 2569 &&
      (state.facultyFilter === "ALL" || r.faculty === state.facultyFilter)
  );
  const facultyTotal2569 = sumStudents(facultyRows2569);
  const bachelorNormal2569 = sumStudents(
    filteredRows.filter(
      (r) => r.academic_year === 2569 && r.level === BACHELOR_NORMAL_LEVEL
    )
  );

  const denominator2569 = state.levelFilter === "ALL" ? total2569 : facultyTotal2569;
  if (denominator2569 === 0) {
    els.kpiBachelorShare.textContent = "–";
    els.kpiBachelorSub.textContent = "ไม่มีข้อมูลปี 2569 ในเงื่อนไขที่เลือก";
  } else {
    const sharePct = (bachelorNormal2569 / denominator2569) * 100;
    els.kpiBachelorShare.textContent = `${sharePct.toFixed(2)}%`;
    els.kpiBachelorSub.textContent = `${formatInt(bachelorNormal2569)} จาก ${formatInt(denominator2569)} คน (ปี 2569)`;
  }
}

function updateYearChart(filteredRows) {
  const totalsByYear = ACADEMIC_YEARS.map((year) =>
    sumStudents(filteredRows.filter((r) => r.academic_year === year))
  );

  const labels = ACADEMIC_YEARS.map((y) =>
    y === 2570 ? `ปี ${y} (ยังไม่สิ้นสุด)` : `ปี ${y}`
  );
  const colors = ACADEMIC_YEARS.map((y) =>
    y === 2570 ? "rgba(14, 165, 233, 0.85)" : "rgba(106, 63, 212, 0.88)"
  );
  const borders = ACADEMIC_YEARS.map((y) =>
    y === 2570 ? "#0284c7" : "#522bb3"
  );

  if (state.yearChart) {
    state.yearChart.data.labels = labels;
    state.yearChart.data.datasets[0].data = totalsByYear;
    state.yearChart.data.datasets[0].backgroundColor = colors;
    state.yearChart.data.datasets[0].borderColor = borders;
    state.yearChart.update();
    return;
  }

  const ctx = document.getElementById("yearChart").getContext("2d");
  state.yearChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "ผู้รายงานตัว (คน)",
          data: totalsByYear,
          backgroundColor: colors,
          borderColor: borders,
          borderWidth: 1.5,
          borderRadius: 8,
          maxBarThickness: 58,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctxItem) => ` ${formatInt(ctxItem.parsed.y)} คน`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 12 },
          },
        },
        y: {
          beginAtZero: true,
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 12 },
            callback: (val) => formatInt(val),
          },
        },
      },
    },
  });
}

function updateFacultyChart(filteredRows) {
  const facultyMap = new Map();
  for (const r of filteredRows) {
    facultyMap.set(r.faculty, (facultyMap.get(r.faculty) || 0) + r.students);
  }

  const sorted = [...facultyMap.entries()].sort((a, b) => b[1] - a[1]);
  const labels = sorted.map(([name]) => name);
  const values = sorted.map(([, total]) => total);

  if (state.facultyChart) {
    state.facultyChart.data.labels = labels;
    state.facultyChart.data.datasets[0].data = values;
    state.facultyChart.update();
    return;
  }

  const ctx = document.getElementById("facultyChart").getContext("2d");
  state.facultyChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "ผู้รายงานตัวรวม (คน)",
          data: values,
          backgroundColor: "rgba(106, 63, 212, 0.84)",
          borderColor: "#522bb3",
          borderWidth: 1.5,
          borderRadius: 8,
          maxBarThickness: 34,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctxItem) => ` ${formatInt(ctxItem.parsed.x)} คน`,
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 12 },
            callback: (val) => formatInt(val),
          },
        },
        y: {
          grid: { display: false },
          ticks: {
            font: { family: "Noto Sans Thai, sans-serif", size: 12 },
          },
        },
      },
    },
  });
}

function updateTable(filteredRows) {
  const sorted = [...filteredRows].sort((a, b) => {
    if (b.academic_year !== a.academic_year) {
      return b.academic_year - a.academic_year;
    }
    return b.students - a.students;
  });

  els.tableCount.textContent = `แสดง ${formatInt(sorted.length)} รายการ`;
  els.programTableBody.innerHTML = "";

  if (sorted.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.className = "empty-row";
    td.textContent = "ไม่พบข้อมูลตามเงื่อนไขตัวกรองที่เลือก";
    tr.appendChild(td);
    els.programTableBody.appendChild(tr);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const r of sorted) {
    const tr = document.createElement("tr");
    const cells = [
      String(r.academic_year),
      r.faculty,
      r.level,
      r.session || "–",
      r.program,
      formatInt(r.students),
    ];
    cells.forEach((text, idx) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (idx === 5) td.className = "num-col";
      tr.appendChild(td);
    });
    frag.appendChild(tr);
  }
  els.programTableBody.appendChild(frag);
}

function renderDashboard() {
  const filteredRows = getFilteredRows();
  els.filterStatus.textContent = `พบ ${formatInt(filteredRows.length)} จาก ${formatInt(state.rows.length)} รายการ`;
  updateKPIs(filteredRows);
  updateYearChart(filteredRows);
  updateFacultyChart(filteredRows);
  updateTable(filteredRows);
}

function bindEvents() {
  els.facultyFilter.addEventListener("change", (e) => {
    state.facultyFilter = e.target.value;
    renderDashboard();
  });

  els.levelFilter.addEventListener("change", (e) => {
    state.levelFilter = e.target.value;
    renderDashboard();
  });

  els.resetFiltersBtn.addEventListener("click", () => {
    state.facultyFilter = "ALL";
    state.levelFilter = "ALL";
    els.facultyFilter.value = "ALL";
    els.levelFilter.value = "ALL";
    renderDashboard();
  });
}

function loadCSV() {
  Papa.parse(CSV_PATH, {
    download: true,
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim(),
    complete: (results) => {
      if (!results.data || results.data.length === 0) {
        showError("ไม่พบข้อมูลในไฟล์ ksu-enrollment-stats.csv");
        return;
      }
      state.rows = results.data
        .map(normalizeRow)
        .filter((r) => Number.isFinite(r.academic_year) && r.academic_year > 0);
      populateFilters(state.rows);
      bindEvents();
      renderDashboard();
    },
    error: (err) => {
      showError(
        `ไม่สามารถโหลดไฟล์ ${CSV_PATH} ได้ (${err?.message || err}) กรุณาเปิดผ่านเว็บเซิร์ฟเวอร์ (เช่น http://localhost)`
      );
    },
  });
}

document.addEventListener("DOMContentLoaded", loadCSV);
