/**
 * assets/js/views.js - View Controllers for QC Daily Reporting System
 */

window.Views = window.Views || {};
var Views = window.Views;

// Helper: Escape HTML
function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Helper: Format Date & Time
function formatDate(dtStr) {
    if (!dtStr) return '-';
    const d = new Date(dtStr);
    return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' });
}
function formatDateTime(dtStr) {
    if (!dtStr) return '-';
    const d = new Date(dtStr);
    return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Helper: Check if user has editor privileges
function isEditorRole(role) {
    return ['Admin', 'Leader QC', 'QA', 'QT', 'Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac', 'OQC Export'].includes(role);
}

// =========================================================================
// 1. DASHBOARD VIEW
// =========================================================================
Views.Dashboard = {
    async render(container) {
        const res = await fetch('api/dashboard.php');
        const data = await res.json();
        if (!data.success) {
            container.innerHTML = `<div class="p-6 text-red-500">Gagal memuat dashboard.</div>`;
            return;
        }

        const kpi = data.kpi;
        const mcState = data.mc_state;
        const assyState = data.assy_state;

        container.innerHTML = `
            <div class="space-y-6">
                <!-- Header Banner -->
                <div class="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
                    <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold mb-2 border border-blue-400/20">
                                <i class="fa-solid fa-calendar-day"></i> Hari Ini: ${formatDate(data.today)}
                            </div>
                            <h1 class="text-2xl md:text-3xl font-extrabold tracking-tight">Dashboard Quality Control</h1>
                            <p class="text-blue-200 text-sm mt-1">Pemantauan real-time operasional harian inspeksi QC, status mesin MC, dan penanganan problem.</p>
                        </div>
                        <div class="flex items-center gap-3">
                            <button onclick="App.navigate('lap_ipqc_proses')" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-lg transition-all flex items-center gap-2">
                                <i class="fa-solid fa-industry"></i> Cek Mesin MC
                            </button>
                            <button onclick="App.navigate('lap_ipqc_assy')" class="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg transition-all flex items-center gap-2">
                                <i class="fa-solid fa-screwdriver-wrench"></i> Cek Meja Assy
                            </button>
                        </div>
                    </div>
                </div>

                <!-- KPI Cards Grid -->
                <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Incoming Hari Ini</span>
                            <div class="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-lg">
                                <i class="fa-solid fa-boxes-packing"></i>
                            </div>
                        </div>
                        <div class="mt-3 flex items-baseline gap-2">
                            <span class="text-2xl font-extrabold text-slate-900">${kpi.incoming_today}</span>
                            <span class="text-xs text-slate-500">inspeksi</span>
                        </div>
                        <div class="mt-2 text-xs text-amber-600 flex items-center gap-1 font-medium">
                            <i class="fa-solid fa-circle-exclamation"></i> ${kpi.incoming_open} status open
                        </div>
                    </div>

                    <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Problem Supplier</span>
                            <div class="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-lg">
                                <i class="fa-solid fa-truck-ramp-box"></i>
                            </div>
                        </div>
                        <div class="mt-3 flex items-baseline gap-2">
                            <span class="text-2xl font-extrabold text-slate-900">${kpi.supplier_prob_open}</span>
                            <span class="text-xs text-red-600 font-semibold">Open issues</span>
                        </div>
                        <div class="mt-2 text-xs text-slate-500 font-medium">
                            Total ${kpi.supplier_prob_total} kasus tercatat
                        </div>
                    </div>

                    <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Reject Hari Ini</span>
                            <div class="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
                                <i class="fa-solid fa-ban"></i>
                            </div>
                        </div>
                        <div class="mt-3 flex items-baseline gap-2">
                            <span class="text-2xl font-extrabold text-slate-900">${kpi.reject_qty_today}</span>
                            <span class="text-xs text-slate-500">pcs total</span>
                        </div>
                        <div class="mt-2 text-xs text-slate-500 font-medium">
                            ${kpi.reject_today} laporan reject terdata
                        </div>
                    </div>

                    <div class="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold uppercase tracking-wider text-slate-500">Keluhan & CAPA</span>
                            <div class="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-lg">
                                <i class="fa-solid fa-shield-halved"></i>
                            </div>
                        </div>
                        <div class="mt-3 flex items-baseline gap-2">
                            <span class="text-2xl font-extrabold text-slate-900">${kpi.complaints_open}</span>
                            <span class="text-xs text-slate-500">Keluhan Open</span>
                        </div>
                        <div class="mt-2 text-xs text-indigo-600 font-medium flex items-center gap-1">
                            <i class="fa-solid fa-list-check"></i> ${kpi.capa_active} CAPA aktif
                        </div>
                    </div>
                </div>

                <!-- Machine & Table Live Status Overview -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Status Mesin Injection MC 01 - 35 -->
                    <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-base font-bold text-slate-800 flex items-center gap-2">
                                    <i class="fa-solid fa-industry text-blue-600"></i> Status Mesin Injection (MC 01 - 35)
                                </h3>
                                <p class="text-xs text-slate-500 mt-0.5">Pemantauan progres inspeksi 3 periode & validasi proses</p>
                            </div>
                            <button onclick="App.navigate('lap_ipqc_proses')" class="text-xs font-bold text-blue-600 hover:text-blue-800">
                                Buka Grid MC &rarr;
                            </button>
                        </div>

                        <!-- Progress Bar & Legend -->
                        <div class="flex h-3 rounded-full overflow-hidden bg-slate-100 mb-4 border border-slate-200">
                            <div class="bg-emerald-500 transition-all" style="width: ${(mcState.green / 35) * 100}%" title="Selesai: ${mcState.green}"></div>
                            <div class="bg-amber-400 transition-all" style="width: ${(mcState.yellow / 35) * 100}%" title="Sedang Check: ${mcState.yellow}"></div>
                            <div class="bg-slate-300 transition-all" style="width: ${(mcState.white / 35) * 100}%" title="Belum Check: ${mcState.white}"></div>
                        </div>

                        <div class="grid grid-cols-3 gap-3 text-center">
                            <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-slate-600 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-white border-2 border-slate-400 inline-block"></span> Belum Check
                                </div>
                                <span class="text-xl font-extrabold text-slate-800">${mcState.white}</span>
                                <span class="text-xs text-slate-500 block">Mesin</span>
                            </div>

                            <div class="bg-amber-50 rounded-xl p-3 border border-amber-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-amber-700 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-amber-400 inline-block"></span> Berlangsung
                                </div>
                                <span class="text-xl font-extrabold text-amber-800">${mcState.yellow}</span>
                                <span class="text-xs text-amber-600 block">Mesin</span>
                            </div>

                            <div class="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-emerald-700 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span> Selesai / Close
                                </div>
                                <span class="text-xl font-extrabold text-emerald-800">${mcState.green}</span>
                                <span class="text-xs text-emerald-600 block">Mesin</span>
                            </div>
                        </div>
                    </div>

                    <!-- Status Meja Assy 01 - 13 -->
                    <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-base font-bold text-slate-800 flex items-center gap-2">
                                    <i class="fa-solid fa-screwdriver-wrench text-indigo-600"></i> Status Meja Assy (01 - 13)
                                </h3>
                                <p class="text-xs text-slate-500 mt-0.5">Pemantauan progres inspeksi assembly 3 periode</p>
                            </div>
                            <button onclick="App.navigate('lap_ipqc_assy')" class="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                                Buka Grid Meja &rarr;
                            </button>
                        </div>

                        <!-- Progress Bar & Legend -->
                        <div class="flex h-3 rounded-full overflow-hidden bg-slate-100 mb-4 border border-slate-200">
                            <div class="bg-emerald-500 transition-all" style="width: ${(assyState.green / 13) * 100}%" title="Selesai: ${assyState.green}"></div>
                            <div class="bg-amber-400 transition-all" style="width: ${(assyState.yellow / 13) * 100}%" title="Sedang Check: ${assyState.yellow}"></div>
                            <div class="bg-slate-300 transition-all" style="width: ${(assyState.white / 13) * 100}%" title="Belum Check: ${assyState.white}"></div>
                        </div>

                        <div class="grid grid-cols-3 gap-3 text-center">
                            <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-slate-600 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-white border-2 border-slate-400 inline-block"></span> Belum Check
                                </div>
                                <span class="text-xl font-extrabold text-slate-800">${assyState.white}</span>
                                <span class="text-xs text-slate-500 block">Meja</span>
                            </div>

                            <div class="bg-amber-50 rounded-xl p-3 border border-amber-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-amber-700 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-amber-400 inline-block"></span> Berlangsung
                                </div>
                                <span class="text-xl font-extrabold text-amber-800">${assyState.yellow}</span>
                                <span class="text-xs text-amber-600 block">Meja</span>
                            </div>

                            <div class="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                                <div class="flex items-center justify-center gap-2 text-xs font-bold text-emerald-700 mb-1">
                                    <span class="w-3 h-3 rounded-full bg-emerald-500 inline-block"></span> Selesai / Close
                                </div>
                                <span class="text-xl font-extrabold text-emerald-800">${assyState.green}</span>
                                <span class="text-xs text-emerald-600 block">Meja</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Charts Section: Pareto Defect & Reject Trend -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Pareto Chart -->
                    <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-base font-bold text-slate-800">Top Jenis NG / Defect (Pareto)</h3>
                                <p class="text-xs text-slate-500">Defect paling dominan yang terdeteksi</p>
                            </div>
                            <span class="text-xs font-semibold px-2.5 py-1 bg-red-50 text-red-600 rounded-lg border border-red-200">Defect Ranking</span>
                        </div>
                        <div class="h-64 relative">
                            <canvas id="chart-pareto-defect"></canvas>
                        </div>
                    </div>

                    <!-- Reject Trend 7 Days -->
                    <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div class="flex items-center justify-between mb-4">
                            <div>
                                <h3 class="text-base font-bold text-slate-800">Trend Temuan Reject (7 Hari Terakhir)</h3>
                                <p class="text-xs text-slate-500">Fluktuasi kuantitas produk reject harian</p>
                            </div>
                            <span class="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg border border-blue-200">Trend Harian</span>
                        </div>
                        <div class="h-64 relative">
                            <canvas id="chart-trend-reject"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Render Charts using Chart.js
        this.renderCharts(data);
    },

    renderCharts(data) {
        // Destroy old instances if exist
        if (App.charts.pareto) App.charts.pareto.destroy();
        if (App.charts.trend) App.charts.trend.destroy();

        // 1. Pareto Defect Chart
        const paretoCtx = document.getElementById('chart-pareto-defect');
        if (paretoCtx) {
            const labels = Object.keys(data.top_defects || {});
            const values = Object.values(data.top_defects || {});

            App.charts.pareto = new Chart(paretoCtx, {
                type: 'bar',
                data: {
                    labels: labels.length ? labels : ['Belum Ada Defect'],
                    datasets: [{
                        label: 'Qty NG',
                        data: values.length ? values : [0],
                        backgroundColor: '#ef4444',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        }

        // 2. Reject Trend Chart
        const trendCtx = document.getElementById('chart-trend-reject');
        if (trendCtx) {
            App.charts.trend = new Chart(trendCtx, {
                type: 'line',
                data: {
                    labels: data.trend_reject?.labels || [],
                    datasets: [{
                        label: 'Total Reject (pcs)',
                        data: data.trend_reject?.values || [],
                        borderColor: '#2563eb',
                        backgroundColor: 'rgba(37, 99, 235, 0.1)',
                        fill: true,
                        tension: 0.3,
                        pointBackgroundColor: '#2563eb',
                        pointRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        }
    }
};

// =========================================================================
// 2. DATABASE MANPOWER QC VIEW
// =========================================================================
Views.ManpowerQC = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Manpower QC</h1>
                        <p class="text-sm text-slate-500">Kelola akun karyawan QC, role jabatan, stamp, mesin MC & meja assy yang dicheck, serta hak akses modul.</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_mp_qc')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_mp_qc')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.ManpowerQC.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Manpower QC
                            </button>
                        ` : ''}
                    </div>
                </div>

                <!-- Filter & Search Card -->
                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="mp-search" oninput="Views.ManpowerQC.loadTable()" placeholder="Cari nama karyawan, username, stamp, atau role..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                </div>

                <!-- Table Container -->
                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Nama MP</th>
                                    <th class="px-4 py-3.5">Username</th>
                                    <th class="px-4 py-3.5">Role</th>
                                    <th class="px-4 py-3.5">Stamp</th>
                                    <th class="px-4 py-3.5">Line MC Yang Dicheck</th>
                                    <th class="px-4 py-3.5">Line Assy Yang Dicheck</th>
                                    <th class="px-4 py-3.5">Akses Modul</th>
                                    ${canEdit ? `<th class="px-4 py-3.5 text-right">Aksi</th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="mp-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat data...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('mp-search')?.value || '';
        const res = await fetch(`api/manpower_qc.php?action=list&search=${encodeURIComponent(search)}`);
        const data = await res.json();
        const tbody = document.getElementById('mp-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-6 text-slate-400">Tidak ada data manpower QC.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map(u => {
            const mcCount = (u.line_mc || []).length;
            const assyCount = (u.line_assy || []).length;
            const permCount = (u.permissions || []).length;

            return `
                <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3.5 font-semibold text-slate-800">${esc(u.nama_mp)}</td>
                    <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(u.username)}</td>
                    <td class="px-4 py-3.5">
                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            ${esc(u.role)}
                        </span>
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            ${esc(u.stamp || '-')}
                        </span>
                        ${u.ttd_photo ? `<img src="${esc(u.ttd_photo)}" class="h-6 mt-1 object-contain border border-slate-200 rounded bg-white px-1" title="TTD Tersimpan" alt="TTD">` : ''}
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="text-xs ${mcCount ? 'text-blue-600 font-semibold' : 'text-slate-400'}">
                            ${mcCount ? `${mcCount} Mesin (MC)` : 'Tidak ada'}
                        </span>
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="text-xs ${assyCount ? 'text-indigo-600 font-semibold' : 'text-slate-400'}">
                            ${assyCount ? `${assyCount} Meja Assy` : 'Tidak ada'}
                        </span>
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded">
                            ${permCount} / 20 Bagian
                        </span>
                    </td>
                    ${canEdit ? `
                        <td class="px-4 py-3.5 text-right whitespace-nowrap">
                            <button onclick="Views.ManpowerQC.openModal(${u.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50" title="Edit Akun">
                                <i class="fa-solid fa-pen-to-square"></i>
                            </button>
                            ${u.id !== App.user.id ? `
                                <button onclick="Views.ManpowerQC.deleteUser(${u.id}, '${esc(u.nama_mp)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1" title="Hapus Akun">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            ` : ''}
                        </td>
                    ` : ''}
                </tr>
            `;
        }).join('');
    },

    async openModal(userId = null) {
        let user = null;
        if (userId) {
            const res = await fetch('api/manpower_qc.php?action=list');
            const data = await res.json();
            user = (data.data || []).find(u => u.id === userId);
        }

        const roles = [
            'Admin', 'Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac',
            'OQC Export', 'Leader QC', 'QA', 'QT', 'Kabag'
        ];

        const allSections = [
            { key: 'dashboard', label: 'Dashboard QC' },
            { key: 'approval_ird', label: 'Approval Document' },
            { key: 'db_mp_qc', label: 'Database Manpower QC' },
            { key: 'db_mp_prod', label: 'Database Manpower Produksi' },
            { key: 'db_customer', label: 'Database Customer' },
            { key: 'db_supplier', label: 'Database Supplier' },
            { key: 'db_incoming', label: 'Database Incoming' },
            { key: 'db_ird', label: 'Database IRD Item' },
            { key: 'db_part_reguler', label: 'Database Part Reguler' },
            { key: 'db_part_export', label: 'Database Part Export' },
            { key: 'db_jenis_ng', label: 'Database Jenis NG' },
            { key: 'db_consumable', label: 'Database Consumable' },
            { key: 'db_alat_ukur', label: 'Database Alat Ukur' },
            { key: 'lap_incoming', label: 'Laporan Incoming' },
            { key: 'lap_ipqc_proses', label: 'Laporan IPQC Proses' },
            { key: 'lap_ipqc_assy', label: 'Laporan IPQC Assy' },
            { key: 'lap_oqc_reguler', label: 'Laporan Outgoing Reguler' },
            { key: 'lap_oqc_aji', label: 'Laporan Outgoing Aji' },
            { key: 'lap_oqc_inoac', label: 'Laporan Outgoing Inoac' },
            { key: 'lap_oqc_export', label: 'Laporan Outgoing Export' },
            { key: 'daftar_reject', label: 'Daftar Reject Harian' },
            { key: 'daftar_problem_supplier', label: 'Daftar Problem Supplier' },
            { key: 'daftar_keluhan_pelanggan', label: 'Daftar Keluhan Pelanggan' },
            { key: 'corrective_action', label: 'Corrective Action' },
            { key: 'preventive_action', label: 'Preventive Action' }
        ];

        const selectedMcs = user ? (user.line_mc || []) : [];
        const selectedAssy = user ? (user.line_assy || []) : [];
        const selectedPerms = user ? (user.permissions || []) : allSections.map(s => s.key);

        // Generate 35 MC Checkboxes
        const mcCheckboxesHtml = Array.from({ length: 35 }, (_, i) => {
            const mcName = `MC ${String(i + 1).padStart(2, '0')}`;
            const checked = selectedMcs.includes(mcName) ? 'checked' : '';
            return `
                <label class="flex items-center gap-1.5 p-1.5 bg-slate-50 hover:bg-blue-50 border rounded text-xs cursor-pointer">
                    <input type="checkbox" name="mc_select" value="${mcName}" ${checked} class="rounded text-blue-600">
                    <span>${mcName}</span>
                </label>
            `;
        }).join('');

        // Generate 13 Meja Assy Checkboxes
        const assyCheckboxesHtml = Array.from({ length: 13 }, (_, i) => {
            const assyName = `Meja Assy ${String(i + 1).padStart(2, '0')}`;
            const checked = selectedAssy.includes(assyName) ? 'checked' : '';
            return `
                <label class="flex items-center gap-1.5 p-1.5 bg-slate-50 hover:bg-indigo-50 border rounded text-xs cursor-pointer">
                    <input type="checkbox" name="assy_select" value="${assyName}" ${checked} class="rounded text-indigo-600">
                    <span>${assyName}</span>
                </label>
            `;
        }).join('');

        // Generate 20 Permissions Checkboxes
        const permsHtml = allSections.map(sec => {
            const checked = selectedPerms.includes(sec.key) ? 'checked' : '';
            return `
                <label class="flex items-center gap-2 p-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-lg text-xs cursor-pointer">
                    <input type="checkbox" name="perm_select" value="${sec.key}" ${checked} class="rounded text-blue-600">
                    <span class="font-medium text-slate-700">${sec.label}</span>
                </label>
            `;
        }).join('');

        Swal.fire({
            title: user ? 'Edit Akun Manpower QC' : 'Tambah Manpower QC Baru',
            width: '850px',
            html: `
                <div class="text-left space-y-4 max-h-[75vh] overflow-y-auto px-1">
                    <input type="hidden" id="form-mp-id" value="${user ? user.id : ''}">
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Lengkap MP <span class="text-red-500">*</span></label>
                            <input id="form-mp-nama" type="text" value="${user ? esc(user.nama_mp) : ''}" placeholder="Contoh: Ahmad Fauzi"
                                   class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Username Login <span class="text-red-500">*</span></label>
                            <input id="form-mp-username" type="text" value="${user ? esc(user.username) : ''}" placeholder="Contoh: qc_ahmad"
                                   class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Role Jabatan <span class="text-red-500">*</span></label>
                            <select id="form-mp-role" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                ${roles.map(r => `<option value="${r}" ${user && user.role === r ? 'selected' : ''}>${r}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Stamp QC</label>
                            <input id="form-mp-stamp" type="text" value="${user ? esc(user.stamp) : ''}" placeholder="Contoh: QC-01"
                                   class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Password ${user ? '(Kosongkan jika tetap)' : '<span class="text-red-500">*</span>'}</label>
                            <input id="form-mp-pass" type="password" placeholder="Password akun"
                                   class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <!-- Upload Foto Tanda Tangan (TTD) -->
                    <div class="border rounded-xl p-3 bg-slate-50/70">
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <span class="text-xs font-bold uppercase text-slate-700 block">Foto Tanda Tangan (TTD) Digital</span>
                                <p class="text-[11px] text-slate-500">Digunakan otomatis pada kolom Sign (Inspected / Approved) di lembar IRD.</p>
                            </div>
                            <div class="flex items-center gap-2">
                                <label class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                                    <i class="fa-solid fa-signature"></i> Upload Foto TTD
                                    <input type="file" accept="image/*" class="hidden" onchange="Views.ManpowerQC.handleUploadTtd(event)">
                                </label>
                                <button type="button" onclick="Views.ManpowerQC.clearTtd()" class="px-2.5 py-1.5 bg-white hover:bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-semibold">
                                    Hapus TTD
                                </button>
                            </div>
                        </div>
                        <input type="hidden" id="form-mp-ttd" value="${user && user.ttd_photo ? esc(user.ttd_photo) : ''}">
                        <div id="form-mp-ttd-preview" class="mt-2 flex items-center gap-3">
                            ${user && user.ttd_photo
                                ? `<img src="${esc(user.ttd_photo)}" class="h-14 border border-slate-200 rounded-lg bg-white p-1 object-contain" alt="Preview TTD"><span class="text-xs text-emerald-700 font-semibold"><i class="fa-solid fa-check-circle mr-1"></i> TTD tersimpan</span>`
                                : `<span class="text-xs text-slate-400 italic">Belum ada foto TTD yang diunggah.</span>`}
                        </div>
                    </div>

                    <!-- Line MC Checklist -->
                    <div class="border rounded-xl p-3 bg-white">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Line Mesin (MC 01 - 35) Yang Dicheck</span>
                            <div class="flex gap-2">
                                <button type="button" onclick="document.querySelectorAll('input[name=mc_select]').forEach(c => c.checked = true)" class="text-[11px] text-blue-600 hover:underline">Pilih Semua</button>
                                <span class="text-slate-300">|</span>
                                <button type="button" onclick="document.querySelectorAll('input[name=mc_select]').forEach(c => c.checked = false)" class="text-[11px] text-slate-500 hover:underline">Hapus Semua</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-5 sm:grid-cols-7 gap-1.5 max-h-36 overflow-y-auto p-1">
                            ${mcCheckboxesHtml}
                        </div>
                    </div>

                    <!-- Line Assy Checklist -->
                    <div class="border rounded-xl p-3 bg-white">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Line Meja Assy (01 - 13) Yang Dicheck</span>
                            <div class="flex gap-2">
                                <button type="button" onclick="document.querySelectorAll('input[name=assy_select]').forEach(c => c.checked = true)" class="text-[11px] text-indigo-600 hover:underline">Pilih Semua</button>
                                <span class="text-slate-300">|</span>
                                <button type="button" onclick="document.querySelectorAll('input[name=assy_select]').forEach(c => c.checked = false)" class="text-[11px] text-slate-500 hover:underline">Hapus Semua</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-28 overflow-y-auto p-1">
                            ${assyCheckboxesHtml}
                        </div>
                    </div>

                    <!-- Permissions Checklist (20 Sections) -->
                    <div class="border rounded-xl p-3 bg-white">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Hak Akses Modul / Section (Checklist)</span>
                            <div class="flex gap-2">
                                <button type="button" onclick="document.querySelectorAll('input[name=perm_select]').forEach(c => c.checked = true)" class="text-[11px] text-blue-600 hover:underline">Pilih Semua</button>
                                <span class="text-slate-300">|</span>
                                <button type="button" onclick="document.querySelectorAll('input[name=perm_select]').forEach(c => c.checked = false)" class="text-[11px] text-slate-500 hover:underline">Hapus Semua</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                            ${permsHtml}
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Akun',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const id = document.getElementById('form-mp-id').value;
                const nama_mp = document.getElementById('form-mp-nama').value.trim();
                const username = document.getElementById('form-mp-username').value.trim();
                const role = document.getElementById('form-mp-role').value;
                const stamp = document.getElementById('form-mp-stamp').value.trim();
                const ttd_photo = document.getElementById('form-mp-ttd')?.value.trim() || '';
                const password = document.getElementById('form-mp-pass').value.trim();

                if (!nama_mp || !username) {
                    Swal.showValidationMessage('Nama MP dan Username wajib diisi!');
                    return false;
                }
                if (!id && !password) {
                    Swal.showValidationMessage('Password wajib diisi untuk pengguna baru!');
                    return false;
                }

                const line_mc = Array.from(document.querySelectorAll('input[name=mc_select]:checked')).map(c => c.value);
                const line_assy = Array.from(document.querySelectorAll('input[name=assy_select]:checked')).map(c => c.value);
                const permissions = Array.from(document.querySelectorAll('input[name=perm_select]:checked')).map(c => c.value);

                return { id, nama_mp, username, role, stamp, ttd_photo, password, line_mc, line_assy, permissions };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/manpower_qc.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.ManpowerQC.loadTable();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    async handleUploadTtd(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('ttd_file', file);
        const previewEl = document.getElementById('form-mp-ttd-preview');
        if (previewEl) previewEl.innerHTML = '<span class="text-xs text-blue-600"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Mengunggah TTD...</span>';
        try {
            const res = await fetch('api/manpower_qc.php?action=upload_ttd', { method: 'POST', body: fd });
            const json = await res.json();
            if (json.success && json.url) {
                const inp = document.getElementById('form-mp-ttd');
                if (inp) inp.value = json.url;
                if (previewEl) {
                    previewEl.innerHTML = `<img src="${esc(json.url)}" class="h-14 border border-slate-200 rounded-lg bg-white p-1 object-contain" alt="Preview TTD"><span class="text-xs text-emerald-700 font-semibold"><i class="fa-solid fa-check-circle mr-1"></i> TTD siap disimpan</span>`;
                }
            } else {
                if (previewEl) previewEl.innerHTML = `<span class="text-xs text-red-600">${esc(json.message || 'Gagal upload TTD')}</span>`;
            }
        } catch (e) {
            if (previewEl) previewEl.innerHTML = `<span class="text-xs text-red-600">Error: ${esc(e.message)}</span>`;
        }
    },

    clearTtd() {
        const inp = document.getElementById('form-mp-ttd');
        if (inp) inp.value = '';
        const previewEl = document.getElementById('form-mp-ttd-preview');
        if (previewEl) previewEl.innerHTML = '<span class="text-xs text-slate-400 italic">TTD dihapus (klik Simpan Akun untuk menerapkan).</span>';
    },

    async deleteUser(userId, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Manpower QC?',
            text: `Apakah Anda yakin ingin menghapus akun ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus'
        });

        if (confirm.isConfirmed) {
            const res = await fetch('api/manpower_qc.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: userId })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.ManpowerQC.loadTable();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 3. DATABASE MANPOWER PRODUKSI VIEW
// =========================================================================
Views.ManpowerProd = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Manpower Produksi</h1>
                        <p class="text-sm text-slate-500">Data operator produksi (Injection / Assy) yang digunakan dalam laporan QC.</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_mp_prod')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_mp_prod')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.ManpowerProd.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Operator Produksi
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="mprod-search" oninput="Views.ManpowerProd.loadTable()" placeholder="Cari nama atau kode operator..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <select id="mprod-role-filter" onchange="Views.ManpowerProd.loadTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                        <option value="">Semua Role (Injection & Assy)</option>
                        <option value="injection">Injection</option>
                        <option value="assy">Assy</option>
                    </select>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Nama MP</th>
                                    <th class="px-4 py-3.5">Kode Operator</th>
                                    <th class="px-4 py-3.5">Role</th>
                                    ${canEdit ? `<th class="px-4 py-3.5 text-right">Aksi</th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="mprod-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="4" class="text-center p-6 text-slate-400">Memuat data...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('mprod-search')?.value || '';
        const role = document.getElementById('mprod-role-filter')?.value || '';
        const res = await fetch(`api/manpower_prod.php?action=list&search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}`);
        const data = await res.json();
        const tbody = document.getElementById('mprod-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center p-6 text-slate-400">Tidak ada data operator produksi.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map(p => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-semibold text-slate-800">${esc(p.nama_mp)}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(p.kode_operator)}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${p.role === 'injection' ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'}">
                        ${esc(p.role.toUpperCase())}
                    </span>
                </td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.ManpowerProd.openModal(${p.id}, '${esc(p.nama_mp)}', '${esc(p.kode_operator)}', '${esc(p.role)}')" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.ManpowerProd.deleteOp(${p.id}, '${esc(p.nama_mp)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(id = null, nama = '', kode = '', role = 'injection') {
        Swal.fire({
            title: id ? 'Edit Operator Produksi' : 'Tambah Operator Produksi',
            width: '560px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Operator <span class="text-red-500">*</span></label>
                            <input id="swal-mp-nama" type="text" value="${nama}" placeholder="Contoh: Budi Santoso" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kode Operator <span class="text-red-500">*</span></label>
                            <input id="swal-mp-kode" type="text" value="${kode}" placeholder="Contoh: OP-INJ-01" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>
                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Role / Bagian</label>
                        <select id="swal-mp-role" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                            <option value="injection" ${role === 'injection' ? 'selected' : ''}>Injection</option>
                            <option value="assy" ${role === 'assy' ? 'selected' : ''}>Assy</option>
                        </select>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Operator',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const nama_mp = document.getElementById('swal-mp-nama').value.trim();
                const kode_operator = document.getElementById('swal-mp-kode').value.trim();
                const r = document.getElementById('swal-mp-role').value;
                if (!nama_mp || !kode_operator) {
                    Swal.showValidationMessage('Nama dan Kode Operator wajib diisi!');
                    return false;
                }
                return { id, nama_mp, kode_operator, role: r };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/manpower_prod.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.ManpowerProd.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    async deleteOp(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Operator?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/manpower_prod.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.ManpowerProd.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 4. DATABASE CUSTOMER VIEW
// =========================================================================
Views.Customer = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Customer</h1>
                        <p class="text-sm text-slate-500">Daftar pelanggan untuk referensi Daftar Reject Harian dan Daftar Keluhan Pelanggan.</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_customer')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_customer')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.Customer.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Customer
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
                    <div class="relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="cust-search" oninput="Views.Customer.loadTable()" placeholder="Cari nama customer..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5 w-16">#</th>
                                <th class="px-4 py-3.5">Nama Customer</th>
                                ${canEdit ? `<th class="px-4 py-3.5 text-right w-28">Aksi</th>` : ''}
                            </tr>
                        </thead>
                        <tbody id="cust-table-body" class="divide-y divide-slate-100 text-slate-700">
                            <tr><td colspan="3" class="text-center p-6 text-slate-400">Memuat data...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('cust-search')?.value || '';
        const res = await fetch(`api/customer.php?action=list&search=${encodeURIComponent(search)}`);
        const data = await res.json();
        const tbody = document.getElementById('cust-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="3" class="text-center p-6 text-slate-400">Tidak ada customer.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map((c, i) => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 text-xs text-slate-400">${i + 1}</td>
                <td class="px-4 py-3.5 font-semibold text-slate-800">${esc(c.nama_customer)}</td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.Customer.openModal(${c.id}, '${esc(c.nama_customer)}')" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.Customer.deleteCust(${c.id}, '${esc(c.nama_customer)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(id = null, nama = '') {
        Swal.fire({
            title: id ? 'Edit Customer' : 'Tambah Customer',
            width: '500px',
            html: `
                <div class="text-left">
                    <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Customer <span class="text-red-500">*</span></label>
                    <input id="swal-cust-nama" type="text" value="${nama}" placeholder="Contoh: PT Astra Honda Motor" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Customer',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const nama_customer = document.getElementById('swal-cust-nama').value.trim();
                if (!nama_customer) {
                    Swal.showValidationMessage('Nama customer wajib diisi!');
                    return false;
                }
                return { id, nama_customer };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/customer.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.Customer.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    async deleteCust(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Customer?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/customer.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.Customer.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 5. DATABASE SUPPLIER VIEW
// =========================================================================
Views.Supplier = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Supplier</h1>
                        <p class="text-sm text-slate-500">Data vendor & supplier dengan kategori Material, Subpart, atau Part.</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_supplier')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_supplier')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.Supplier.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Supplier
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="sup-search" oninput="Views.Supplier.loadTable()" placeholder="Cari nama supplier..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <select id="sup-kategori-filter" onchange="Views.Supplier.loadTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                        <option value="">Semua Kategori (Material, Subpart, Part)</option>
                        <option value="Material">Material</option>
                        <option value="Subpart">Subpart</option>
                        <option value="Part">Part</option>
                    </select>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5">Nama Supplier</th>
                                <th class="px-4 py-3.5">Kategori</th>
                                ${canEdit ? `<th class="px-4 py-3.5 text-right w-28">Aksi</th>` : ''}
                            </tr>
                        </thead>
                        <tbody id="sup-table-body" class="divide-y divide-slate-100 text-slate-700">
                            <tr><td colspan="3" class="text-center p-6 text-slate-400">Memuat data...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('sup-search')?.value || '';
        const kat = document.getElementById('sup-kategori-filter')?.value || '';
        const res = await fetch(`api/supplier.php?action=list&search=${encodeURIComponent(search)}&kategori=${encodeURIComponent(kat)}`);
        const data = await res.json();
        const tbody = document.getElementById('sup-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="3" class="text-center p-6 text-slate-400">Tidak ada supplier.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map(s => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-semibold text-slate-800">${esc(s.nama_supplier)}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.kategori === 'Material' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                s.kategori === 'Subpart' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                    'bg-purple-50 text-purple-700 border border-purple-200'
            }">
                        ${esc(s.kategori)}
                    </span>
                </td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.Supplier.openModal(${s.id}, '${esc(s.nama_supplier)}', '${esc(s.kategori)}')" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.Supplier.deleteSup(${s.id}, '${esc(s.nama_supplier)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(id = null, nama = '', kategori = 'Material') {
        Swal.fire({
            title: id ? 'Edit Supplier' : 'Tambah Supplier',
            width: '520px',
            html: `
                <div class="text-left space-y-3.5">
                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Supplier <span class="text-red-500">*</span></label>
                        <input id="swal-sup-nama" type="text" value="${nama}" placeholder="Contoh: PT Toray Plastics" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                    </div>
                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kategori Supplier <span class="text-red-500">*</span></label>
                        <select id="swal-sup-kat" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                            <option value="Material" ${kategori === 'Material' ? 'selected' : ''}>Material</option>
                            <option value="Subpart" ${kategori === 'Subpart' ? 'selected' : ''}>Subpart</option>
                            <option value="Part" ${kategori === 'Part' ? 'selected' : ''}>Part</option>
                        </select>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Supplier',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const nama_supplier = document.getElementById('swal-sup-nama').value.trim();
                const kat = document.getElementById('swal-sup-kat').value;
                if (!nama_supplier) {
                    Swal.showValidationMessage('Nama supplier wajib diisi!');
                    return false;
                }
                return { id, nama_supplier, kategori: kat };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/supplier.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.Supplier.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    async deleteSup(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Supplier?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/supplier.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.Supplier.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 6. DATABASE INCOMING & LAPORAN HARIAN INCOMING VIEW
// =========================================================================
Views.IncomingItems = {
    activeTab: 'laporan', // 'laporan' or 'database'



    async render(container) {
        const isDatabase = this.activeTab === 'database';

        container.innerHTML = `
        <div class="space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 class="text-2xl font-extrabold text-slate-800">
                        ${isDatabase ? 'Database Incoming' : 'Laporan Incoming QC'}
                    </h1>
                    <p class="text-sm text-slate-500">
                        ${isDatabase
                ? 'Master data item incoming material dan part.'
                : 'Monitoring pemeriksaan harian material dan part incoming.'}
                    </p>
                </div>

                ${!isDatabase ? `
                    <button
                        onclick="Views.IncomingItems.openReportModal()"
                        class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                        <i class="fa-solid fa-plus"></i>
                        Input Laporan Incoming
                    </button>
                ` : ''}
            </div>

            <div id="incoming-tab-content"></div>
        </div>
    `;

        const content = document.getElementById('incoming-tab-content');

        if (isDatabase) {
            await this.renderDatabaseTab(content);
        } else {
            await this.renderReportsTab(content);
        }
    },



    async switchTab(tabName) {
        this.activeTab = tabName;
        const tabLaporan = document.getElementById('inc-tab-laporan');
        const tabDatabase = document.getElementById('inc-tab-database');
        const content = document.getElementById('incoming-tab-content');
        if (!content) return;

        if (tabName === 'laporan') {
            tabLaporan.className = 'px-5 py-3 text-sm font-bold border-b-2 border-blue-600 text-blue-600 flex items-center gap-2';
            tabDatabase.className = 'px-5 py-3 text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-700 flex items-center gap-2';
            await this.renderReportsTab(content);
        } else {
            tabDatabase.className = 'px-5 py-3 text-sm font-bold border-b-2 border-blue-600 text-blue-600 flex items-center gap-2';
            tabLaporan.className = 'px-5 py-3 text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-700 flex items-center gap-2';
            await this.renderDatabaseTab(content);
        }
    },



    showItemSuggestions(keyword = '') {
        const dropdown = document.getElementById('incoming-item-suggestions');
        if (!dropdown) return;

        const search = String(keyword || '').trim().toLowerCase();
        const items = App.cache.incomingItems || [];

        const filtered = items.filter(it => {
            const searchable = [
                it.kode_item,
                it.nama_item,
                it.nomor_item,
                it.nama_supplier,
                it.kategori
            ].join(' ').toLowerCase();

            return !search || searchable.includes(search);
        });

        if (filtered.length === 0) {
            dropdown.innerHTML = `
            <div class="p-3 text-sm text-slate-500">
                Item "${esc(keyword)}" tidak ditemukan.
            </div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(it => `
            <button type="button"
                onmousedown="event.preventDefault()"
                onclick="Views.IncomingItems.selectIncomingItem(${Number(it.id)})"
                class="w-full text-left px-3 py-2.5 border-b hover:bg-blue-50">

                <div class="text-sm font-semibold text-slate-800">
                    ${esc(it.nama_item || it.kode_item)}
                </div>

                <div class="text-xs text-slate-500">
                    ${esc(it.nomor_item || '')} | ${esc(it.nama_supplier || '')}
                </div>
            </button>
        `).join('');
        }

        dropdown.classList.remove('hidden');
    },


    showInstrumentSuggestions(query = '') {
        const dropdown = document.getElementById('inc-ird-alat-suggest');
        if (!dropdown) return;

        const segments = String(query || '').split(',');
        const q = segments[segments.length - 1].trim().toLowerCase();
        const alatList = App.cache.alatUkur || [];

        const candidates = [];
        if (!q || 'visual'.includes(q)) {
            candidates.push({
                label: 'Visual',
                title: 'Visual',
                kode: '',
                serial_no: '',
                subtitle: 'Pemeriksaan Visual'
            });
        }

        alatList.forEach(au => {
            const nama = au.nama_alat_ukur || '';
            const kode = au.kode || '';
            const serial = au.serial_no || '';
            const jenis = au.nama_jenis || '';
            const merk = au.merk || '';
            const haystack = `${nama} ${kode} ${serial} ${jenis} ${merk}`.toLowerCase();
            if (!q || haystack.includes(q)) {
                const label = `${nama}${kode ? ' (' + kode + ')' : ''}${serial ? ' [SN: ' + serial + ']' : ''}`;
                candidates.push({
                    label,
                    title: nama,
                    kode,
                    serial_no: serial,
                    subtitle: [jenis, merk].filter(Boolean).join(' • ')
                });
            }
        });

        const limited = candidates.slice(0, 25);
        if (limited.length === 0) {
            dropdown.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400 italic">Alat ukur tidak ditemukan. Anda tetap dapat mengetik manual.</div>`;
        } else {
            dropdown.innerHTML = limited.map(item => `
                <button type="button"
                        onmousedown="event.preventDefault(); Views.IncomingItems.selectInstrumentSuggestion(${JSON.stringify(item.label).replace(/"/g, '&quot;')})"
                        class="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-slate-800 truncate">${esc(item.title)}</div>
                        ${item.subtitle ? `<div class="text-[10px] text-slate-500 truncate">${esc(item.subtitle)}</div>` : ''}
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        ${item.kode ? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">${esc(item.kode)}</span>` : ''}
                        ${item.serial_no ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono text-[10px]">SN: ${esc(item.serial_no)}</span>` : ''}
                    </div>
                </button>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    },

    selectInstrumentSuggestion(label) {
        const inp = document.getElementById('form-inc-ird-instrument');
        const dropdown = document.getElementById('inc-ird-alat-suggest');
        if (inp && label) {
            const segments = inp.value.split(',').map(s => s.trim());
            const prefix = segments.slice(0, -1).filter(Boolean);
            if (!prefix.includes(label)) {
                prefix.push(label);
            }
            inp.value = prefix.join(', ');
            if (typeof Views.IncomingItems.markIrdFilled === 'function') {
                Views.IncomingItems.markIrdFilled();
            }
        }
        if (dropdown) dropdown.classList.add('hidden');
    },

    appendInstrumentTool(toolName) {
    if (!toolName) return;
    const inp = document.getElementById('form-inc-ird-instrument');
    if (!inp) return;
    const cur = inp.value.trim();
    if (!cur) {
        inp.value = toolName;
    } else {
        const parts = cur.split(',').map(s => s.trim()).filter(Boolean);
        if (!parts.includes(toolName)) {
            parts.push(toolName);
            inp.value = parts.join(', ');
        }
    }
},

onItemCodeInput(value) {
        const hiddenId = document.getElementById('form-inc-item-id');

        if (hiddenId) hiddenId.value = '';

        this.onItemSelected(null);
        this.showItemSuggestions(value);
    },

    selectIncomingItem(itemId) {
        const item = App.cache.incomingItems.find(it => it.id == itemId);
        if (!item) return;

        const input = document.getElementById('form-inc-item-search');
        const hiddenId = document.getElementById('form-inc-item-id');
        const dropdown = document.getElementById('incoming-item-suggestions');

        input.value = item.kode_item;
        hiddenId.value = item.id;

        dropdown.classList.add('hidden');

        this.onItemSelected(item.id);
    },


    // -------------------------------------------------------------
    // Laporan Harian Incoming Tab
    // -------------------------------------------------------------
    async renderReportsTab(container) {
        container.innerHTML = `
            <div class="space-y-4">
                <div id="inc-revision-alert" class="hidden bg-red-50 border-2 border-red-300 rounded-xl p-4 shadow-sm space-y-2"></div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="rep-inc-search" oninput="Views.IncomingItems.loadReportsTable()" placeholder="Cari item, no. lot, atau supplier..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <input type="date" id="rep-inc-date" onchange="Views.IncomingItems.loadReportsTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                    <select id="rep-inc-status" onchange="Views.IncomingItems.loadReportsTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                        <option value="">Semua Status</option>
                        <option value="Open">Open</option>
                        <option value="Close">Close</option>
                    </select>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Tanggal & Waktu</th>
                                    <th class="px-4 py-3.5">Kode / Nama Item</th>
                                    <th class="px-4 py-3.5">Supplier</th>
                                    <th class="px-4 py-3.5">No. Lot</th>
                                    <th class="px-4 py-3.5">No. Surat Jalan</th>
                                    <th class="px-4 py-3.5">Dokumen Pendukung</th>
                                    <th class="px-4 py-3.5">Qty Total</th>
                                    <th class="px-4 py-3.5">Problem & Defect</th>
                                    <th class="px-4 py-3.5">Status</th>
                                    <th class="px-4 py-3.5 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="rep-inc-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="9" class="text-center p-6 text-slate-400">Memuat laporan incoming...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadReportsTable();
    },

    async loadReportsTable() {
        const search = document.getElementById('rep-inc-search')?.value || '';
        const date = document.getElementById('rep-inc-date')?.value || '';
        const status = document.getElementById('rep-inc-status')?.value || '';

        const res = await fetch(`api/incoming.php?action=reports_list&search=${encodeURIComponent(search)}&tanggal=${encodeURIComponent(date)}&status=${encodeURIComponent(status)}`);
        const data = await res.json();
        const tbody = document.getElementById('rep-inc-table-body');
        const alertEl = document.getElementById('inc-revision-alert');
        if (!tbody) return;

        if (alertEl && data.success && Array.isArray(data.data)) {
            const rejectedList = data.data.filter(r => r.ird_approval_status === 'rejected');
            if (rejectedList.length > 0) {
                alertEl.classList.remove('hidden');
                alertEl.innerHTML = `
                    <div class="flex items-center gap-2 text-red-800 font-bold text-sm">
                        <i class="fa-solid fa-triangle-exclamation text-red-600 text-base"></i>
                        <span>Perhatian: Ada ${rejectedList.length} Laporan IRD Incoming yang Ditolak Kabag &amp; Perlu Direvisi!</span>
                    </div>
                    <div class="space-y-1.5">
                        ${rejectedList.map(r => `
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-red-200 rounded-lg px-3 py-2 text-xs">
                                <div>
                                    <span class="font-bold text-slate-800">${esc(r.nama_item)}</span>
                                    <span class="font-mono text-slate-500 ml-1">(Lot: ${esc(r.no_lot)})</span>
                                    <div class="text-red-700 mt-0.5"><i class="fa-solid fa-comment-dots mr-1"></i>Catatan Kabag: <b>${esc(r.ird_approval_note || 'Perlu revisi')}</b></div>
                                </div>
                                <button type="button" onclick="Views.IncomingItems.openReportModal(${r.id})"
                                        class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-xs whitespace-nowrap">
                                    <i class="fa-solid fa-pen-to-square mr-1"></i> Revisi Sekarang
                                </button>
                            </div>
                        `).join('')}
                    </div>
                `;
            } else {
                alertEl.classList.add('hidden');
                alertEl.innerHTML = '';
            }
        }

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="11" class="text-center p-6 text-slate-400">Tidak ada laporan incoming.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit() || App.user.role === 'Incoming QC';
        tbody.innerHTML = data.data.map(r => {
            const problems = r.problem_items || [];
            const hasProb = problems.length > 0;

            // Ambil status dokumen langsung dari kolom database
            const statusIRD = String(r.dokumen_ird || 'T').toUpperCase() === 'Y' ? 'Y' : '-';
            const statusCOA = String(r.dokumen_coa || 'T').toUpperCase() === 'Y' ? 'Y' : '-';

            // Defect tampil '-' jika tidak ada defect
            const probSummary = hasProb
                ? problems.map(p =>
                    `<div class="text-xs text-red-700 font-semibold mb-1">
            ${esc(p.jenis_ng)}: ${esc(p.qty)}
        </div>`
                ).join('')
                : '<span class="text-slate-400">-</span>';

            // Status hanya OPEN atau CLOSE
            const statusValue = String(r.status || 'Open').toLowerCase() === 'close'
                ? 'CLOSE'
                : 'OPEN';

            const irdArr = Array.isArray(r.ird_results) ? r.ird_results : [];
            const hasAnyIrdSample = irdArr.length > 0 && irdArr.some(pt => Array.isArray(pt.samples) && pt.samples.some(s => String(s ?? '').trim() !== ''));
            const hasMasterOrSavedIrd = Boolean(r.master_ird_id) || statusIRD === 'Y' || irdArr.length > 0;
            const hasIrd = statusIRD === 'Y' || irdArr.length > 0;
            const appStatus = r.ird_approval_status || '';
            const isApproved = appStatus === 'approved';
            const isRejected = appStatus === 'rejected';
            const irdNoteBadge = hasMasterOrSavedIrd && !hasAnyIrdSample && !isApproved && !isRejected
                ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200" title="Pemeriksaan IRD belum diisi"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Belum isi IRD</span>`
                : '';
            const appBadge = (hasAnyIrdSample || isApproved || isRejected)
                ? (isApproved
                    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-lock text-[9px]"></i> Approved</span>`
                    : (isRejected
                        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200" title="${esc(r.ird_approval_note || '')}"><i class="fa-solid fa-circle-exclamation text-[9px]"></i> Perlu Revisi</span>`
                        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"><i class="fa-solid fa-clock text-[9px]"></i> Menunggu Kabag</span>`))
                : '';

            return `
                <tr class="hover:bg-slate-50 transition-colors ${isRejected ? 'bg-red-50/40' : ''}">
                    <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 font-medium">${formatDateTime(r.tanggal_waktu)}</td>
                    <td class="px-4 py-3.5">
                        <div class="font-bold text-slate-800">${esc(r.nama_item)}</div>
                        <div class="font-mono text-xs text-slate-500">${esc(r.nomor_item)} (${esc(r.kategori)})</div>
                    </td>
                    <td class="px-4 py-3.5 text-xs font-semibold text-slate-700">${esc(r.nama_supplier)}</td>
                    <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(r.no_lot)}</td>
                    <td class="px-4 py-3.5 font-mono text-xs text-slate-600">
                        ${esc(r.nomor_surat_jalan || '-')}
                    </td>
                    <td class="px-4 py-3.5 min-w-[140px]">
                        <div class="flex flex-col gap-1 text-xs">
                            <div class="flex items-center justify-between">
                                <span class="text-slate-500">IRD:</span>
                                <span class="font-bold ${statusIRD === 'Y' ? 'text-emerald-600' : 'text-slate-400'}">
                                    ${statusIRD}
                                </span>
                            </div>
                            <div class="flex items-center justify-between">
                                <span class="text-slate-500">CoA:</span>
                                <span class="font-bold ${statusCOA === 'Y' ? 'text-emerald-600' : 'text-slate-400'}">
                                    ${statusCOA}
                                </span>
                            </div>
                            ${irdNoteBadge}
                            ${hasIrd ? `
                                ${appBadge}
                                <button type="button" onclick="Views.IRD.openReportSheetModal(${r.id})" 
                                        class="inline-flex items-center justify-center gap-1 px-2 py-0.5 mt-0.5 rounded text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
                                        title="Buka Lembar Resmi FORM-QC-01 REV.03 & Cetak">
                                    <i class="fa-solid fa-file-invoice"></i> Sheet IRD
                                </button>
                            ` : ''}
                        </div>
                    </td>
                    <td class="px-4 py-3.5 font-bold text-slate-800">${r.qty_total} ${esc(r.satuan)}</td>
                    <td class="px-4 py-3.5 max-w-xs">${probSummary}</td>
                    
<td class="px-4 py-3.5 text-center">
    <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${String(r.status || '').toLowerCase() === 'open'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }">
        ${esc(r.status || 'CLOSE').toUpperCase()}
    </span>
</td>

                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        ${canEdit ? `
                            <button onclick="Views.IncomingItems.openReportModal(${r.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50" title="${isApproved ? 'Edit Laporan (Bagian IRD Terkunci)' : 'Edit Laporan'}">
                                <i class="fa-solid fa-pen-to-square"></i>
                            </button>
                            ${isApproved ? `
                                <span class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded ml-1" title="IRD Sudah Di-Approve Kabag (Terkunci)">
                                    <i class="fa-solid fa-lock"></i>
                                </span>
                            ` : `
                                <button onclick="Views.IncomingItems.deleteReport(${r.id})" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1" title="Hapus Laporan">
                                    <i class="fa-solid fa-trash-can"></i>
                                </button>
                            `}
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    },

    // Open Report Modal
    async openReportModal(reportId = null) {
        let rep = null;
        if (reportId) {
            const res = await fetch(`api/incoming.php?action=reports_list`);
            const data = await res.json();
            rep = (data.data || []).find(r => r.id === reportId);
        }

        const itemRes = await fetch('api/incoming.php?action=items_list');
        const itemData = await itemRes.json();

        if (!itemData.success) {
            Swal.fire('Gagal', 'Tidak dapat memuat Database Incoming.', 'error');
            return;
        }

        App.cache.incomingItems = itemData.data || [];
        const items = App.cache.incomingItems || [];

        if (!App.cache.alatUkur || App.cache.alatUkur.length === 0) {
            try {
                const auRes = await fetch('api/alat_ukur.php?action=list');
                const auJson = await auRes.json();
                App.cache.alatUkur = auJson.data || [];
            } catch (e) {
                App.cache.alatUkur = [];
            }
        }
        const alatUkurList = App.cache.alatUkur || [];

        // Ambil data Jenis NG terbaru dari database
        try {
            const ngResponse = await fetch('api/jenis_ng.php?action=list');
            const ngResult = await ngResponse.json();

            if (!ngResult.success) {
                throw new Error('Gagal mengambil Database Jenis NG');
            }

            App.cache.jenisNg = ngResult.data || [];
        } catch (error) {
            console.error('Gagal memuat Jenis NG:', error);

            Swal.fire(
                'Gagal Memuat Data',
                'Database Jenis NG tidak dapat dimuat. Silakan coba kembali.',
                'error'
            );
            return;
        }

        const jenisNgList = App.cache.jenisNg;

        // Ambil waktu lokal komputer setiap kali modal dibuka
        const now = new Date();
        const localNow = new Date(
            now.getTime() - now.getTimezoneOffset() * 60000
        );

        const nowStr = localNow.toISOString().slice(0, 16);

        // Laporan baru menggunakan waktu sekarang.
        // Laporan edit tetap menggunakan waktu laporan sebelumnya.
        const curDate = rep
            ? rep.tanggal_waktu.slice(0, 16)
            : nowStr;

        const isIrdApproved = Boolean(rep && rep.ird_approval_status === 'approved');
        Views.IncomingItems._isIrdApproved = isIrdApproved;

        // Render dynamic modal form
        const incTabs = [{
            label: rep ? (rep.kode_item || 'Item 1') : 'Item 1',
            state: null,
            irdVisited: Boolean(rep && rep.ird_results && rep.ird_results.length > 0),
            irdFilled: Boolean(rep && Array.isArray(rep.ird_results) && rep.ird_results.some(pt => Array.isArray(pt.samples) && pt.samples.some(s => String(s ?? '').trim() !== '')))
        }];
        let activeIncTab = 0;
        let activeIncSection = 'part'; // 'part' | 'ird'

        Swal.fire({
            title: rep ? 'Edit Laporan Harian Incoming' : 'Input Laporan Harian Incoming',
            width: '860px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                    <!-- STICKY TOP BAR: MULTI-ITEM TABS (R / L) & SECTION SWITCHER (PART vs IRD) -->
                    <div class="sticky top-0 z-20 bg-white pt-1 pb-2.5 border-b border-slate-200 space-y-2">
                        <!-- 1. Multi-Item Tabs (seperti Tambah Part di IPQC) -->
                        <div class="flex items-center gap-2 overflow-x-auto pb-1" id="inc-item-tabs">
                            <button type="button" class="inc-tab-btn px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold whitespace-nowrap">
                                Item 1
                            </button>
                            <button type="button" id="inc-add-item-tab" class="px-3 py-1.5 rounded-lg border border-dashed border-blue-400 text-blue-600 hover:bg-blue-50 text-xs font-bold whitespace-nowrap">
                                + Tambah Item
                            </button>
                        </div>

                        <!-- 2. Section Switcher: Data Item / Part vs Pemeriksaan IRD -->
                        <div class="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl" id="inc-section-tabs">
                            <button type="button"
                                    id="inc-tab-sec-part"
                                    onclick="Views.IncomingItems.switchSection('part')"
                                    class="py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all bg-white text-blue-700 shadow-xs">
                                <i class="fa-solid fa-box-open"></i>
                                <span>Data Item / Part</span>
                            </button>
                            <button type="button"
                                    id="inc-tab-sec-ird"
                                    onclick="Views.IncomingItems.switchSection('ird')"
                                    class="py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all text-slate-600 hover:text-slate-900">
                                <i class="fa-solid fa-file-circle-check"></i>
                                <span>Pemeriksaan IRD</span>
                                <span id="inc-section-ird-badge" class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">Belum Ada</span>
                            </button>
                        </div>
                    </div>

                    <input type="hidden" id="form-inc-id" value="${rep ? rep.id : ''}">

                    <!-- SECTION 1: DATA ITEM / PART -->
                    <div id="inc-section-part" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Tanggal & Waktu (Otomatis)</label>
                                <input id="form-inc-dt" type="datetime-local" value="${curDate}" readonly tabindex="-1" class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm mt-1 bg-slate-100 text-slate-600 cursor-not-allowed pointer-events-none select-none">
                            </div>

                            <div class="relative">
                                <label class="text-xs font-bold text-slate-600 uppercase">
                                    Kode Item / Nama Item <span class="text-red-500">*</span>
                                </label>
                                <input
                                    id="form-inc-item-search"
                                    type="text"
                                    autocomplete="off"
                                    value="${rep ? esc(rep.kode_item || '') : ''}"
                                    placeholder="Ketik nama item, nomor item, atau supplier..."
                                    onfocus="Views.IncomingItems.showItemSuggestions(this.value)"
                                    oninput="Views.IncomingItems.onItemCodeInput(this.value)"
                                    class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">
                                <div
                                    id="incoming-item-suggestions"
                                    class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-64 overflow-y-auto z-[99999] text-left">
                                </div>
                                <input
                                    type="hidden"
                                    id="form-inc-item-id"
                                    value="${rep ? rep.incoming_item_id : ''}">
                            </div>
                        </div>

                        <!-- Auto-filled display box -->
                        <div class="bg-blue-50/70 border border-blue-200 rounded-xl p-3 grid grid-cols-3 gap-2 text-xs">
                            <div>
                                <span class="text-slate-500 block">Nomor Item:</span>
                                <span id="auto-nomor-item" class="font-bold text-slate-800">${rep ? esc(rep.nomor_item) : '-'}</span>
                            </div>
                            <div>
                                <span class="text-slate-500 block">Kategori:</span>
                                <span id="auto-kategori" class="font-bold text-blue-700">${rep ? esc(rep.kategori) : '-'}</span>
                            </div>
                            <div>
                                <span class="text-slate-500 block">Supplier:</span>
                                <span id="auto-supplier" class="font-bold text-slate-800">${rep ? esc(rep.nama_supplier) : '-'}</span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">
                                    No. Lot <span class="text-red-500">*</span>
                                </label>
                                <input
                                    id="form-inc-lot"
                                    type="text"
                                    value="${rep ? esc(rep.no_lot) : ''}"
                                    placeholder="Contoh: LOT-202611-01"
                                    class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>

                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">
                                    No. Surat Jalan <span class="text-red-500">*</span>
                                </label>
                                <input
                                    id="form-inc-surat-jalan"
                                    type="text"
                                    value="${rep ? esc(rep.nomor_surat_jalan || '') : ''}"
                                    placeholder="Masukkan nomor surat jalan"
                                    class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>

                            <div class="md:col-span-2">
                                <label class="text-xs font-bold text-slate-600 uppercase">
                                    Dokumen Pendukung
                                </label>
                                <div class="grid grid-cols-2 gap-3 mt-1">
                                    <div class="border border-slate-200 rounded-lg p-3">
                                        <label class="text-xs font-semibold text-slate-600">
                                            IRD (Inspection Result Data)
                                        </label>
                                        <select id="form-inc-ird"
                                            class="w-full mt-2 px-3 py-2 border rounded-lg text-sm">
                                            <option value="Y" ${rep?.dokumen_ird === 'Y' ? 'selected' : ''}>Y - Ada</option>
                                            <option value="T" ${!rep || rep.dokumen_ird !== 'Y' ? 'selected' : ''}>T - Tidak Ada</option>
                                        </select>
                                    </div>
                                    <div class="border border-slate-200 rounded-lg p-3">
                                        <label class="text-xs font-semibold text-slate-600">
                                            CoA (Certificate of Analysis)
                                        </label>
                                        <select id="form-inc-coa"
                                            class="w-full mt-2 px-3 py-2 border rounded-lg text-sm">
                                            <option value="Y" ${rep?.dokumen_coa === 'Y' ? 'selected' : ''}>Y - Ada</option>
                                            <option value="T" ${!rep || rep.dokumen_coa !== 'Y' ? 'selected' : ''}>T - Tidak Ada</option>
                                        </select>
                                    </div>
                                </div>
                                <p class="text-[11px] text-slate-500 mt-1">
                                    Pilih Y jika dokumen tersedia dan T jika tidak tersedia.
                                </p>
                            </div>

                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">
                                    Qty Total & Satuan <span class="text-red-500">*</span>
                                </label>
                                <div class="flex gap-2 mt-1">
                                    <input
                                        id="form-inc-qty"
                                        type="number"
                                        step="any"
                                        value="${rep ? rep.qty_total : ''}"
                                        placeholder="0"
                                        class="w-full px-3 py-2 border rounded-lg text-sm">
                                    <select id="form-inc-satuan"
                                        class="w-24 px-2 py-2 border rounded-lg text-sm">
                                        <option value="pcs" ${rep && rep.satuan === 'pcs' ? 'selected' : ''}>pcs</option>
                                        <option value="kg" ${rep && rep.satuan === 'kg' ? 'selected' : ''}>kg</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <!-- Problem & Qty Flexible Repeater -->
                        <div class="border rounded-xl p-3.5 bg-slate-50">
                            <div class="flex items-center justify-between mb-2">
                                <div>
                                    <span class="text-xs font-bold uppercase text-slate-700">Problem & Qty Defect</span>
                                    <p class="text-[11px] text-slate-500">Jika ada defect, data otomatis masuk ke Daftar Problem Supplier.</p>
                                </div>
                                <button type="button" onclick="Views.IncomingItems.addProblemRow()" class="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold flex items-center gap-1">
                                    <i class="fa-solid fa-plus"></i> Tambah Defect
                                </button>
                            </div>
                            <div id="problem-rows-container" class="space-y-2">
                                <!-- Populated dynamically -->
                            </div>
                        </div>

                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Informasi Masalah (Bebas / Keterangan)</label>
                            <textarea id="form-inc-info" rows="2" placeholder="Catatan informasi masalah jika ada..." class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">${rep ? esc(rep.informasi_masalah) : ''}</textarea>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Tindakan</label>
                                <input id="form-inc-tindakan" type="text" value="${rep ? esc(rep.tindakan) : ''}" placeholder="Tindakan yang diambil (contoh: Return / Sortir)" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Status Pengecekan</label>
                                <select id="form-inc-status" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">
                                    <option value="Open" ${rep && rep.status === 'Open' ? 'selected' : ''}>Open</option>
                                    <option value="Close" ${rep && rep.status === 'Close' ? 'selected' : ''}>Close</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 2: KHUSUS PEMERIKSAAN IRD (FORM-QC-01 REV.03) -->
                    <div id="inc-section-ird" class="hidden space-y-3">
                        ${isIrdApproved ? `
                            <div class="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-800 flex items-start gap-2">
                                <i class="fa-solid fa-lock text-emerald-600 mt-0.5"></i>
                                <div>
                                    <b>IRD Sudah Di-Approve Kabag:</b> Data laporan pada tab <b>Data Item / Part</b> masih dapat diedit, namun hasil <b>Pemeriksaan IRD</b> terkunci dan tidak dapat diubah.
                                </div>
                            </div>
                        ` : ''}
                        ${rep && rep.ird_approval_status === 'rejected' ? `
                            <div class="bg-red-50 border border-red-300 rounded-xl p-3 text-xs text-red-800 flex items-start gap-2">
                                <i class="fa-solid fa-triangle-exclamation text-red-600 mt-0.5"></i>
                                <div>
                                    <b>Revisi Diminta Kabag:</b> ${esc(rep.ird_approval_note || 'Perlu revisi hasil IRD.')}
                                </div>
                            </div>
                        ` : ''}
                        <div id="inc-ird-empty-state" class="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center bg-slate-50/70 space-y-2">
                            <i class="fa-solid fa-file-circle-question text-3xl text-slate-300"></i>
                            <div class="text-sm font-bold text-slate-600">Belum Ada Standar IRD untuk Item Ini</div>
                            <p class="text-xs text-slate-400 max-w-md mx-auto">
                                Pilih <b>Kode Item / Nama Item</b> pada tab <b>Data Item / Part</b> terlebih dahulu. Jika item memiliki Master IRD (Form-QC-01), tabel pemeriksaan sampel IRD akan muncul di sini.
                            </p>
                        </div>

                        <div id="inc-ird-inspection-panel" class="hidden border-2 border-blue-200 rounded-xl p-3.5 bg-blue-50/40 space-y-3 transition-all">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-blue-200/80 pb-2">
                                <div>
                                    <span class="text-xs font-black uppercase text-blue-900 tracking-wider flex items-center gap-1.5">
                                        <i class="fa-solid fa-file-circle-check text-blue-600 text-sm"></i>
                                        STANDAR PEMERIKSAAN IRD (<span id="inc-ird-form-code" class="font-mono">FORM-QC-01 REV.03</span>)
                                    </span>
                                    <p class="text-[11px] text-blue-700">Poin pemeriksaan mutu sampel dan panduan visual gambar ilustrasi kemasan/label.</p>
                                </div>
                                <div class="flex items-center gap-2">
                                    <button type="button" onclick="Views.IncomingItems.setAllIrdSamples('OK')" 
                                            class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1 transition-all">
                                        <i class="fa-solid fa-check-double"></i> Set Semua Sample OK
                                    </button>
                                    <button type="button" onclick="Views.IncomingItems.previewIrdSheetFromModal()" 
                                            class="px-2.5 py-1 bg-white hover:bg-slate-100 text-blue-700 border border-blue-300 rounded-lg text-xs font-bold shadow-xs flex items-center gap-1 transition-all">
                                        <i class="fa-solid fa-eye"></i> Lembar IRD
                                    </button>
                                </div>
                            </div>

                            <!-- Gambar Ilustrasi Box -->
                            <div id="inc-ird-photos-box" class="space-y-1.5 hidden">
                                <span class="text-[11px] font-extrabold uppercase text-slate-700 flex items-center gap-1">
                                    <i class="fa-solid fa-images text-indigo-500"></i> Panduan Ilustrasi Produk / Kemasan / Label:
                                </span>
                                <div id="inc-ird-photos-list" class="flex flex-wrap gap-2.5 p-2 bg-white rounded-lg border border-blue-200">
                                    <!-- Populated dynamically -->
                                </div>
                            </div>

                            <!-- Tabel Point-point & 5 Sample Checker -->
                            <div class="border border-blue-200 rounded-xl overflow-x-auto bg-white shadow-xs">
                                <table class="w-full text-left text-xs">
                                    <thead class="bg-blue-100/70 text-blue-900 font-bold border-b border-blue-200">
                                        <tr>
                                            <th class="px-2 py-2 w-8 text-center">No</th>
                                            <th class="px-3 py-2 w-1/4">Item Checked</th>
                                            <th class="px-2.5 py-2 w-20 text-center">Methode</th>
                                            <th class="px-3 py-2">Standard Spesifikasi</th>
                                            <th class="px-1.5 py-2 text-center w-10">S-1</th>
                                            <th class="px-1.5 py-2 text-center w-10">S-2</th>
                                            <th class="px-1.5 py-2 text-center w-10">S-3</th>
                                            <th class="px-1.5 py-2 text-center w-10">S-4</th>
                                            <th class="px-1.5 py-2 text-center w-10">S-5</th>
                                            <th class="px-2 py-2 text-center w-16">JUDGMENT</th>
                                        </tr>
                                    </thead>
                                    <tbody id="inc-ird-table-body" class="divide-y divide-slate-100">
                                        <!-- Populated dynamically -->
                                    </tbody>
                                </table>
                            </div>

                            <!-- Instrument (Database Alat Ukur) & Note IRD -->
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-blue-200/70">
                                <div class="relative">
                                    <label class="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                        No. Instrument Inspection (Database Alat Ukur)
                                    </label>
                                    <input id="form-inc-ird-instrument"
                                           type="text"
                                           autocomplete="off"
                                           value="${rep ? esc(rep.ird_instrument || '') : ''}"
                                           placeholder="Ketik kode alat, nomor seri, atau nama alat..."
                                           onfocus="Views.IncomingItems.showInstrumentSuggestions(this.value)"
                                           oninput="Views.IncomingItems.showInstrumentSuggestions(this.value)"
                                           onblur="setTimeout(() => document.getElementById('inc-ird-alat-suggest')?.classList.add('hidden'), 150)"
                                           class="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none">
                                    <div id="inc-ird-alat-suggest"
                                         class="hidden absolute z-50 left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                        Note / Catatan IRD
                                    </label>
                                    <textarea id="form-inc-ird-note"
                                              rows="1"
                                              placeholder="Catatan pemeriksaan IRD (diisi di laporan harian)..."
                                              class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white">${rep ? esc(rep.ird_note || '') : ''}</textarea>
                                </div>
                            </div>

                            <!-- Keputusan Akhir Footer -->
                            <div class="flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-600 px-1 gap-2">
                                <div class="text-slate-500">
                                    Inspected By (Otomatis): <b class="text-slate-800">${esc(App.user?.nama_mp || '-')}</b>
                                </div>
                                <div class="flex items-center gap-2">
                                    <span class="font-bold">Keputusan Akhir IRD:</span>
                                    <span id="inc-ird-overall-badge" class="px-2 py-0.5 rounded-full font-black text-xs bg-emerald-100 text-emerald-800 border border-emerald-300">
                                        OK
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Laporan',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                Views.IncomingItems.activeIrd = null;
                Views.IncomingItems.markIrdFilled = () => {
                    if (incTabs[activeIncTab]) incTabs[activeIncTab].irdFilled = true;
                };
                Views.IncomingItems._applyIrdApprovedLock = () => {
                    if (!Views.IncomingItems._isIrdApproved) return;
                    const panel = document.getElementById('inc-ird-inspection-panel');
                    if (!panel) return;
                    const setAllBtn = panel.querySelector('button[onclick*="setAllIrdSamples"]');
                    if (setAllBtn) setAllBtn.classList.add('hidden');
                    panel.querySelectorAll('.sample-val-inp, .sample-toggle-btn, #form-inc-ird-alat-picker, #form-inc-ird-instrument, #form-inc-ird-note').forEach(el => {
                        el.disabled = true;
                        el.classList.add('opacity-60', 'cursor-not-allowed');
                    });
                };
                const secIrdEl = document.getElementById('inc-section-ird');
                if (secIrdEl && !isIrdApproved) {
                    secIrdEl.addEventListener('click', (e) => {
                        if (e.target.closest('.sample-toggle-btn, button[onclick*="setAllIrdSamples"]')) {
                            Views.IncomingItems.markIrdFilled();
                        }
                    });
                    secIrdEl.addEventListener('input', (e) => {
                        if (e.target.closest('.sample-val-inp, #form-inc-ird-instrument, #form-inc-ird-note')) {
                            Views.IncomingItems.markIrdFilled();
                        }
                    });
                    secIrdEl.addEventListener('change', (e) => {
                        if (e.target.closest('#form-inc-ird-alat-picker')) {
                            Views.IncomingItems.markIrdFilled();
                        }
                    });
                }
                Views.IncomingItems.switchSection = (sec) => {
                    activeIncSection = sec;
                    const secPart = document.getElementById('inc-section-part');
                    const secIrd = document.getElementById('inc-section-ird');
                    const btnPart = document.getElementById('inc-tab-sec-part');
                    const btnIrd = document.getElementById('inc-tab-sec-ird');
                    if (!secPart || !secIrd || !btnPart || !btnIrd) return;

                    if (sec === 'ird') {
                        if (incTabs[activeIncTab]) incTabs[activeIncTab].irdVisited = true;
                        secPart.classList.add('hidden');
                        secIrd.classList.remove('hidden');
                        btnIrd.className = 'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all bg-white text-blue-700 shadow-xs';
                        btnPart.className = 'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all text-slate-600 hover:text-slate-900';
                    } else {
                        secIrd.classList.add('hidden');
                        secPart.classList.remove('hidden');
                        btnPart.className = 'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all bg-white text-blue-700 shadow-xs';
                        btnIrd.className = 'py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all text-slate-600 hover:text-slate-900';
                    }
                };

                const collectIrdFromDom = () => {
                    const ird_id = Views.IncomingItems.activeIrd ? Views.IncomingItems.activeIrd.id : null;
                    const ird_results = [];
                    const irdRows = document.querySelectorAll('.ird-sample-row');
                    if (irdRows.length > 0) {
                        irdRows.forEach((row, idx) => {
                            const item_checked = row.getAttribute('data-item') || '';
                            const methode = row.getAttribute('data-methode') || 'Visual';
                            const standard = row.getAttribute('data-standard') || '-';
                            const sampleEls = row.querySelectorAll('.sample-val-inp, .sample-toggle-btn');
                            const samples = Array.from(sampleEls).map(el => (
                                el.classList.contains('sample-val-inp') ? el.value : (el.innerText || el.textContent || '')
                            ).trim());
                            const judgment = row.querySelector('.row-judgment')?.innerText.trim() || 'O';
                            ird_results.push({ no: idx + 1, item_checked, methode, standard, samples, judgment });
                        });
                    }
                    const ird_overall_judgment = irdRows.length > 0
                        ? (document.getElementById('inc-ird-overall-badge')?.innerText.trim() || 'OK')
                        : 'OK';
                    return { ird_id, ird_results, ird_overall_judgment };
                };

                const captureIncTab = () => {
                    const problem_items = [];
                    document.querySelectorAll('.problem-row-item').forEach(row => {
                        const ng = row.querySelector('.prob-ng-select')?.value || '';
                        const q = parseFloat(row.querySelector('.prob-qty-input')?.value) || 0;
                        if (ng || q > 0) problem_items.push({ jenis_ng: ng, qty: q });
                    });
                    const irdData = collectIrdFromDom();
                    return {
                        id: document.getElementById('form-inc-id')?.value || '',
                        tanggal_waktu: document.getElementById('form-inc-dt')?.value || curDate,
                        incoming_item_id: document.getElementById('form-inc-item-id')?.value || '',
                        item_search: document.getElementById('form-inc-item-search')?.value || '',
                        nomor_item: document.getElementById('auto-nomor-item')?.innerText || '-',
                        kategori: document.getElementById('auto-kategori')?.innerText || '-',
                        nama_supplier: document.getElementById('auto-supplier')?.innerText || '-',
                        no_lot: document.getElementById('form-inc-lot')?.value.trim() || '',
                        nomor_surat_jalan: document.getElementById('form-inc-surat-jalan')?.value.trim() || '',
                        dokumen_ird: document.getElementById('form-inc-ird')?.value || 'T',
                        dokumen_coa: document.getElementById('form-inc-coa')?.value || 'T',
                        qty_total: document.getElementById('form-inc-qty')?.value || '',
                        satuan: document.getElementById('form-inc-satuan')?.value || 'pcs',
                        problem_items,
                        informasi_masalah: document.getElementById('form-inc-info')?.value.trim() || '',
                        tindakan: document.getElementById('form-inc-tindakan')?.value.trim() || '',
                        status: document.getElementById('form-inc-status')?.value || 'Open',
                        ird_id: irdData.ird_id,
                        ird_results: irdData.ird_results,
                        ird_overall_judgment: irdData.ird_overall_judgment,
                        ird_instrument: document.getElementById('form-inc-ird-instrument')?.value.trim() || '',
                        ird_note: document.getElementById('form-inc-ird-note')?.value.trim() || ''
                    };
                };

                const restoreIncTab = async (st) => {
                    document.getElementById('form-inc-id').value = st.id || '';
                    document.getElementById('form-inc-dt').value = st.tanggal_waktu || curDate;
                    document.getElementById('form-inc-item-search').value = st.item_search || '';
                    document.getElementById('form-inc-item-id').value = st.incoming_item_id || '';
                    document.getElementById('auto-nomor-item').innerText = st.nomor_item || '-';
                    document.getElementById('auto-kategori').innerText = st.kategori || '-';
                    document.getElementById('auto-supplier').innerText = st.nama_supplier || '-';
                    document.getElementById('form-inc-lot').value = st.no_lot || '';
                    document.getElementById('form-inc-surat-jalan').value = st.nomor_surat_jalan || '';
                    document.getElementById('form-inc-ird').value = st.dokumen_ird || 'T';
                    document.getElementById('form-inc-coa').value = st.dokumen_coa || 'T';
                    document.getElementById('form-inc-qty').value = st.qty_total !== undefined ? st.qty_total : '';
                    document.getElementById('form-inc-satuan').value = st.satuan || 'pcs';
                    document.getElementById('form-inc-info').value = st.informasi_masalah || '';
                    document.getElementById('form-inc-tindakan').value = st.tindakan || '';
                    document.getElementById('form-inc-status').value = st.status || 'Open';
                    const instInp = document.getElementById('form-inc-ird-instrument');
                    if (instInp) instInp.value = st.ird_instrument || '';
                    const noteInp = document.getElementById('form-inc-ird-note');
                    if (noteInp) noteInp.value = st.ird_note || '';

                    const probContainer = document.getElementById('problem-rows-container');
                    if (probContainer) {
                        probContainer.innerHTML = '';
                        if (Array.isArray(st.problem_items) && st.problem_items.length > 0) {
                            st.problem_items.forEach(p => Views.IncomingItems.addProblemRow(p.jenis_ng, p.qty));
                        }
                    }

                    if (st.incoming_item_id) {
                        await Views.IncomingItems.loadIrdForItem(st.incoming_item_id, st.ird_results && st.ird_results.length > 0 ? st.ird_results : null);
                    } else {
                        await Views.IncomingItems.loadIrdForItem(null);
                    }
                };

                const tabsEl = document.getElementById('inc-item-tabs');
                const renderIncTabs = () => {
                    if (!tabsEl) return;
                    tabsEl.innerHTML = '';
                    incTabs.forEach((tab, index) => {
                        const wrap = document.createElement('div');
                        wrap.className = 'inline-flex items-center gap-1';

                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = [
                            'inc-tab-btn px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5',
                            index === activeIncTab
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        ].join(' ');
                        btn.textContent = tab.label || `Item ${index + 1}`;
                        btn.dataset.tabIndex = index;
                        wrap.appendChild(btn);

                        if (incTabs.length > 1 && index > 0) {
                            const del = document.createElement('button');
                            del.type = 'button';
                            del.className = 'inc-del-tab-btn px-1.5 py-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs transition-colors';
                            del.dataset.delIndex = index;
                            del.title = 'Hapus tab item ini';
                            del.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                            wrap.appendChild(del);
                        }
                        tabsEl.appendChild(wrap);
                    });

                    const addBtn = document.createElement('button');
                    addBtn.type = 'button';
                    addBtn.id = 'inc-add-item-tab';
                    addBtn.className = 'px-3 py-1.5 rounded-lg border border-dashed border-blue-400 text-blue-600 hover:bg-blue-50 text-xs font-bold whitespace-nowrap';
                    addBtn.textContent = '+ Tambah Item';
                    tabsEl.appendChild(addBtn);
                };

                Views.IncomingItems._onIncItemChanged = (item) => {
                    if (incTabs[activeIncTab]) {
                        incTabs[activeIncTab].label = item
                            ? (item.kode_item || item.nama_item || `Item ${activeIncTab + 1}`)
                            : `Item ${activeIncTab + 1}`;
                        renderIncTabs();
                    }
                };

                if (tabsEl) {
                    tabsEl.addEventListener('click', async (event) => {
                        const addBtn = event.target.closest('#inc-add-item-tab');
                        if (addBtn) {
                            event.preventDefault();
                            event.stopPropagation();
                            incTabs[activeIncTab].state = captureIncTab();
                            const curSt = incTabs[activeIncTab].state;
                            const blankState = {
                                id: '',
                                tanggal_waktu: curSt.tanggal_waktu || curDate,
                                incoming_item_id: '',
                                item_search: '',
                                nomor_item: '-',
                                kategori: '-',
                                nama_supplier: '-',
                                no_lot: '',
                                nomor_surat_jalan: curSt.nomor_surat_jalan || '',
                                dokumen_ird: 'T',
                                dokumen_coa: curSt.dokumen_coa || 'T',
                                qty_total: '',
                                satuan: curSt.satuan || 'pcs',
                                problem_items: [],
                                informasi_masalah: '',
                                tindakan: '',
                                status: 'Open',
                                ird_id: null,
                                ird_results: [],
                                ird_overall_judgment: 'OK',
                                ird_instrument: '',
                                ird_note: ''
                            };
                            incTabs.push({ label: `Item ${incTabs.length + 1}`, state: blankState, irdVisited: false, irdFilled: false });
                            activeIncTab = incTabs.length - 1;
                            await restoreIncTab(blankState);
                            Views.IncomingItems.switchSection('part');
                            renderIncTabs();
                            return;
                        }

                        const delBtn = event.target.closest('.inc-del-tab-btn');
                        if (delBtn) {
                            event.preventDefault();
                            event.stopPropagation();
                            const delIdx = Number(delBtn.dataset.delIndex);
                            if (incTabs.length <= 1 || Number.isNaN(delIdx)) return;
                            if (delIdx !== activeIncTab) {
                                incTabs[activeIncTab].state = captureIncTab();
                            }
                            incTabs.splice(delIdx, 1);
                            if (activeIncTab >= incTabs.length) activeIncTab = incTabs.length - 1;
                            await restoreIncTab(incTabs[activeIncTab].state);
                            renderIncTabs();
                            return;
                        }

                        const tabBtn = event.target.closest('.inc-tab-btn');
                        if (tabBtn) {
                            event.preventDefault();
                            const nextIndex = Number(tabBtn.dataset.tabIndex);
                            if (Number.isNaN(nextIndex) || nextIndex === activeIncTab || !incTabs[nextIndex]) return;
                            incTabs[activeIncTab].state = captureIncTab();
                            activeIncTab = nextIndex;
                            await restoreIncTab(incTabs[nextIndex].state);
                            renderIncTabs();
                        }
                    });
                }

                const existingProblems = rep ? (rep.problem_items || []) : [];
                if (existingProblems.length > 0) {
                    existingProblems.forEach(p =>
                        Views.IncomingItems.addProblemRow(p.jenis_ng, p.qty)
                    );
                }

                if (rep) {
                    Views.IncomingItems.selectIncomingItem(rep.incoming_item_id);
                    if (rep.ird_results && rep.ird_results.length > 0) {
                        Views.IncomingItems.loadIrdForItem(rep.incoming_item_id, rep.ird_results);
                    }
                }
                incTabs[0].state = captureIncTab();
                renderIncTabs();

                // Simpan helper agar preConfirm dapat membaca seluruh tab
                Views.IncomingItems._captureActiveIncTab = () => {
                    incTabs[activeIncTab].state = captureIncTab();
                    return incTabs;
                };
                Views.IncomingItems._switchIncTabAndFocus = async (idx, targetSection = 'part') => {
                    if (idx !== activeIncTab && incTabs[idx]) {
                        incTabs[activeIncTab].state = captureIncTab();
                        activeIncTab = idx;
                        await restoreIncTab(incTabs[idx].state);
                        renderIncTabs();
                    }
                    Views.IncomingItems.switchSection(targetSection);
                };
            },
            preConfirm: async () => {
                const allTabs = Views.IncomingItems._captureActiveIncTab
                    ? Views.IncomingItems._captureActiveIncTab()
                    : [];

                const payloads = [];
                for (let i = 0; i < allTabs.length; i++) {
                    const st = allTabs[i].state;
                    const tabTitle = allTabs[i].label || `Item ${i + 1}`;
                    if (!st.incoming_item_id || !st.no_lot || !st.nomor_surat_jalan) {
                        if (Views.IncomingItems._switchIncTabAndFocus) {
                            await Views.IncomingItems._switchIncTabAndFocus(i, 'part');
                        }
                        Swal.showValidationMessage(
                            `${tabTitle}: Kode Item, No. Lot, dan No. Surat Jalan wajib diisi!`
                        );
                        return false;
                    }
                    const cleanProblems = (st.problem_items || []).filter(p => p.jenis_ng && p.qty > 0);
                    const hasTypedInstrument = Boolean(st.ird_instrument && st.ird_instrument.trim() !== '' && st.ird_instrument.trim() !== '-');
                    const isSavingOnIrdTab = (i === activeIncTab && activeIncSection === 'ird');
                    const shouldSaveIrd = Boolean(allTabs[i].irdFilled || isSavingOnIrdTab || (allTabs[i].irdVisited && hasTypedInstrument) || Views.IncomingItems._isIrdApproved);
                    payloads.push({
                        id: st.id || '',
                        tanggal_waktu: st.tanggal_waktu,
                        incoming_item_id: st.incoming_item_id,
                        no_lot: st.no_lot,
                        nomor_surat_jalan: st.nomor_surat_jalan,
                        dokumen_ird: st.dokumen_ird,
                        dokumen_coa: st.dokumen_coa,
                        qty_total: parseFloat(st.qty_total) || 0,
                        satuan: st.satuan,
                        problem_items: cleanProblems,
                        informasi_masalah: st.informasi_masalah,
                        tindakan: st.tindakan,
                        status: st.status,
                        ird_id: shouldSaveIrd ? (st.ird_id || (rep && i === 0 ? rep.ird_id : null)) : null,
                        ird_results: shouldSaveIrd ? (st.ird_results || []) : [],
                        ird_overall_judgment: shouldSaveIrd ? (st.ird_overall_judgment || 'OK') : 'OK',
                        ird_instrument: shouldSaveIrd ? (st.ird_instrument || '') : '',
                        ird_note: shouldSaveIrd ? (st.ird_note || '') : ''
                    });
                }

                return { items: payloads };
            }
        }).then(async (result) => {
            if (!result.isConfirmed) return;

            try {
                const itemsToSave = result.value?.items || [];
                let lastProblemId = null;
                let anyProblem = false;
                let lastMessage = '';

                for (let i = 0; i < itemsToSave.length; i++) {
                    const payload = {
                        ...itemsToSave[i],
                        idempotency_token: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 10)}`
                    };

                    const res = await fetch('api/incoming.php?action=report_save', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify(payload)
                    });

                    const responseText = await res.text();
                    let data;
                    try {
                        data = JSON.parse(responseText);
                    } catch (parseError) {
                        throw new Error(`Respons server bukan JSON (HTTP ${res.status}). Periksa error PHP pada api/incoming.php.`);
                    }

                    if (!res.ok || !data.success) {
                        throw new Error(data.message || `Gagal menyimpan laporan item ${i + 1} (HTTP ${res.status}).`);
                    }

                    lastMessage = data.message || lastMessage;
                    if (data.has_problem && data.problem_supplier_id) {
                        anyProblem = true;
                        lastProblemId = data.problem_supplier_id;
                    }
                }

                await Views.IncomingItems.loadReportsTable();

                if (anyProblem && lastProblemId) {
                    const followUp = await Swal.fire({
                        icon: 'success',
                        title: 'Laporan Berhasil Disimpan!',
                        text: itemsToSave.length > 1
                            ? `${itemsToSave.length} item laporan incoming berhasil disimpan. Data defect otomatis masuk ke Daftar Problem Supplier.`
                            : (lastMessage || 'Data defect otomatis masuk ke Daftar Problem Supplier.'),
                        showCancelButton: true,
                        confirmButtonText: '<i class="fa-solid fa-camera mr-1"></i> Upload Foto Ilustrasi',
                        cancelButtonText: 'Nanti Saja',
                        confirmButtonColor: '#2563eb'
                    });

                    if (followUp.isConfirmed) {
                        App.navigate('daftar_problem_supplier');
                        setTimeout(() => {
                            Views.ProblemSupplier.openModal(lastProblemId);
                        }, 400);
                    }
                } else {
                    await Swal.fire({
                        icon: 'success',
                        title: 'Berhasil!',
                        text: itemsToSave.length > 1
                            ? `${itemsToSave.length} item laporan incoming berhasil disimpan.`
                            : (lastMessage || 'Laporan Incoming berhasil disimpan.'),
                        confirmButtonColor: '#2563eb'
                    });
                }
            } catch (error) {
                console.error('Incoming Report Save Error:', error);
                await Swal.fire({
                    icon: 'error',
                    title: 'Gagal Menyimpan Laporan!',
                    text: error.message || 'Terjadi kesalahan saat menyimpan data.',
                    confirmButtonColor: '#ef4444'
                });
            }
        });
},

    // When item is selected in modal, auto fill details & update document options


    showInstrumentSuggestions(query = '') {
        const dropdown = document.getElementById('inc-ird-alat-suggest');
        if (!dropdown) return;

        const segments = String(query || '').split(',');
        const q = segments[segments.length - 1].trim().toLowerCase();
        const alatList = App.cache.alatUkur || [];

        const candidates = [];
        if (!q || 'visual'.includes(q)) {
            candidates.push({
                label: 'Visual',
                title: 'Visual',
                kode: '',
                serial_no: '',
                subtitle: 'Pemeriksaan Visual'
            });
        }

        alatList.forEach(au => {
            const nama = au.nama_alat_ukur || '';
            const kode = au.kode || '';
            const serial = au.serial_no || '';
            const jenis = au.nama_jenis || '';
            const merk = au.merk || '';
            const haystack = `${nama} ${kode} ${serial} ${jenis} ${merk}`.toLowerCase();
            if (!q || haystack.includes(q)) {
                const label = `${nama}${kode ? ' (' + kode + ')' : ''}${serial ? ' [SN: ' + serial + ']' : ''}`;
                candidates.push({
                    label,
                    title: nama,
                    kode,
                    serial_no: serial,
                    subtitle: [jenis, merk].filter(Boolean).join(' • ')
                });
            }
        });

        const limited = candidates.slice(0, 25);
        if (limited.length === 0) {
            dropdown.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400 italic">Alat ukur tidak ditemukan. Anda tetap dapat mengetik manual.</div>`;
        } else {
            dropdown.innerHTML = limited.map(item => `
                <button type="button"
                        onmousedown="event.preventDefault(); Views.IncomingItems.selectInstrumentSuggestion(${JSON.stringify(item.label).replace(/"/g, '&quot;')})"
                        class="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-slate-800 truncate">${esc(item.title)}</div>
                        ${item.subtitle ? `<div class="text-[10px] text-slate-500 truncate">${esc(item.subtitle)}</div>` : ''}
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        ${item.kode ? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">${esc(item.kode)}</span>` : ''}
                        ${item.serial_no ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono text-[10px]">SN: ${esc(item.serial_no)}</span>` : ''}
                    </div>
                </button>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    },

    selectInstrumentSuggestion(label) {
        const inp = document.getElementById('form-inc-ird-instrument');
        const dropdown = document.getElementById('inc-ird-alat-suggest');
        if (inp && label) {
            const segments = inp.value.split(',').map(s => s.trim());
            const prefix = segments.slice(0, -1).filter(Boolean);
            if (!prefix.includes(label)) {
                prefix.push(label);
            }
            inp.value = prefix.join(', ');
            if (typeof Views.IncomingItems.markIrdFilled === 'function') {
                Views.IncomingItems.markIrdFilled();
            }
        }
        if (dropdown) dropdown.classList.add('hidden');
    },

    appendInstrumentTool(toolName) {
    if (!toolName) return;
    const inp = document.getElementById('form-inc-ird-instrument');
    if (!inp) return;
    const cur = inp.value.trim();
    if (!cur) {
        inp.value = toolName;
    } else {
        const parts = cur.split(',').map(s => s.trim()).filter(Boolean);
        if (!parts.includes(toolName)) {
            parts.push(toolName);
            inp.value = parts.join(', ');
        }
    }
},

onItemCodeInput(value) {
    const hiddenId = document.getElementById('form-inc-item-id');

    // Kosongkan ID dan informasi item sebelum item dipilih
    if (hiddenId) hiddenId.value = '';

    this.onItemSelected(null);

    // Jalankan pencarian setiap kali pengguna mengetik
    this.showItemSuggestions(value);
},



appendInstrumentTool(toolName) {
    if (!toolName) return;
    const inp = document.getElementById('form-inc-ird-instrument');
    if (!inp) return;
    const cur = inp.value.trim();
    if (!cur) {
        inp.value = toolName;
    } else {
        const parts = cur.split(',').map(s => s.trim()).filter(Boolean);
        if (!parts.includes(toolName)) {
            parts.push(toolName);
            inp.value = parts.join(', ');
        }
    }
},

onItemCodeInput(value) {
    const hiddenId = document.getElementById('form-inc-item-id');

    // Kosongkan ID dan informasi item sebelum item dipilih
    if (hiddenId) hiddenId.value = '';

    this.onItemSelected(null);

    // Jalankan pencarian setiap kali pengguna mengetik
    this.showItemSuggestions(value);
},



onItemSelected(itemId) {
    const item = App.cache.incomingItems.find(it => it.id == itemId);

    const nomorEl = document.getElementById('auto-nomor-item');
    const katEl = document.getElementById('auto-kategori');
    const supEl = document.getElementById('auto-supplier');

    if (!nomorEl || !katEl || !supEl) return;

    if (!item) {
        nomorEl.innerText = '-';
        katEl.innerText = '-';
        supEl.innerText = '-';
        if (typeof Views.IncomingItems._onIncItemChanged === 'function') {
            Views.IncomingItems._onIncItemChanged(null);
        }
        Views.IncomingItems.loadIrdForItem(null);
        return;
    }

    nomorEl.innerText = item.nomor_item || '-';
    katEl.innerText = item.kategori || '-';
    supEl.innerText = item.nama_supplier || '-';
    if (typeof Views.IncomingItems._onIncItemChanged === 'function') {
        Views.IncomingItems._onIncItemChanged(item);
    }

    Views.IncomingItems.loadIrdForItem(item.id);
},

activeIrd: null,

    async loadIrdForItem(itemId, existingResults = null) {
    const panel = document.getElementById('inc-ird-inspection-panel');
    const emptyState = document.getElementById('inc-ird-empty-state');
    const secBadge = document.getElementById('inc-section-ird-badge');
    if (!panel) return;

    if (!itemId) {
        panel.classList.add('hidden');
        if (emptyState) emptyState.classList.remove('hidden');
        if (secBadge) {
            secBadge.innerText = 'Belum Ada';
            secBadge.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600';
        }
        Views.IncomingItems.activeIrd = null;
        return;
    }

    try {
        const res = await fetch(`api/ird.php?action=get_by_item&item_id=${itemId}`);
        const json = await res.json();

        if (json.success && json.found && json.data) {
            Views.IncomingItems.activeIrd = json.data;
            panel.classList.remove('hidden');
            if (emptyState) emptyState.classList.add('hidden');

            // Auto set dokumen IRD to 'Y'
            const irdDocSelect = document.getElementById('form-inc-ird');
            if (irdDocSelect) irdDocSelect.value = 'Y';

            const formCodeEl = document.getElementById('inc-ird-form-code');
            if (formCodeEl) formCodeEl.innerText = `${json.data.form_code} Rev.${json.data.rev_no}`;

            const instEl = document.getElementById('inc-ird-instrument-display');
            if (instEl) instEl.innerHTML = `No. Instrument Inspection: <span class="font-bold font-mono text-slate-800">${esc(json.data.instrument_inspection || 'Visual')}</span>`;

            // Render Photos
            const photosBox = document.getElementById('inc-ird-photos-box');
            const photosList = document.getElementById('inc-ird-photos-list');
            if (photosBox && photosList) {
                if (json.data.illustrations && json.data.illustrations.length > 0) {
                    photosBox.classList.remove('hidden');
                    photosList.innerHTML = json.data.illustrations.map(url => `
                            <div class="relative group cursor-pointer border border-slate-200 rounded-lg overflow-hidden bg-slate-50 hover:shadow-md transition-all"
                                 onclick="Views.IRD.previewSingleImage('${esc(url)}')">
                                <img src="${esc(url)}" class="h-16 w-24 object-cover">
                                <div class="absolute inset-0 bg-blue-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold">
                                    <i class="fa-solid fa-magnifying-glass-plus"></i>
                                </div>
                            </div>
                        `).join('');
                } else {
                    photosBox.classList.add('hidden');
                }
            }

            // Render Points with Samples
            Views.IncomingItems.renderIrdPoints(json.data.point_checks || [], existingResults);
        } else {
            panel.classList.add('hidden');
            if (emptyState) emptyState.classList.remove('hidden');
            if (secBadge) {
                secBadge.innerText = 'Tidak Ada';
                secBadge.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600';
            }
            Views.IncomingItems.activeIrd = null;
        }
    } catch (e) {
        console.warn('Error fetching IRD for item:', e);
    }
},

renderIrdPoints(pointChecks, existingResults = null) {
    const tbody = document.getElementById('inc-ird-table-body');
    if (!tbody) return;

    let rowsHtml = '';

    pointChecks.forEach((p, idx) => {
        let stdList = [];
        if (Array.isArray(p.standards) && p.standards.length > 0) {
            stdList = p.standards.map(s => typeof s === 'string' ? { standard: s } : s);
        } else if (p.standard) {
            const lines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            stdList = lines.map(l => ({ standard: l }));
        }
        if (stdList.length === 0) stdList = [{ standard: '-' }];

        const rowSpan = stdList.length;

        stdList.forEach((stdObj, sIdx) => {
            const stdText = stdObj.standard || '';
            const rule = (typeof parseStandardRule === 'function') ? parseStandardRule(stdText) : { min: null, max: null, type: 'visual', badge: '' };
            const minVal = stdObj.min !== undefined && stdObj.min !== null ? stdObj.min : rule.min;
            const maxVal = stdObj.max !== undefined && stdObj.max !== null ? stdObj.max : rule.max;
            const targetVal = stdObj.target !== undefined && stdObj.target !== null ? stdObj.target : rule.target;
            const isNumeric = (stdObj.type && stdObj.type !== 'visual') || (rule && rule.type !== 'visual') || (minVal !== null && minVal !== undefined && minVal !== '') || (maxVal !== null && maxVal !== undefined && maxVal !== '');

            let existing = null;
            if (existingResults && Array.isArray(existingResults)) {
                existing = existingResults.find(er => er.item_checked === p.item_checked && (er.standard === stdText || er.sub_idx === sIdx));
                if (!existing && sIdx === 0) {
                    existing = existingResults.find(er => er.item_checked === p.item_checked || er.no === (idx + 1));
                }
            }

            let samples = existing && existing.samples ? existing.samples : (isNumeric && targetVal !== null && targetVal !== undefined ? [targetVal, targetVal, targetVal, targetVal, targetVal] : ['OK', 'OK', 'OK', 'OK', 'OK']);
            let judgment = existing && existing.judgment ? existing.judgment : 'O';

            const renderCells = () => [0, 1, 2, 3, 4].map(sNum => {
                const sVal = samples[sNum] !== undefined && samples[sNum] !== null ? samples[sNum] : (isNumeric && targetVal !== null && targetVal !== undefined ? targetVal : 'OK');
                if (isNumeric) {
                    return `
                        <td class="px-1 py-1 text-center">
                            <input type="text"
                                   class="sample-val-inp w-12 py-1 px-1 border border-slate-300 rounded text-xs text-center font-mono font-semibold"
                                   value="${esc(sVal)}"
                                   placeholder="S-${sNum + 1}"
                                   oninput="Views.IncomingItems.validateSampleInput(this)">
                        </td>
                    `;
                } else {
                    return `
                        <td class="px-1 py-1.5 text-center">
                            <button type="button" 
                                    onclick="Views.IncomingItems.toggleSample(this)"
                                    class="sample-toggle-btn w-10 py-1 rounded font-bold text-[11px] transition-all ${sVal === 'NG' ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'}">
                                ${esc(sVal) || 'OK'}
                            </button>
                        </td>
                    `;
                }
            }).join('');

            if (sIdx === 0) {
                rowsHtml += `
                    <tr class="ird-sample-row hover:bg-blue-50/30 transition-colors"
                        data-idx="${idx}"
                        data-subidx="${sIdx}"
                        data-item="${esc(p.item_checked)}"
                        data-methode="${esc(p.methode)}"
                        data-standard="${esc(stdText)}"
                        data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                        data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                        data-target="${targetVal !== null && targetVal !== undefined ? targetVal : ''}"
                        data-stdtype="${stdObj.type || rule.type || 'visual'}">
                        <td rowspan="${rowSpan}" class="px-2 py-2 text-center font-bold text-slate-500 align-middle bg-white border-r border-slate-100">${idx + 1}</td>
                        <td rowspan="${rowSpan}" class="px-3 py-2 font-semibold text-slate-800 align-middle bg-white border-r border-slate-100">${esc(p.item_checked)}</td>
                        <td rowspan="${rowSpan}" class="px-2.5 py-2 text-center text-slate-600 font-medium align-middle bg-white border-r border-slate-100">${esc(p.methode)}</td>
                        <td class="px-3 py-2 text-slate-700 font-mono text-xs">
                            <div>${esc(stdText)}</div>
                            ${isNumeric ? `<span class="inline-block text-[10px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded mt-0.5">${(minVal !== null && maxVal !== null && minVal !== '' && maxVal !== '') ? `Range: [${minVal} ~ ${maxVal}]` : (rule.badge || '')}</span>` : ''}
                        </td>
                        ${renderCells()}
                        <td class="px-2 py-2 text-center font-black text-sm row-judgment ${judgment === 'O' ? 'text-emerald-700' : 'text-red-600'}">
                            ${judgment}
                        </td>
                    </tr>
                `;
            } else {
                rowsHtml += `
                    <tr class="ird-sample-row hover:bg-blue-50/30 transition-colors"
                        data-idx="${idx}"
                        data-subidx="${sIdx}"
                        data-item="${esc(p.item_checked)}"
                        data-methode="${esc(p.methode)}"
                        data-standard="${esc(stdText)}"
                        data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                        data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                        data-target="${targetVal !== null && targetVal !== undefined ? targetVal : ''}"
                        data-stdtype="${stdObj.type || rule.type || 'visual'}">
                        <td class="px-3 py-2 text-slate-700 font-mono text-xs">
                            <div>${esc(stdText)}</div>
                            ${isNumeric ? `<span class="inline-block text-[10px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded mt-0.5">${(minVal !== null && maxVal !== null && minVal !== '' && maxVal !== '') ? `Range: [${minVal} ~ ${maxVal}]` : (rule.badge || '')}</span>` : ''}
                        </td>
                        ${renderCells()}
                        <td class="px-2 py-2 text-center font-black text-sm row-judgment ${judgment === 'O' ? 'text-emerald-700' : 'text-red-600'}">
                            ${judgment}
                        </td>
                    </tr>
                `;
            }
        });
    });

    tbody.innerHTML = rowsHtml;
    tbody.querySelectorAll('.sample-val-inp').forEach(inp => {
        if (inp.value) Views.IncomingItems.validateSampleInput(inp);
    });
    Views.IncomingItems.recalculateOverallIrdJudgment();
    if (typeof Views.IncomingItems._applyIrdApprovedLock === 'function') {
        Views.IncomingItems._applyIrdApprovedLock();
    }
},

validateSampleInput(input) {
    const row = input.closest('.ird-sample-row');
    if (!row) return;

    const minStr = row.dataset.min;
    const maxStr = row.dataset.max;
    const minVal = minStr !== '' && minStr !== undefined ? parseFloat(minStr) : null;
    const maxVal = maxStr !== '' && maxStr !== undefined ? parseFloat(maxStr) : null;
    const stdType = row.dataset.stdtype || 'visual';

    const val = input.value.trim();
    if (!val || val === '-') {
        input.classList.remove('border-red-500', 'bg-red-50', 'text-red-700', 'border-emerald-500', 'bg-emerald-50', 'text-emerald-800');
    } else {
        const res = (typeof evaluateMeasurement === 'function') ? evaluateMeasurement(val, minVal, maxVal, stdType) : 'OK';
        if (res === 'NG') {
            input.classList.remove('border-emerald-500', 'bg-emerald-50', 'text-emerald-800');
            input.classList.add('border-red-500', 'bg-red-50', 'text-red-700', 'font-bold');
        } else {
            input.classList.remove('border-red-500', 'bg-red-50', 'text-red-700');
            input.classList.add('border-emerald-500', 'bg-emerald-50', 'text-emerald-800', 'font-bold');
        }
    }

    let hasNg = false;
    row.querySelectorAll('.sample-val-inp').forEach(inp => {
        const v = inp.value.trim();
        if (v && (typeof evaluateMeasurement === 'function') && evaluateMeasurement(v, minVal, maxVal, stdType) === 'NG') {
            hasNg = true;
        }
    });
    row.querySelectorAll('.sample-toggle-btn').forEach(b => {
        if (b.innerText.trim() === 'NG') hasNg = true;
    });

    const judgmentEl = row.querySelector('.row-judgment');
    if (judgmentEl) {
        if (hasNg) {
            judgmentEl.innerText = 'X';
            judgmentEl.className = 'px-2 py-2 text-center font-black text-sm row-judgment text-red-600';
        } else {
            judgmentEl.innerText = 'O';
            judgmentEl.className = 'px-2 py-2 text-center font-black text-sm row-judgment text-emerald-700';
        }
    }

    Views.IncomingItems.recalculateOverallIrdJudgment();
    if (typeof Views.IncomingItems._applyIrdApprovedLock === 'function') {
        Views.IncomingItems._applyIrdApprovedLock();
    }
},

toggleSample(btn) {
    if (btn.innerText.trim() === 'OK') {
        btn.innerText = 'NG';
        btn.className = 'sample-toggle-btn w-10 py-1 rounded font-bold text-[11px] transition-all bg-red-600 text-white';
    } else {
        btn.innerText = 'OK';
        btn.className = 'sample-toggle-btn w-10 py-1 rounded font-bold text-[11px] transition-all bg-emerald-100 text-emerald-800 hover:bg-emerald-200';
    }

    const row = btn.closest('.ird-sample-row');
    const minStr = row.dataset.min;
    const maxStr = row.dataset.max;
    const minVal = minStr !== '' && minStr !== undefined ? parseFloat(minStr) : null;
    const maxVal = maxStr !== '' && maxStr !== undefined ? parseFloat(maxStr) : null;
    const stdType = row.dataset.stdtype || 'visual';

    let hasNg = false;
    row.querySelectorAll('.sample-toggle-btn').forEach(b => {
        if (b.innerText.trim() === 'NG') hasNg = true;
    });
    row.querySelectorAll('.sample-val-inp').forEach(inp => {
        const v = inp.value.trim();
        if (v && (typeof evaluateMeasurement === 'function') && evaluateMeasurement(v, minVal, maxVal, stdType) === 'NG') {
            hasNg = true;
        }
    });

    const judgmentEl = row.querySelector('.row-judgment');
    if (judgmentEl) {
        if (hasNg) {
            judgmentEl.innerText = 'X';
            judgmentEl.className = 'px-2 py-2 text-center font-black text-sm row-judgment text-red-600';
        } else {
            judgmentEl.innerText = 'O';
            judgmentEl.className = 'px-2 py-2 text-center font-black text-sm row-judgment text-emerald-700';
        }
    }

    Views.IncomingItems.recalculateOverallIrdJudgment();
    if (typeof Views.IncomingItems._applyIrdApprovedLock === 'function') {
        Views.IncomingItems._applyIrdApprovedLock();
    }
},

setAllIrdSamples(status = 'OK') {
    document.querySelectorAll('.sample-toggle-btn').forEach(btn => {
        btn.innerText = status;
        if (status === 'OK') {
            btn.className = 'sample-toggle-btn w-10 py-1 rounded font-bold text-[11px] transition-all bg-emerald-100 text-emerald-800 hover:bg-emerald-200';
        } else {
            btn.className = 'sample-toggle-btn w-10 py-1 rounded font-bold text-[11px] transition-all bg-red-600 text-white';
        }
    });

    document.querySelectorAll('.ird-sample-row').forEach(row => {
        const targetVal = row.dataset.target || '';
        row.querySelectorAll('.sample-val-inp').forEach(inp => {
            if (status === 'OK') {
                inp.value = targetVal || 'OK';
            } else {
                inp.value = 'NG';
            }
            Views.IncomingItems.validateSampleInput(inp);
        });

        const judgmentEl = row.querySelector('.row-judgment');
        if (judgmentEl) {
            judgmentEl.innerText = status === 'OK' ? 'O' : 'X';
            judgmentEl.className = status === 'OK'
                ? 'px-2 py-2 text-center font-black text-sm row-judgment text-emerald-700'
                : 'px-2 py-2 text-center font-black text-sm row-judgment text-red-600';
        }
    });

    Views.IncomingItems.recalculateOverallIrdJudgment();
    if (typeof Views.IncomingItems._applyIrdApprovedLock === 'function') {
        Views.IncomingItems._applyIrdApprovedLock();
    }
},

recalculateOverallIrdJudgment() {
    const judgments = Array.from(document.querySelectorAll('.row-judgment')).map(el => el.innerText.trim());
    const overallBadge = document.getElementById('inc-ird-overall-badge');
    const secBadge = document.getElementById('inc-section-ird-badge');
    const hasNg = judgments.includes('X');

    if (overallBadge) {
        if (hasNg) {
            overallBadge.innerText = 'NG';
            overallBadge.className = 'px-2 py-0.5 rounded-full font-black text-xs bg-red-100 text-red-800 border border-red-300';
        } else {
            overallBadge.innerText = 'OK';
            overallBadge.className = 'px-2 py-0.5 rounded-full font-black text-xs bg-emerald-100 text-emerald-800 border border-emerald-300';
        }
    }
    if (secBadge && Views.IncomingItems.activeIrd) {
        if (hasNg) {
            secBadge.innerText = 'NG';
            secBadge.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-300';
        } else {
            secBadge.innerText = 'OK';
            secBadge.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300';
        }
    }
},

previewIrdSheetFromModal() {
    if (!Views.IncomingItems.activeIrd) {
        Swal.fire('Info', 'Tidak ada Master IRD aktif untuk item ini.', 'info');
        return;
    }
    Views.IRD.openSheetModal(Views.IncomingItems.activeIrd.id);
},

// Add Problem repeater row

addProblemRow(selectedNg = '', qty = '') {
    const container = document.getElementById('problem-rows-container');
    if (!container) return;

    const row = document.createElement('div');

    row.className =
        'problem-row-item flex items-center gap-2 bg-white p-2 border rounded-lg shadow-xs';

    row.innerHTML = `
        <div class="flex-1 relative">
            <input
                type="text"
                autocomplete="off"
                value="${esc(selectedNg)}"
                placeholder="Ketik atau pilih jenis NG..."
                onfocus="Views.IncomingItems.showNgSuggestions(this)"
                oninput="Views.IncomingItems.showNgSuggestions(this)"
                onblur="setTimeout(() => Views.IncomingItems.hideNgSuggestions(this), 180)"
                class="prob-ng-select w-full px-2.5 py-1.5 border rounded-lg text-xs focus:ring-2 focus:ring-blue-500">
            <div class="prob-ng-suggestions hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-52 overflow-y-auto z-[99999] text-left"></div>
        </div>

        <div class="w-28">
            <input
                type="number"
                step="any"
                value="${qty}"
                placeholder="Qty NG"
                class="prob-qty-input w-full px-2.5 py-1.5 border rounded-lg text-xs">
        </div>

        <button
            type="button"
            onclick="this.parentElement.remove()"
            class="text-red-500 hover:text-red-700 p-1.5 rounded"
            title="Hapus Defect">
            <i class="fa-solid fa-trash text-xs"></i>
        </button>
    `;

    container.appendChild(row);
},

showNgSuggestions(input) {
    const wrap = input.closest('.relative');
    const dropdown = wrap?.querySelector('.prob-ng-suggestions');
    if (!dropdown) return;

    const q = (input.value || '').trim().toLowerCase();
    const list = App.cache.jenisNg || [];
    const filtered = list.filter(ng => !q || (ng.nama_ng || '').toLowerCase().includes(q));

    if (filtered.length === 0) {
        dropdown.innerHTML = `
            <div class="px-3 py-2 text-xs text-slate-500">
                Jenis NG "${esc(input.value)}" tidak ada di database (tetap bisa disimpan manual).
            </div>
        `;
    } else {
        dropdown.innerHTML = filtered.slice(0, 60).map(ng => `
            <button type="button"
                onmousedown="event.preventDefault()"
                onclick="Views.IncomingItems.selectNgSuggestion(this, '${esc(ng.nama_ng).replace(/'/g, "\\'")}')"
                class="w-full text-left px-3 py-2 border-b border-slate-100 hover:bg-blue-50 text-xs font-semibold text-slate-800 transition-colors">
                ${esc(ng.nama_ng)}
            </button>
        `).join('');
    }
    dropdown.classList.remove('hidden');
},

hideNgSuggestions(input) {
    const wrap = input.closest('.relative');
    const dropdown = wrap?.querySelector('.prob-ng-suggestions');
    if (dropdown) dropdown.classList.add('hidden');
},

selectNgSuggestion(btn, ngName) {
    const wrap = btn.closest('.relative');
    const input = wrap?.querySelector('.prob-ng-select');
    const dropdown = wrap?.querySelector('.prob-ng-suggestions');
    if (input) input.value = ngName;
    if (dropdown) dropdown.classList.add('hidden');
},


    async deleteReport(id) {
    const confirm = await Swal.fire({
        title: 'Hapus Laporan Incoming?',
        text: 'Data yang dihapus tidak dapat dipulihkan.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Hapus'
    });
    if (confirm.isConfirmed) {
        const res = await fetch('api/incoming.php?action=report_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (data.success) {
            Swal.fire('Dihapus', data.message, 'success');
            await Views.IncomingItems.loadReportsTable();
        } else {
            Swal.fire('Gagal', data.message, 'error');
        }
    }
},

    // -------------------------------------------------------------
    // Database Item Incoming Tab
    // -------------------------------------------------------------
    async renderDatabaseTab(container) {
    const canEdit = App.canEdit();
    container.innerHTML = `
            <div class="space-y-4">
                <div class="flex flex-col md:flex-row items-center justify-between gap-3">
                    <div class="flex-1 relative w-full">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="db-inc-search" oninput="Views.IncomingItems.loadItemsTable()" placeholder="Cari nama item, kode, atau supplier..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_incoming')" class="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_incoming')" class="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.IncomingItems.openItemModal()" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow whitespace-nowrap flex items-center gap-1.5">
                                <i class="fa-solid fa-plus"></i> Tambah Item Baru
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Kode Item (Otomatis)</th>
                                    <th class="px-4 py-3.5">Nama Item</th>
                                    <th class="px-4 py-3.5">Nomor Item</th>
                                    <th class="px-4 py-3.5">Type Item</th>
                                    <th class="px-4 py-3.5">Kategori</th>
                                    <th class="px-4 py-3.5">Supplier</th>
                                    ${canEdit ? `<th class="px-4 py-3.5 text-right w-24">Aksi</th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="db-inc-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="7" class="text-center p-6 text-slate-400">Memuat data item incoming...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    await this.loadItemsTable();
},

    async loadItemsTable() {
    const search = document.getElementById('db-inc-search')?.value || '';
    const res = await fetch(`api/incoming.php?action=items_list&search=${encodeURIComponent(search)}`);
    const data = await res.json();
    const tbody = document.getElementById('db-inc-table-body');
    if (!tbody) return;

    if (!data.success || !data.data.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center p-6 text-slate-400">Tidak ada item incoming.</td></tr>`;
        return;
    }

    const canEdit = App.canEdit();
    tbody.innerHTML = data.data.map(item => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-mono text-xs font-semibold text-blue-700">${esc(item.kode_item)}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800">${esc(item.nama_item)}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(item.nomor_item)}</td>
                <td class="px-4 py-3.5 text-xs text-slate-500">${esc(item.type_item || '-')}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2 py-0.5 rounded text-xs font-bold ${item.kategori === 'Material' ? 'bg-emerald-50 text-emerald-700' :
            item.kategori === 'Subpart' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'
        }">
                        ${esc(item.kategori)}
                    </span>
                </td>
                <td class="px-4 py-3.5 text-xs font-medium text-slate-700">${esc(item.nama_supplier)}</td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.IncomingItems.openItemModal(${item.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.IncomingItems.deleteItem(${item.id}, '${esc(item.nama_item)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
},

openItemModal(itemId = null) {
    let item = null;
    if (itemId) {
        item = App.cache.incomingItems.find(it => it.id === itemId);
    }

    const suppliers = App.cache.suppliers;

    Swal.fire({
        title: item ? 'Edit Item Incoming' : 'Tambah Item Incoming',
        width: '600px',
        html: `
                <div class="text-left space-y-3.5">
                    <input type="hidden" id="swal-item-id" value="${item ? item.id : ''}">
                    
                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Item <span class="text-red-500">*</span></label>
                        <input id="swal-item-nama" type="text" value="${item ? esc(item.nama_item) : ''}" oninput="Views.IncomingItems.updateAutoKode()" placeholder="Contoh: Resin PP Impact" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                    </div>
                    
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nomor Item <span class="text-red-500">*</span></label>
                            <input id="swal-item-nomor" type="text" value="${item ? esc(item.nomor_item) : ''}" oninput="Views.IncomingItems.updateAutoKode()" placeholder="Contoh: RM-PP-7032" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Type Item</label>
                            <input id="swal-item-type" type="text" value="${item ? esc(item.type_item) : ''}" placeholder="Contoh: Raw Pellet" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kategori Item</label>
                            <select id="swal-item-kat" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="Material" ${item && item.kategori === 'Material' ? 'selected' : ''}>Material</option>
                                <option value="Subpart" ${item && item.kategori === 'Subpart' ? 'selected' : ''}>Subpart</option>
                                <option value="Part" ${item && item.kategori === 'Part' ? 'selected' : ''}>Part</option>
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Supplier <span class="text-red-500">*</span></label>
                            <select id="swal-item-sup" onchange="Views.IncomingItems.updateAutoKode()" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="">-- Pilih Supplier --</option>
                                ${suppliers.map(s => `<option value="${s.id}" data-nama="${esc(s.nama_supplier)}" ${item && item.supplier_id == s.id ? 'selected' : ''}>${esc(s.nama_supplier)}</option>`).join('')}
                            </select>
                        </div>
                    </div>

                    <!-- Auto Kode Item Preview -->
                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <span class="text-[11px] font-bold text-slate-500 block uppercase tracking-wider mb-0.5">Format Kode Item Otomatis:</span>
                        <span id="preview-kode-item" class="text-xs font-mono font-bold text-blue-700">${item ? esc(item.kode_item) : '(Nama Item | Nomor Item | Supplier)'}</span>
                    </div>
                </div>
            `,
        showCancelButton: true,
        confirmButtonText: 'Simpan Item',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#2563eb',
        preConfirm: () => {
            const id = document.getElementById('swal-item-id').value;
            const nama_item = document.getElementById('swal-item-nama').value.trim();
            const nomor_item = document.getElementById('swal-item-nomor').value.trim();
            const type_item = document.getElementById('swal-item-type').value.trim();
            const kategori = document.getElementById('swal-item-kat').value;
            const supplier_id = document.getElementById('swal-item-sup').value;

            if (!nama_item || !nomor_item || !supplier_id) {
                Swal.showValidationMessage('Nama Item, Nomor Item, dan Supplier wajib diisi!');
                return false;
            }
            return { id, nama_item, nomor_item, type_item, kategori, supplier_id };
        }

    }).then(async (result) => {
        if (!result.isConfirmed) return;

        try {
            // Kirim data langsung ke API
            const payload = result.value;

            const res = await fetch('api/incoming.php?action=report_save', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            // Periksa respons server
            const responseText = await res.text();
            let data;

            try {
                data = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error(
                    `Respons server tidak valid (HTTP ${res.status}). Periksa PHP API.`
                );
            }

            if (!res.ok || !data.success) {
                throw new Error(
                    data.message || `Gagal menyimpan laporan (HTTP ${res.status}).`
                );
            }

            // Refresh tabel setelah berhasil
            await Views.IncomingItems.loadReportsTable();

            // Tampilkan notifikasi
            if (data.has_problem && data.problem_supplier_id) {
                const followUp = await Swal.fire({
                    icon: 'success',
                    title: 'Laporan Berhasil Disimpan!',
                    text: 'Data defect otomatis masuk ke Daftar Problem Supplier.',
                    showCancelButton: true,
                    confirmButtonText: 'Upload Foto Ilustrasi',
                    cancelButtonText: 'Nanti Saja',
                    confirmButtonColor: '#2563eb'
                });

                if (followUp.isConfirmed) {
                    App.navigate('daftar_problem_supplier');

                    setTimeout(() => {
                        Views.ProblemSupplier.openModal(
                            data.problem_supplier_id
                        );
                    }, 400);
                }
            } else {
                await Swal.fire({
                    icon: 'success',
                    title: 'Berhasil!',
                    text: data.message || 'Laporan Incoming berhasil disimpan.',
                    confirmButtonColor: '#2563eb'
                });
            }

        } catch (error) {
            console.error('Incoming Report Save Error:', error);

            Swal.fire({
                icon: 'error',
                title: 'Gagal Menyimpan Laporan!',
                text: error.message || 'Terjadi kesalahan saat menyimpan data.',
                confirmButtonColor: '#ef4444'
            });
        }
    });

},

updateAutoKode() {
    const nama = document.getElementById('swal-item-nama')?.value.trim() || 'Nama Item';
    const nomor = document.getElementById('swal-item-nomor')?.value.trim() || 'Nomor Item';
    const supSelect = document.getElementById('swal-item-sup');
    const supNama = supSelect?.selectedOptions[0]?.getAttribute('data-nama') || 'Supplier';
    const preview = document.getElementById('preview-kode-item');
    if (preview) {
        preview.innerText = `${nama} | ${nomor} | ${supNama}`;
    }
},

    async deleteItem(id, nama) {
    const confirm = await Swal.fire({
        title: 'Hapus Item Incoming?',
        text: `Yakin ingin menghapus ${nama}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Hapus'
    });
    if (confirm.isConfirmed) {
        const res = await fetch('api/incoming.php?action=item_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (data.success) {
            Swal.fire('Dihapus', data.message, 'success');
            await Views.IncomingItems.loadItemsTable();
            await App.loadReferenceData();
        } else {
            Swal.fire('Gagal', data.message, 'error');
        }
    }
}
};

// =========================================================================
// 7. DATABASE PART REGULER VIEW
// =========================================================================
Views.PartReguler = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Part Reguler</h1>
                        <p class="text-sm text-slate-500">Katalog part reguler dengan format otomatis: "Nama Part | Kode Mold | Type".</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_part_reguler')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_part_reguler')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.PartReguler.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Part Reguler
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="pr-search" oninput="Views.PartReguler.loadTable()" placeholder="Cari nama part, kode part, nomor part, mold, atau customer..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <select id="pr-status-filter" onchange="Views.PartReguler.loadTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
                        <option value="">Semua Status</option>
                        <option value="Aktif">Aktif</option>
                        <option value="Nonaktif">Nonaktif</option>
                    </select>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Kode Part (Otomatis)</th>
                                    <th class="px-4 py-3.5">Nama Part</th>
                                    <th class="px-4 py-3.5">Nomor Part</th>
                                    <th class="px-4 py-3.5">Type</th>
                                    <th class="px-4 py-3.5">Customer</th>
                                    <th class="px-4 py-3.5">Kode Mold</th>
                                    <th class="px-4 py-3.5">Status</th>
                                    ${canEdit ? `<th class="px-4 py-3.5 text-right w-24">Aksi</th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="pr-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat part reguler...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('pr-search')?.value || '';
        const status = document.getElementById('pr-status-filter')?.value || '';
        const res = await fetch(`api/part_reguler.php?action=list&search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`);
        const data = await res.json();
        const tbody = document.getElementById('pr-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-6 text-slate-400">Tidak ada data part reguler.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map(p => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-mono text-xs font-semibold text-blue-700">${esc(p.kode_part)}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800">${esc(p.nama_part)}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(p.nomor_part)}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(p.type)}</td>
                <td class="px-4 py-3.5 text-xs font-semibold text-slate-700">${esc(p.nama_customer || '-')}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-700 bg-slate-50 px-2 rounded">${esc(p.kode_mold)}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2 py-0.5 rounded text-xs font-bold ${p.status_pengecekan === 'Aktif' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}">
                        ${esc(p.status_pengecekan)}
                    </span>
                </td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.PartReguler.openModal(${p.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.PartReguler.deletePart(${p.id}, '${esc(p.nama_part)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(partId = null) {
        let p = null;
        if (partId) {
            p = App.cache.partsReguler.find(it => it.id === partId);
        }

        const customers = App.cache.customers;

        Swal.fire({
            title: p ? 'Edit Part Reguler' : 'Tambah Part Reguler',
            width: '620px',
            html: `
                <div class="text-left space-y-3.5">
                    <input type="hidden" id="swal-pr-id" value="${p ? p.id : ''}">
                    
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Part <span class="text-red-500">*</span></label>
                            <input id="swal-pr-nama" type="text" value="${p ? esc(p.nama_part) : ''}" oninput="Views.PartReguler.updateAutoKode()" placeholder="Contoh: COVER HANDLE" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nomor Part <span class="text-red-500">*</span></label>
                            <input id="swal-pr-nomor" type="text" value="${p ? esc(p.nomor_part) : ''}" placeholder="Contoh: 53205-K59-A100" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kode Mold <span class="text-red-500">*</span></label>
                            <input id="swal-pr-mold" type="text" value="${p ? esc(p.kode_mold) : ''}" oninput="Views.PartReguler.updateAutoKode()" placeholder="Contoh: MLD-01" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Type Part</label>
                            <input id="swal-pr-type" type="text" value="${p ? esc(p.type) : 'PLASTIC'}" oninput="Views.PartReguler.updateAutoKode()" placeholder="Contoh: PLASTIC" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Customer</label>
                            <select id="swal-pr-cust" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="">-- Pilih Customer --</option>
                                ${customers.map(c => `<option value="${c.id}" ${p && p.customer_id == c.id ? 'selected' : ''}>${esc(c.nama_customer)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Status Pengecekan</label>
                            <select id="swal-pr-status" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="Aktif" ${p && p.status_pengecekan === 'Aktif' ? 'selected' : ''}>Aktif</option>
                                <option value="Nonaktif" ${p && p.status_pengecekan === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
                            </select>
                        </div>
                    </div>

                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <span class="text-[11px] font-bold text-slate-500 block uppercase tracking-wider mb-0.5">Format Kode Part Otomatis:</span>
                        <span id="preview-pr-kode" class="text-xs font-mono font-bold text-blue-700">${p ? esc(p.kode_part) : '(Nama Part | Kode Mold | Type)'}</span>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Part',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const id = document.getElementById('swal-pr-id').value;
                const nama_part = document.getElementById('swal-pr-nama').value.trim();
                const nomor_part = document.getElementById('swal-pr-nomor').value.trim();
                const kode_mold = document.getElementById('swal-pr-mold').value.trim();
                const type = document.getElementById('swal-pr-type').value.trim();
                const customer_id = document.getElementById('swal-pr-cust').value;
                const status_pengecekan = document.getElementById('swal-pr-status').value;

                if (!nama_part || !nomor_part || !kode_mold) {
                    Swal.showValidationMessage('Nama Part, Nomor Part, dan Kode Mold wajib diisi!');
                    return false;
                }
                return { id, nama_part, nomor_part, kode_mold, type, customer_id, status_pengecekan };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/part_reguler.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.PartReguler.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    updateAutoKode() {
        const nama = document.getElementById('swal-pr-nama')?.value.trim() || 'Nama Part';
        const mold = document.getElementById('swal-pr-mold')?.value.trim() || 'Kode Mold';
        const type = document.getElementById('swal-pr-type')?.value.trim() || 'Type';
        const preview = document.getElementById('preview-pr-kode');
        if (preview) {
            preview.innerText = `${nama} | ${mold} | ${type}`;
        }
    },

    async deletePart(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Part Reguler?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/part_reguler.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.PartReguler.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 8. DATABASE PART EXPORT VIEW
// =========================================================================
Views.PartExport = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Part Export</h1>
                        <p class="text-sm text-slate-500">Katalog part export dengan format otomatis: "Nama Part | Nomor Part | Type | Kategori".</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_part_export')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_part_export')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.PartExport.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Part Export
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="pe-search" oninput="Views.PartExport.loadTable()" placeholder="Cari part export..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Kode Part (Otomatis)</th>
                                    <th class="px-4 py-3.5">Nama Part</th>
                                    <th class="px-4 py-3.5">Nomor Part</th>
                                    <th class="px-4 py-3.5">Type</th>
                                    <th class="px-4 py-3.5">Kategori</th>
                                    <th class="px-4 py-3.5">Status</th>
                                    ${canEdit ? `<th class="px-4 py-3.5 text-right w-24">Aksi</th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="pe-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="7" class="text-center p-6 text-slate-400">Memuat part export...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('pe-search')?.value || '';
        const res = await fetch(`api/part_export.php?action=list&search=${encodeURIComponent(search)}`);
        const data = await res.json();
        const tbody = document.getElementById('pe-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center p-6 text-slate-400">Tidak ada data part export.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map(p => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-mono text-xs font-semibold text-blue-700">${esc(p.kode_part)}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800">${esc(p.nama_part)}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(p.nomor_part)}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(p.type)}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-purple-50 text-purple-700">
                        ${esc(p.kategori)}
                    </span>
                </td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2 py-0.5 rounded text-xs font-bold ${p.status_pengecekan === 'Aktif' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}">
                        ${esc(p.status_pengecekan)}
                    </span>
                </td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.PartExport.openModal(${p.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.PartExport.deletePart(${p.id}, '${esc(p.nama_part)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(partId = null) {
        let p = null;
        if (partId) {
            p = App.cache.partsExport.find(it => it.id === partId);
        }

        Swal.fire({
            title: p ? 'Edit Part Export' : 'Tambah Part Export',
            width: '600px',
            html: `
                <div class="text-left space-y-3.5">
                    <input type="hidden" id="swal-pe-id" value="${p ? p.id : ''}">
                    
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Part <span class="text-red-500">*</span></label>
                            <input id="swal-pe-nama" type="text" value="${p ? esc(p.nama_part) : ''}" oninput="Views.PartExport.updateAutoKode()" placeholder="Contoh: FRONT FENDER" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nomor Part <span class="text-red-500">*</span></label>
                            <input id="swal-pe-nomor" type="text" value="${p ? esc(p.nomor_part) : ''}" oninput="Views.PartExport.updateAutoKode()" placeholder="Contoh: 61100-K81-EXP" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Type</label>
                            <input id="swal-pe-type" type="text" value="${p ? esc(p.type) : 'INJECTION'}" oninput="Views.PartExport.updateAutoKode()" placeholder="Contoh: INJECTION" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kategori</label>
                            <input id="swal-pe-kat" type="text" value="${p ? esc(p.kategori) : 'BODY'}" oninput="Views.PartExport.updateAutoKode()" placeholder="Contoh: BODY PARTS" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Status Pengecekan</label>
                        <select id="swal-pe-status" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                            <option value="Aktif" ${p && p.status_pengecekan === 'Aktif' ? 'selected' : ''}>Aktif</option>
                            <option value="Nonaktif" ${p && p.status_pengecekan === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
                        </select>
                    </div>

                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <span class="text-[11px] font-bold text-slate-500 block uppercase tracking-wider mb-0.5">Format Kode Part Otomatis:</span>
                        <span id="preview-pe-kode" class="text-xs font-mono font-bold text-blue-700">${p ? esc(p.kode_part) : '(Nama Part | Nomor Part | Type | Kategori)'}</span>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Part',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const id = document.getElementById('swal-pe-id').value;
                const nama_part = document.getElementById('swal-pe-nama').value.trim();
                const nomor_part = document.getElementById('swal-pe-nomor').value.trim();
                const type = document.getElementById('swal-pe-type').value.trim();
                const kategori = document.getElementById('swal-pe-kat').value.trim();
                const status_pengecekan = document.getElementById('swal-pe-status').value;

                if (!nama_part || !nomor_part) {
                    Swal.showValidationMessage('Nama Part dan Nomor Part wajib diisi!');
                    return false;
                }
                return { id, nama_part, nomor_part, type, kategori, status_pengecekan };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/part_export.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.PartExport.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    updateAutoKode() {
        const nama = document.getElementById('swal-pe-nama')?.value.trim() || 'Nama Part';
        const nomor = document.getElementById('swal-pe-nomor')?.value.trim() || 'Nomor Part';
        const type = document.getElementById('swal-pe-type')?.value.trim() || 'Type';
        const kat = document.getElementById('swal-pe-kat')?.value.trim() || 'Kategori';
        const preview = document.getElementById('preview-pe-kode');
        if (preview) {
            preview.innerText = `${nama} | ${nomor} | ${type} | ${kat}`;
        }
    },

    async deletePart(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Part Export?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/part_export.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.PartExport.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};

// =========================================================================
// 9. DATABASE JENIS NG VIEW
// =========================================================================
Views.JenisNG = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Jenis NG (Defect)</h1>
                        <p class="text-sm text-slate-500">Standar daftar jenis reject/cacat produk untuk checklist dan temuan inspeksi QC.</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="ExcelManager.exportData('db_jenis_ng')" class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300 flex items-center gap-1.5 transition-all" title="Ekspor Data ke Excel">
                            <i class="fa-solid fa-file-excel text-emerald-600"></i> Ekspor Excel
                        </button>
                        ${canEdit ? `
                            <button onclick="ExcelManager.openImportModal('db_jenis_ng')" class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-1.5 transition-all" title="Upload Massal via File Excel/CSV">
                                <i class="fa-solid fa-file-arrow-up"></i> Mass Upload Excel
                            </button>
                            <button onclick="Views.JenisNG.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                                <i class="fa-solid fa-plus"></i> Tambah Jenis NG
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
                    <div class="relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="ng-search" oninput="Views.JenisNG.loadTable()" placeholder="Cari nama jenis NG..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5 w-16">#</th>
                                <th class="px-4 py-3.5">Nama Jenis NG</th>
                                ${canEdit ? `<th class="px-4 py-3.5 text-right w-28">Aksi</th>` : ''}
                            </tr>
                        </thead>
                        <tbody id="ng-table-body" class="divide-y divide-slate-100 text-slate-700">
                            <tr><td colspan="3" class="text-center p-6 text-slate-400">Memuat jenis NG...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('ng-search')?.value || '';
        const res = await fetch(`api/jenis_ng.php?action=list&search=${encodeURIComponent(search)}`);
        const data = await res.json();
        const tbody = document.getElementById('ng-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="3" class="text-center p-6 text-slate-400">Tidak ada jenis NG.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit();
        tbody.innerHTML = data.data.map((ng, idx) => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 text-xs text-slate-400">${idx + 1}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800 flex items-center gap-2">
                    <i class="fa-solid fa-triangle-exclamation text-amber-500 text-xs"></i>
                    ${esc(ng.nama_ng)}
                </td>
                ${canEdit ? `
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <button onclick="Views.JenisNG.openModal(${ng.id}, '${esc(ng.nama_ng)}')" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="Views.JenisNG.deleteNG(${ng.id}, '${esc(ng.nama_ng)}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                ` : ''}
            </tr>
        `).join('');
    },

    openModal(id = null, nama = '') {
        Swal.fire({
            title: id ? 'Edit Jenis NG' : 'Tambah Jenis NG',
            width: '500px',
            html: `
                <div class="text-left">
                    <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Jenis NG <span class="text-red-500">*</span></label>
                    <input id="swal-ng-nama" type="text" value="${nama}" placeholder="Contoh: Sink mark" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Jenis NG',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const nama_ng = document.getElementById('swal-ng-nama').value.trim();
                if (!nama_ng) {
                    Swal.showValidationMessage('Nama Jenis NG wajib diisi!');
                    return false;
                }
                return { id, nama_ng };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/jenis_ng.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.JenisNG.loadTable();
                    await App.loadReferenceData();
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    },

    async deleteNG(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus Jenis NG?',
            text: `Yakin ingin menghapus ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/jenis_ng.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.JenisNG.loadTable();
                await App.loadReferenceData();
            } else {
                Swal.fire('Gagal', data.message, 'error');
            }
        }
    }
};


// =========================================================================
// DATABASE CONSUMABLE
// =========================================================================
Views.Consumable = {
    async render(container) {
        const canEdit = App.canEdit();

        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Consumable</h1>
                        <p class="text-sm text-slate-500">Master data Consumable, ATK, dan Alat Ukur.</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
    <button onclick="ExcelManager.exportData('db_consumable')"
        class="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold border border-slate-300">
        <i class="fa-solid fa-file-excel text-emerald-600"></i>
        Ekspor Excel
    </button>

    ${canEdit ? `
        <button onclick="ExcelManager.openImportModal('db_consumable')"
            class="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold">
            <i class="fa-solid fa-file-arrow-up"></i>
            Mass Upload Excel
        </button>

        <button onclick="Views.Consumable.openModal()"
            class="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold">
            <i class="fa-solid fa-plus mr-1"></i> Tambah Item
        </button>
    ` : ''}
</div>
                </div>

                <div class="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
                    <input id="cons-search" oninput="Views.Consumable.loadTable()"
                        placeholder="Cari kode, item, atau merk..."
                        class="flex-1 px-3 py-2 border rounded-lg text-sm">
                    <select id="cons-type" onchange="Views.Consumable.loadTable()"
                        class="px-3 py-2 border rounded-lg text-sm">
                        <option value="">Semua Type</option>
                        <option value="Consumable">Consumable</option>
                        <option value="ATK">ATK</option>
                        <option value="Alat Ukur">Alat Ukur</option>
                    </select>
                </div>

                <div class="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-slate-50 text-xs uppercase text-slate-600">
                            <tr>
                                <th class="p-3">No</th>
                                <th class="p-3">Foto</th>
                                <th class="p-3">Kode</th>
                                <th class="p-3">Item</th>
                                <th class="p-3">Merk</th>
                                <th class="p-3">Type</th>
                                <th class="p-3">UoM</th>
                                <th class="p-3 text-right">Harga</th>
                                ${canEdit ? '<th class="p-3 text-right">Aksi</th>' : ''}
                            </tr>
                        </thead>
                        <tbody id="cons-table-body">
                            <tr><td colspan="9" class="p-6 text-center text-slate-400">Memuat data...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        await this.loadTable();
    },

    async loadTable() {
        const tbody = document.getElementById('cons-table-body');
        if (!tbody) return;

        const search = document.getElementById('cons-search')?.value || '';
        const type = document.getElementById('cons-type')?.value || '';

        try {
            const res = await fetch(
                `api/consumable.php?action=list&search=${encodeURIComponent(search)}&type=${encodeURIComponent(type)}`,
                {
                    credentials: 'same-origin',
                    headers: {
                        'Accept': 'application/json'
                    }
                }
            );

            const responseText = await res.text();

            let result;

            try {
                result = JSON.parse(responseText);
            } catch (e) {
                console.error('RESPONS API BUKAN JSON:', responseText);
                console.log('ISI RESPONSE LENGKAP:', responseText);
                console.log('CONTENT TYPE:', res.headers.get('content-type'));
                console.log('REQUEST URL:', res.url);

                throw new Error(
                    `API mengembalikan HTML atau respons tidak valid. HTTP ${res.status}. Periksa Console dan Network.`
                );
            }

            if (!res.ok || !result.success) {
                throw new Error(result.message || `HTTP Error ${res.status}`);
            }
            ;

            if (!result.success) throw new Error(result.message);

            const rows = result.data || [];
            const canEdit = App.canEdit();

            if (!rows.length) {
                tbody.innerHTML = `<tr><td colspan="9" class="p-6 text-center text-slate-400">Belum ada data Consumable.</td></tr>`;
                return;
            }

            tbody.innerHTML = rows.map((r, i) => `
                <tr class="border-t hover:bg-slate-50">
                    <td class="p-3 text-slate-400">${i + 1}</td>
                    <td class="p-3">
                        ${r.lampiran
                    ? `<a href="${esc(r.lampiran)}" target="_blank"><img src="${esc(r.lampiran)}" class="w-12 h-12 object-cover rounded-lg border"></a>`
                    : '<span class="text-slate-300">-</span>'}
                    </td>
                    <td class="p-3 font-semibold">${esc(r.kode)}</td>
                    <td class="p-3">${esc(r.item)}</td>
                    <td class="p-3">${esc(r.merk || '-')}</td>
                    <td class="p-3">${esc(r.type)}</td>
                    <td class="p-3">${esc(r.uom)}</td>
                    <td class="p-3 text-right">${Number(r.harga || 0).toLocaleString('id-ID')}</td>
                    ${canEdit ? `
                    <td class="p-3 text-right whitespace-nowrap">
                        <button onclick="Views.Consumable.openModal(${r.id})" class="text-blue-600 p-2">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button onclick="Views.Consumable.deleteItem(${r.id})" class="text-red-500 p-2">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>` : ''}
                </tr>
            `).join('');

        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="9" class="p-6 text-center text-red-500">${esc(error.message)}</td></tr>`;
        }
    },

    async openModal(id = null) {
        let item = {};

        if (id) {
            const response = await fetch(`api/consumable.php?action=detail&id=${id}`);
            const result = await response.json();
            if (!result.success) {
                Swal.fire('Gagal', result.message, 'error');
                return;
            }
            item = result.data;
        }

        const result = await Swal.fire({
            title: id ? 'Edit Consumable' : 'Tambah Consumable',
            width: '600px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Item <span class="text-red-500">*</span></label>
                            <input id="cons-item" type="text" value="${esc(item.item || '')}" placeholder="Contoh: Lakban Bening" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Merk</label>
                            <input id="cons-merk" type="text" value="${esc(item.merk || '')}" placeholder="Contoh: Daimaru" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Type <span class="text-red-500">*</span></label>
                            <select id="cons-type-form" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                ${['Consumable', 'ATK', 'Alat Ukur'].map(t =>
                                    `<option value="${t}" ${item.type === t ? 'selected' : ''}>${t}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Satuan / UoM <span class="text-red-500">*</span></label>
                            <input id="cons-uom" type="text" value="${esc(item.uom || '')}" placeholder="Pcs, Box, Rim, Roll..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Harga (Rp) <span class="text-red-500">*</span></label>
                            <input id="cons-harga" type="text" inputmode="numeric" 
                                   value="Rp ${Number(item.harga || 0).toLocaleString('id-ID')}"
                                   oninput="let a = this.value.replace(/\\D/g, ''); this.value = a ? 'Rp ' + Number(a).toLocaleString('id-ID') : '';"
                                   placeholder="Rp 0"
                                   class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Lampiran Foto</label>
                            <label class="flex items-center gap-2 px-3.5 py-2.5 border border-dashed border-slate-300 hover:border-blue-400 rounded-xl cursor-pointer bg-slate-50 hover:bg-blue-50/50 transition-all text-xs text-slate-600">
                                <i class="fa-solid fa-cloud-arrow-up text-blue-600 text-sm"></i>
                                <span id="cons-foto-label" class="truncate">${item.lampiran ? 'Ganti foto...' : 'Pilih file (JPG/PNG)...'}</span>
                                <input id="cons-foto" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" onchange="document.getElementById('cons-foto-label').innerText = this.files[0]?.name || 'Pilih file...';">
                            </label>
                        </div>
                    </div>

                    ${item.lampiran ? `
                        <div class="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                            <img src="${esc(item.lampiran)}" class="w-12 h-12 object-cover rounded-lg border border-slate-200">
                            <span class="text-xs text-slate-500">Foto lampiran saat ini tersimpan</span>
                        </div>
                    ` : ''}

                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <span class="text-[11px] font-bold text-slate-500 block uppercase tracking-wider mb-0.5">Kode Consumable (Otomatis):</span>
                        <span id="cons-kode-preview" class="text-xs font-mono font-bold text-blue-700">${item.kode ? esc(item.kode) : '(Kode dibuat otomatis oleh sistem saat disimpan)'}</span>
                        <input type="hidden" id="cons-kode" value="${esc(item.kode || '')}">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Consumable',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const kode = document.getElementById('cons-kode').value.trim();
                const namaItem = document.getElementById('cons-item').value.trim();
                const merk = document.getElementById('cons-merk').value.trim();
                const type = document.getElementById('cons-type-form').value;
                const uom = document.getElementById('cons-uom').value.trim();

                // Ambil angka saja, tanpa tulisan Rp dan titik
                const harga = document.getElementById('cons-harga').value.replace(/\D/g, '');

                const foto = document.getElementById('cons-foto').files[0];

                if (!namaItem || !type || !uom || harga === '') {
                    Swal.showValidationMessage('Item, Type, UoM, dan Harga wajib diisi.');
                    return false;
                }

                if (foto && foto.size > 5 * 1024 * 1024) {
                    Swal.showValidationMessage('Ukuran foto maksimal 5 MB.');
                    return false;
                }

                return { kode, item: namaItem, merk, type, uom, harga, foto };
            }
        });

        if (!result.isConfirmed) return;

        const fd = new FormData();
        fd.append('id', id || '');
        fd.append('kode', result.value.kode);
        fd.append('item', result.value.item);
        fd.append('merk', result.value.merk);
        fd.append('type', result.value.type);
        fd.append('uom', result.value.uom);
        fd.append('harga', result.value.harga);
        if (result.value.foto) fd.append('lampiran', result.value.foto);

        try {
            const response = await fetch('api/consumable.php?action=save', {
                method: 'POST',
                body: fd
            });
            const data = await response.json();

            if (!data.success) throw new Error(data.message);

            Swal.fire('Berhasil', data.message, 'success');
            await this.loadTable();

        } catch (error) {
            Swal.fire('Gagal', error.message, 'error');
        }
    },

    async deleteItem(id) {
        const confirm = await Swal.fire({
            title: 'Hapus item?',
            text: 'Data Consumable ini akan dihapus.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, hapus',
            confirmButtonColor: '#dc2626'
        });

        if (!confirm.isConfirmed) return;

        const response = await fetch('api/consumable.php?action=delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });

        const data = await response.json();

        if (data.success) {
            Swal.fire('Berhasil', data.message, 'success');
            await this.loadTable();
        } else {
            Swal.fire('Gagal', data.message, 'error');
        }
    }
};


// =========================================================================
// DATABASE ALAT UKUR
// =========================================================================
Views.AlatUkur = {
    selectedJenis: '',

    async render(container) {
        const canEdit = App.canEdit();

        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Database Alat Ukur</h1>
                        <p class="text-sm text-slate-500">Registrasi dan monitoring alat ukur QC.</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        ${canEdit ? `
                        <button onclick="Views.AlatUkur.openJenisModal()" class="px-3 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold">
                            <i class="fa-solid fa-layer-group mr-1"></i> Kelola Jenis
                        </button>
                        <button onclick="Views.AlatUkur.openModal()" class="px-3 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold">
                            <i class="fa-solid fa-plus mr-1"></i> Tambah Alat
                        </button>` : ''}
                    </div>
                </div>

                <div class="bg-white border rounded-xl p-4 space-y-3">
                    <div class="flex flex-col sm:flex-row gap-3">
                        <select id="ukur-jenis-filter" onchange="Views.AlatUkur.selectedJenis=this.value;Views.AlatUkur.loadTable()"
                            class="flex-1 px-3 py-2 border rounded-lg text-sm">
                            <option value="">Semua Jenis Alat Ukur</option>
                        </select>
                        <input id="ukur-search" oninput="Views.AlatUkur.loadTable()"
                            placeholder="Cari kode, serial no, merk, PIC..."
                            class="flex-1 px-3 py-2 border rounded-lg text-sm">
                    </div>
                </div>

                <div class="bg-white border rounded-xl overflow-x-auto">
                    <table class="w-full text-sm text-left min-w-[1200px]">
                        <thead class="bg-slate-50 text-xs uppercase text-slate-600">
                            <tr>
                                <th class="p-3">No</th>
                                <th class="p-3">Jenis</th>
                                <th class="p-3">Nama Alat Ukur</th>
                                <th class="p-3">Merk</th>
                                <th class="p-3">Serial No.</th>
                                <th class="p-3">Date Reg</th>
                                <th class="p-3">Kode</th>
                                <th class="p-3">Dept</th>
                                <th class="p-3">PIC</th>
                                <th class="p-3">Ketelitian</th>
                                <th class="p-3">Std Penyimpangan</th>
                                <th class="p-3">Layak Pakai</th>
                                <th class="p-3">Kalibrasi</th>
                                ${canEdit ? '<th class="p-3">Aksi</th>' : ''}
                            </tr>
                        </thead>
                        <tbody id="ukur-table-body">
                            <tr><td colspan="14" class="p-6 text-center text-slate-400">Memuat data...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        await this.loadJenis();
        await this.loadTable();
    },

    async loadJenis() {
        const response = await fetch('api/alat_ukur.php?action=jenis_list');
        const result = await response.json();
        if (!result.success) throw new Error(result.message);

        const select = document.getElementById('ukur-jenis-filter');
        if (!select) return;

        const previous = this.selectedJenis || select.value;

        select.innerHTML = `
            <option value="">Semua Jenis Alat Ukur</option>
            ${(result.data || []).map(j =>
            `<option value="${j.id}">${esc(j.nama_jenis)} (${j.jumlah_alat})</option>`
        ).join('')}
        `;

        select.value = previous;
        this.selectedJenis = select.value;
    },

    async loadTable() {
        const tbody = document.getElementById('ukur-table-body');
        if (!tbody) return;

        const jenisId = document.getElementById('ukur-jenis-filter')?.value || '';
        const search = document.getElementById('ukur-search')?.value || '';

        try {
            const response = await fetch(
                `api/alat_ukur.php?action=list&jenis_id=${encodeURIComponent(jenisId)}&search=${encodeURIComponent(search)}`
            );
            const result = await response.json();
            if (!result.success) throw new Error(result.message);

            const rows = result.data || [];
            const canEdit = App.canEdit();

            if (!rows.length) {
                tbody.innerHTML = `<tr><td colspan="14" class="p-6 text-center text-slate-400">Belum ada data alat ukur pada kategori ini.</td></tr>`;
                return;
            }

            tbody.innerHTML = rows.map((a, i) => `
                <tr class="border-t hover:bg-slate-50">
                    <td class="p-3">${i + 1}</td>
                    <td class="p-3 font-semibold text-indigo-700">${esc(a.nama_jenis)}</td>
                    <td class="p-3">${esc(a.nama_alat_ukur)}</td>
                    <td class="p-3">${esc(a.merk || '-')}</td>
                    <td class="p-3">${esc(a.serial_no || '-')}</td>
                    <td class="p-3">${esc(a.date_reg || '-')}</td>
                    <td class="p-3 font-semibold">${esc(a.kode)}</td>
                    <td class="p-3">${esc(a.dept || '-')}</td>
                    <td class="p-3">${esc(a.pic || '-')}</td>
                    <td class="p-3">${esc(a.ketelitian || '-')}</td>
                    <td class="p-3">${esc(a.std_penyimpangan || '-')}</td>
                    <td class="p-3">
                        <span class="px-2 py-1 rounded-full text-xs ${a.status_layak_pakai === 'Ya' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                            ${esc(a.status_layak_pakai)}
                        </span>
                    </td>
                    <td class="p-3">
                        <span class="px-2 py-1 rounded-full text-xs ${a.status_kalibrasi === 'Ya' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}">
                            ${esc(a.status_kalibrasi)}
                        </span>
                    </td>
                    ${canEdit ? `
                    <td class="p-3 whitespace-nowrap">
                        <button onclick="Views.AlatUkur.openModal(${a.id})" class="text-blue-600 p-2">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button onclick="Views.AlatUkur.deleteItem(${a.id})" class="text-red-500 p-2">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>` : ''}
                </tr>
            `).join('');

        } catch (error) {
            tbody.innerHTML = `<tr><td colspan="14" class="p-6 text-center text-red-500">${esc(error.message)}</td></tr>`;
        }
    },

    async openJenisModal() {
        const response = await fetch('api/alat_ukur.php?action=jenis_list');
        const result = await response.json();

        if (!result.success) {
            Swal.fire('Gagal', result.message, 'error');
            return;
        }

        const rows = result.data || [];

        const modal = await Swal.fire({
            title: 'Kelola Jenis Alat Ukur',
            width: '600px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="flex gap-2.5 items-center">
                        <input id="jenis-baru" type="text" class="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400" placeholder="Contoh: Digital Scale">
                        <button id="btn-tambah-jenis" type="button" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap">
                            <i class="fa-solid fa-plus"></i> Tambah
                        </button>
                    </div>
                    <div class="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-left bg-white">
                        ${rows.length ? rows.map(j => `
                            <div class="flex justify-between items-center p-3 hover:bg-slate-50 transition-colors">
                                <div>
                                    <div class="font-bold text-sm text-slate-800">${esc(j.nama_jenis)}</div>
                                    <div class="text-xs text-slate-500">${j.jumlah_alat} unit alat ukur terdaftar</div>
                                </div>
                                <button type="button" onclick="Views.AlatUkur.deleteJenis(${j.id}, '${esc(j.nama_jenis)}')" class="text-red-500 hover:text-red-700 text-xs font-semibold px-2.5 py-1 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1" ${Number(j.jumlah_alat) > 0 ? 'disabled title="Jenis masih digunakan"' : ''}>
                                    <i class="fa-solid fa-trash-can"></i> Hapus
                                </button>
                            </div>
                        `).join('') : '<div class="p-4 text-center text-slate-400 text-sm">Belum ada jenis alat ukur.</div>'}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true,
            didOpen: () => {
                document.getElementById('btn-tambah-jenis').addEventListener('click', async () => {
                    const nama = document.getElementById('jenis-baru').value.trim();
                    if (!nama) {
                        Swal.showValidationMessage('Nama jenis wajib diisi.');
                        return;
                    }

                    const res = await fetch('api/alat_ukur.php?action=jenis_save', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ nama_jenis: nama })
                    });

                    const data = await res.json();

                    if (!data.success) {
                        Swal.showValidationMessage(data.message);
                        return;
                    }

                    await Swal.fire('Berhasil', data.message, 'success');
                    Swal.close();
                    await this.loadJenis();
                    await this.loadTable();
                    this.openJenisModal();
                });
            }
        });
    },

    async deleteJenis(id, nama) {
        const confirm = await Swal.fire({
            title: 'Hapus jenis?',
            text: `Hapus kategori ${nama}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, hapus',
            confirmButtonColor: '#dc2626'
        });

        if (!confirm.isConfirmed) return;

        const response = await fetch('api/alat_ukur.php?action=jenis_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });

        const data = await response.json();

        if (!data.success) {
            Swal.fire('Gagal', data.message, 'error');
            return;
        }

        Swal.fire('Berhasil', data.message, 'success');
        await this.loadJenis();
        await this.loadTable();
        this.openJenisModal();
    },

    async openModal(id = null) {
        const jenisResponse = await fetch('api/alat_ukur.php?action=jenis_list');
        const jenisResult = await jenisResponse.json();

        if (!jenisResult.success || !jenisResult.data.length) {
            Swal.fire({
                icon: 'info',
                title: 'Jenis Belum Tersedia',
                text: 'Tambahkan jenis alat ukur terlebih dahulu melalui tombol Kelola Jenis.'
            });
            return;
        }

        let item = {};

        if (id) {
            const response = await fetch(`api/alat_ukur.php?action=detail&id=${id}`);
            const result = await response.json();

            if (!result.success) {
                Swal.fire('Gagal', result.message, 'error');
                return;
            }

            item = result.data;
        }

        const jenisOptions = jenisResult.data.map(j =>
            `<option value="${j.id}" ${item.jenis_id == j.id ? 'selected' : ''}>${esc(j.nama_jenis)}</option>`
        ).join('');

        const result = await Swal.fire({
            title: id ? 'Edit Registrasi Alat Ukur' : 'Registrasi Alat Ukur Baru',
            width: '750px',
            html: `
                <div class="text-left space-y-3.5">
                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Jenis Alat Ukur <span class="text-red-500">*</span></label>
                        <select id="ukur-jenis" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                            ${jenisOptions}
                        </select>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Nama Alat Ukur <span class="text-red-500">*</span></label>
                            <input id="ukur-nama" type="text" value="${esc(item.nama_alat_ukur || '')}" placeholder="Contoh: Digital Caliper 150mm" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Merk</label>
                            <input id="ukur-merk" type="text" value="${esc(item.merk || '')}" placeholder="Contoh: Mitutoyo" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Serial No.</label>
                            <input id="ukur-serial" type="text" value="${esc(item.serial_no || '')}" placeholder="Contoh: SN-849201" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Date Reg</label>
                            <input id="ukur-date" type="date" value="${esc(item.date_reg || '')}" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kode Alat <span class="text-red-500">*</span></label>
                            <input id="ukur-kode" type="text" value="${esc(item.kode || '')}" placeholder="Contoh: QC-CAL-01" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Departemen / Lokasi</label>
                            <input id="ukur-dept" type="text" value="${esc(item.dept || 'QC')}" placeholder="Contoh: QC / Lab" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">PIC</label>
                            <input id="ukur-pic" type="text" value="${esc(item.pic || '')}" placeholder="Nama PIC" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Ketelitian</label>
                            <input id="ukur-ketelitian" type="text" value="${esc(item.ketelitian || '')}" placeholder="Contoh: 0.01 mm" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Std Penyimpangan</label>
                            <input id="ukur-std" type="text" value="${esc(item.std_penyimpangan || '')}" placeholder="Contoh: ± 0.02 mm" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Status Layak Pakai</label>
                            <select id="ukur-layak" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="Ya" ${item.status_layak_pakai !== 'Tidak' ? 'selected' : ''}>Ya</option>
                                <option value="Tidak" ${item.status_layak_pakai === 'Tidak' ? 'selected' : ''}>Tidak</option>
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Status Kalibrasi</label>
                            <select id="ukur-kalibrasi" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="Ya" ${item.status_kalibrasi === 'Ya' ? 'selected' : ''}>Ya</option>
                                <option value="Tidak" ${item.status_kalibrasi !== 'Ya' ? 'selected' : ''}>Tidak</option>
                            </select>
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Alat Ukur',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const data = {
                    id,
                    jenis_id: document.getElementById('ukur-jenis').value,
                    nama_alat_ukur: document.getElementById('ukur-nama').value.trim(),
                    merk: document.getElementById('ukur-merk').value.trim(),
                    serial_no: document.getElementById('ukur-serial').value.trim(),
                    date_reg: document.getElementById('ukur-date').value,
                    kode: document.getElementById('ukur-kode').value.trim(),
                    dept: document.getElementById('ukur-dept').value.trim(),
                    pic: document.getElementById('ukur-pic').value.trim(),
                    ketelitian: document.getElementById('ukur-ketelitian').value.trim(),
                    std_penyimpangan: document.getElementById('ukur-std').value.trim(),
                    status_layak_pakai: document.getElementById('ukur-layak').value,
                    status_kalibrasi: document.getElementById('ukur-kalibrasi').value
                };

                if (!data.nama_alat_ukur || !data.kode) {
                    Swal.showValidationMessage('Nama Alat Ukur dan Kode wajib diisi.');
                    return false;
                }

                return data;
            }
        });

        if (!result.isConfirmed) return;

        try {
            const response = await fetch('api/alat_ukur.php?action=save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(result.value)
            });

            const data = await response.json();

            if (!data.success) throw new Error(data.message);

            Swal.fire('Berhasil', data.message, 'success');
            await this.loadJenis();
            await this.loadTable();

        } catch (error) {
            Swal.fire('Gagal', error.message, 'error');
        }
    },

    async deleteItem(id) {
        const confirm = await Swal.fire({
            title: 'Hapus alat ukur?',
            text: 'Data registrasi ini akan dihapus.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, hapus',
            confirmButtonColor: '#dc2626'
        });

        if (!confirm.isConfirmed) return;

        const response = await fetch('api/alat_ukur.php?action=delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });

        const data = await response.json();

        if (data.success) {
            Swal.fire('Berhasil', data.message, 'success');
            await this.loadJenis();
            await this.loadTable();
        } else {
            Swal.fire('Gagal', data.message, 'error');
        }
    }
};

// =========================================================================
// APPROVAL IRD (TASK KABAG - VIEW & APPROVE / REVISI)
// =========================================================================
Views.ApprovalIRD = {
    activeFilter: 'pending_kabag',

    async render(container) {
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">Approval Document</h1>
                        <p class="text-sm text-slate-500">Daftar dokumen dan laporan pemeriksaan untuk ditinjau, di-Approve (✓), atau dikembalikan untuk Revisi (✕).</p>
                    </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
                    <button type="button" onclick="Views.ApprovalIRD.setFilter('pending_kabag')" id="app-ird-tab-pending"
                            class="px-4 py-2 rounded-lg text-xs font-bold bg-amber-500 text-white shadow-xs transition-all">
                        <i class="fa-solid fa-clock mr-1"></i> Menunggu Approval
                    </button>
                    <button type="button" onclick="Views.ApprovalIRD.setFilter('approved')" id="app-ird-tab-approved"
                            class="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all">
                        <i class="fa-solid fa-lock mr-1"></i> Approved (Terkunci)
                    </button>
                    <button type="button" onclick="Views.ApprovalIRD.setFilter('rejected')" id="app-ird-tab-rejected"
                            class="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all">
                        <i class="fa-solid fa-rotate-left mr-1"></i> Perlu Revisi
                    </button>
                    <button type="button" onclick="Views.ApprovalIRD.setFilter('all')" id="app-ird-tab-all"
                            class="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all">
                        Semua
                    </button>
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Tanggal</th>
                                    <th class="px-4 py-3.5">Item / Produk</th>
                                    <th class="px-4 py-3.5">Supplier</th>
                                    <th class="px-4 py-3.5">No. Lot</th>
                                    <th class="px-4 py-3.5">Inspected By (MP)</th>
                                    <th class="px-4 py-3.5 text-center">Hasil</th>
                                    <th class="px-4 py-3.5 text-center">Status Approval</th>
                                    <th class="px-4 py-3.5 text-right">Aksi (View / Ceklis / Silang)</th>
                                </tr>
                            </thead>
                            <tbody id="app-ird-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat daftar dokumen approval...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadList();
    },

    setFilter(status) {
        this.activeFilter = status;
        const map = {
            pending_kabag: ['app-ird-tab-pending', 'bg-amber-500 text-white shadow-xs'],
            approved: ['app-ird-tab-approved', 'bg-emerald-600 text-white shadow-xs'],
            rejected: ['app-ird-tab-rejected', 'bg-red-600 text-white shadow-xs'],
            all: ['app-ird-tab-all', 'bg-blue-600 text-white shadow-xs']
        };
        Object.entries(map).forEach(([k, [id, activeCls]]) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            btn.className = `px-4 py-2 rounded-lg text-xs font-bold transition-all ${k === status ? activeCls : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
        });
        this.loadList();
    },

    async loadList() {
        const tbody = document.getElementById('app-ird-table-body');
        if (!tbody) return;

        const incFilter = this.activeFilter === 'pending_kabag' ? 'pending_kabag' : this.activeFilter;
        const stabFilter = this.activeFilter === 'pending_kabag' ? 'pending_leader' : this.activeFilter;

        const [incRes, stabRes] = await Promise.all([
            fetch(`api/incoming.php?action=ird_approval_list&status=${encodeURIComponent(incFilter)}`).then(r => r.json()).catch(() => ({ data: [] })),
            fetch(`api/ipqc_proses.php?action=kestabilan_approval_list&status=${encodeURIComponent(stabFilter)}`).then(r => r.json()).catch(() => ({ data: [] }))
        ]);

        const incRows = (incRes.data || []).map(r => ({ ...r, _docType: 'ird_incoming' }));
        const stabRows = (stabRes.data || []).map(r => ({ ...r, _docType: 'kestabilan' }));
        this._stabCache = {};
        stabRows.forEach(r => { this._stabCache[r.id] = r; });

        const allRows = [...incRows, ...stabRows];
        if (allRows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-8 text-slate-400">Tidak ada dokumen pada filter ini.</td></tr>`;
            return;
        }

        const canKabag = ['Kabag', 'Admin', 'QA', 'QT'].includes(App.user?.role);
        const canLeader = ['Leader QC', 'Admin', 'QA', 'QT'].includes(App.user?.role);

        tbody.innerHTML = allRows.map(r => {
            if (r._docType === 'kestabilan') {
                const val = r.validation_data || {};
                const st = r.diketahui_status || 'pending_leader';
                const badge = st === 'approved'
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800"><i class="fa-solid fa-lock text-[10px]"></i> Diketahui (${esc(val.diketahui_by || 'Leader')})</span>`
                    : (st === 'rejected'
                        ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700"><i class="fa-solid fa-rotate-left text-[10px]"></i> Revisi</span>`
                        : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800"><i class="fa-solid fa-clock text-[10px]"></i> Menunggu Leader</span>`);
                const pctOk = val.kestabilan_data?.persen_ok ?? val.kestabilan_persen ?? 0;

                return `
                    <tr class="hover:bg-slate-50 transition-colors">
                        <td class="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">${formatDate(r.tanggal)}</td>
                        <td class="px-4 py-3.5">
                            <span class="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold mb-0.5">Kestabilan Proses (${esc(r.mc_number)})</span>
                            <div class="font-bold text-slate-800">${esc(r.nama_part)}</div>
                            <div class="font-mono text-xs text-slate-500">${esc(r.nomor_part || '-')}</div>
                        </td>
                        <td class="px-4 py-3.5 text-xs font-semibold text-slate-700">${esc(r.nama_customer || '-')}</td>
                        <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(r.no_lot || '-')}</td>
                        <td class="px-4 py-3.5 text-xs font-bold text-slate-800">${esc(val.dibuat_by || r.qc_nama || '-')}</td>
                        <td class="px-4 py-3.5 text-center">
                            <span class="px-2 py-0.5 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200">${pctOk}% OK</span>
                        </td>
                        <td class="px-4 py-3.5 text-center">
                            ${badge}
                            ${st === 'rejected' && val.diketahui_note ? `<div class="text-[11px] text-red-600 mt-1">${esc(val.diketahui_note)}</div>` : ''}
                        </td>
                        <td class="px-4 py-3.5 text-right whitespace-nowrap">
                            <div class="inline-flex items-center gap-1.5">
                                <button type="button" onclick="Views.IPQCProses.openStabilitySheetModal(Views.ApprovalIRD._stabCache[${r.id}])"
                                        class="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold inline-flex items-center gap-1">
                                    <i class="fa-solid fa-eye"></i> View Kestabilan
                                </button>
                                ${canLeader && st === 'pending_leader' ? `
                                    <button type="button" onclick="Views.ApprovalIRD.approveKestabilan(${r.id}, '${esc(r.nama_part)}')"
                                            class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs"
                                            title="TTD Diketahui (Leader)">
                                        <i class="fa-solid fa-check"></i>
                                    </button>
                                    <button type="button" onclick="Views.ApprovalIRD.rejectKestabilan(${r.id}, '${esc(r.nama_part)}')"
                                            class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs"
                                            title="Tolak & Minta Revisi">
                                        <i class="fa-solid fa-xmark"></i>
                                    </button>
                                ` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }

            const st = r.ird_approval_status || 'pending_kabag';
            const badge = st === 'approved'
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800"><i class="fa-solid fa-lock text-[10px]"></i> Approved (${esc(r.ird_approved_by || 'Kabag')})</span>`
                : (st === 'rejected'
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700"><i class="fa-solid fa-rotate-left text-[10px]"></i> Revisi</span>`
                    : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800"><i class="fa-solid fa-clock text-[10px]"></i> Menunggu Kabag</span>`);

            const jdg = r.ird_overall_judgment || 'OK';
            const jdgBadge = jdg === 'NG'
                ? `<span class="px-2 py-0.5 rounded-full text-xs font-black bg-red-100 text-red-700 border border-red-200">NG</span>`
                : `<span class="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-700 border border-emerald-200">OK</span>`;

            return `
                <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">${formatDateTime(r.tanggal_waktu)}</td>
                    <td class="px-4 py-3.5">
                        <span class="inline-block px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold mb-0.5">IRD Incoming</span>
                        <div class="font-bold text-slate-800">${esc(r.nama_item)}</div>
                        <div class="font-mono text-xs text-slate-500">${esc(r.nomor_item || '-')}</div>
                    </td>
                    <td class="px-4 py-3.5 text-xs font-semibold text-slate-700">${esc(r.nama_supplier || '-')}</td>
                    <td class="px-4 py-3.5 font-mono text-xs text-slate-600">${esc(r.no_lot)}</td>
                    <td class="px-4 py-3.5 text-xs font-bold text-slate-800">${esc(r.ird_inspected_by || r.created_by_name || '-')}</td>
                    <td class="px-4 py-3.5 text-center">${jdgBadge}</td>
                    <td class="px-4 py-3.5 text-center">
                        ${badge}
                        ${st === 'rejected' && r.ird_approval_note ? `<div class="text-[11px] text-red-600 mt-1">${esc(r.ird_approval_note)}</div>` : ''}
                    </td>
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                            <button type="button" onclick="Views.IRD.openReportSheetModal(${r.id})"
                                    class="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                                    title="Lihat Hasil IRD (Read-only)">
                                <i class="fa-solid fa-eye"></i> View IRD
                            </button>
                            ${canKabag && st === 'pending_kabag' ? `
                                <button type="button" onclick="Views.ApprovalIRD.approve(${r.id}, '${esc(r.nama_item)}')"
                                        class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 shadow-xs"
                                        title="Approve & Kunci IRD">
                                    <i class="fa-solid fa-check"></i>
                                </button>
                                <button type="button" onclick="Views.ApprovalIRD.reject(${r.id}, '${esc(r.nama_item)}')"
                                        class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 shadow-xs"
                                        title="Tolak & Minta Revisi">
                                    <i class="fa-solid fa-xmark"></i>
                                </button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    },

    async approveKestabilan(id, partName) {
        const confirm = await Swal.fire({
            title: 'TTD Diketahui (Leader)?',
            text: `Tandatangani Data Kestabilan Proses untuk "${partName}"?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-check mr-1"></i> Ya, Tandatangani',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#059669'
        });
        if (!confirm.isConfirmed) return;

        const res = await fetch('api/ipqc_proses.php?action=kestabilan_approve_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, decision: 'approve' })
        });
        const json = await res.json();
        if (json.success) {
            Swal.fire('Tersimpan', json.message, 'success');
            await this.loadList();
        } else {
            Swal.fire('Gagal', json.message, 'error');
        }
    },

    async rejectKestabilan(id, partName) {
        const resPrompt = await Swal.fire({
            title: 'Tolak & Minta Revisi Kestabilan?',
            text: `Masukkan catatan revisi untuk "${partName}":`,
            input: 'textarea',
            inputPlaceholder: 'Contoh: Lengkapi data shot atau cek ulang berat...',
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-xmark mr-1"></i> Kirim Revisi',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#dc2626'
        });
        if (!resPrompt.isConfirmed) return;

        const res = await fetch('api/ipqc_proses.php?action=kestabilan_approve_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, decision: 'reject', note: (resPrompt.value || '').trim() })
        });
        const json = await res.json();
        if (json.success) {
            Swal.fire('Dikembalikan', json.message, 'info');
            await this.loadList();
        } else {
            Swal.fire('Gagal', json.message, 'error');
        }
    },

    async approve(id, itemName) {
        const confirm = await Swal.fire({
            title: 'Approve & Kunci IRD?',
            text: `Setujui hasil IRD untuk "${itemName}"? Setelah di-approve, laporan IRD akan tersimpan dan tidak dapat diubah kembali.`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-check mr-1"></i> Ya, Approve',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#059669'
        });
        if (!confirm.isConfirmed) return;

        const res = await fetch('api/incoming.php?action=ird_approve_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, decision: 'approve' })
        });
        const json = await res.json();
        if (json.success) {
            Swal.fire('Approved', json.message, 'success');
            await this.loadList();
        } else {
            Swal.fire('Gagal', json.message, 'error');
        }
    },

    async reject(id, itemName) {
        const resPrompt = await Swal.fire({
            title: 'Tolak & Minta Revisi IRD?',
            text: `Masukkan catatan revisi untuk "${itemName}" agar muncul notifikasi di Laporan Harian Incoming:`,
            input: 'textarea',
            inputPlaceholder: 'Contoh: Cek ulang ketebalan / lengkapi No. Instrument...',
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-xmark mr-1"></i> Kirim Revisi',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#dc2626'
        });
        if (!resPrompt.isConfirmed) return;

        const res = await fetch('api/incoming.php?action=ird_approve_action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, decision: 'reject', note: (resPrompt.value || '').trim() })
        });
        const json = await res.json();
        if (json.success) {
            Swal.fire('Dikembalikan', json.message, 'info');
            await this.loadList();
        } else {
            Swal.fire('Gagal', json.message, 'error');
        }
    }
};
