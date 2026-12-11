/**
 * assets/js/views_reports.js - QC Reports & Problem Controllers
 */

// =========================================================================
// 10. LAPORAN HARIAN IPQC PROSES (MESIN MC 01 - 35)
// =========================================================================
Views.IPQCProses = {
    selectedDate: new Date().toISOString().slice(0, 10),
    activeMc: null,

    async render(container) {
        const isPrivileged = ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'].includes(App.user.role);
        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);
        const today = new Date().toISOString().slice(0, 10);
        this.selectedDate = isPrivileged ? this.selectedDate : today;

        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-industry text-blue-600"></i> Laporan Harian IPQC Proses
                        </h1>
                        <p class="text-sm text-slate-500">Pengecekan proses injection molding (MC 01 - 35) per shift, validasi proses, & 3 periode check.</p>
                    </div>

                    <div class="flex items-center gap-2 flex-wrap">
                        ${isPrivileged ? `
                            <div class="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs">
                                <label class="text-xs font-bold text-slate-500 uppercase">Tanggal:</label>
                                <input type="date" id="ipqc-date-picker" value="${this.selectedDate}" onchange="Views.IPQCProses.onDateChange(this.value)" 
                                       class="text-sm font-semibold text-slate-800 border-0 focus:ring-0 p-0">
                            </div>
                        ` : `
                            <div class="px-3 py-2 bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold rounded-xl flex items-center gap-2">
                                <i class="fa-solid fa-lock"></i> Mode Operator QC (Hanya Hari Ini: ${formatDate(today)})
                            </div>
                        `}

                        ${canEdit ? `
                            <button onclick="Views.IPQCProses.promptAddCustomMc()" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5">
                                <i class="fa-solid fa-plus"></i> Tambah Mesin MC
                            </button>
                        ` : ''}
                    </div>
                </div>

                <!-- Status Color Legend -->
                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
                    <div class="flex items-center gap-4 flex-wrap">
                        <span class="text-slate-500 uppercase tracking-wider font-bold">Indikator Mesin:</span>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-400 inline-block"></span>
                            <span class="text-slate-700">Putih = Belum Dicheck</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-amber-400 inline-block"></span>
                            <span class="text-amber-700">Kuning = Pengecekan Berlangsung</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-emerald-500 inline-block"></span>
                            <span class="text-emerald-700">Hijau = Selesai / Close</span>
                        </div>
                    </div>
                    <div class="text-slate-400 text-[11px]">
                        Klik pada kotak mesin untuk menambah atau mengedit part
                    </div>
                </div>

                <!-- MC Grid Container -->
                <div id="ipqc-mc-grid-container" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-3">
                    <div class="col-span-full text-center p-8 text-slate-400">
                        <i class="fa-solid fa-spinner fa-spin text-2xl text-blue-600"></i>
                        <span class="ml-2 font-medium">Memuat grid mesin MC...</span>
                    </div>
                </div>
            </div>
        `;

        await this.loadGrid();
    },

    async onDateChange(date) {
        this.selectedDate = date;
        await this.loadGrid();
    },

    async loadGrid() {
        const res = await fetch(`api/ipqc_proses.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
        const data = await res.json();
        const container = document.getElementById('ipqc-mc-grid-container');
        if (!container) return;

        if (!data.success) {
            container.innerHTML = `<div class="col-span-full p-6 text-red-500 text-center">Gagal memuat status mesin.</div>`;
            return;
        }

        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);

        container.innerHTML = data.grid.map(box => {
            const colorClass =
                box.status_color === 'green' ? 'mc-status-green' :
                    box.status_color === 'yellow' ? 'mc-status-yellow' : 'mc-status-white';

            const statusText =
                box.status_color === 'green' ? 'Selesai' :
                    box.status_color === 'yellow' ? 'Berjalan' : 'Belum Cek';

            const isFilledVal = (v) => String(v || '').trim() !== '' && String(v || '').trim() !== '-';
            const getPartIrdState = (p) => {
                const hasIrdDef = Boolean(p.ird_id || p.master_ird_id || (Array.isArray(p.ird_results) && p.ird_results.length > 0));
                if (!hasIrdDef) return 'none';
                const rows = Array.isArray(p.ird_results) ? p.ird_results : [];
                const anyFilled = rows.some(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].some(isFilledVal));
                if (!anyFilled) return 'unfilled';
                const allFilled = rows.length > 0 && rows.every(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].every(isFilledVal));
                return allFilled ? 'done' : 'partial';
            };
            const partIrdStates = box.parts.map(getPartIrdState);
            const hasUnfilledIrd = partIrdStates.includes('unfilled');
            const hasPartialIrd = !hasUnfilledIrd && partIrdStates.includes('partial');

            const partsList = box.parts.map(p => `
                <div class="text-[11px] font-semibold truncate border-b border-black/5 py-0.5 flex items-center justify-between">
                    <span class="truncate" title="${esc(p.nama_part)}">${esc(p.nama_part)}</span>
                    <span class="text-[10px] ${p.status === 'Close' ? 'text-emerald-700' : 'text-amber-700'} font-bold ml-1">${esc(p.status)}</span>
                </div>
            `).join('');

            return `
                <div class="mc-box ${colorClass} p-3 rounded-xl shadow-xs flex flex-col justify-between min-h-[140px]" onclick="Views.IPQCProses.openMcDetails('${box.mc_number}')">
                    <div>
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="font-extrabold text-sm tracking-tight">${esc(box.mc_number)}</span>
                            <span class="status-badge px-2 py-0.5 rounded-full text-[10px] font-bold">
                                ${statusText}
                            </span>
                        </div>
                        <div class="text-[10px] text-slate-500 font-medium mb-1">
                            ${box.total_parts ? `${box.total_parts} Part Running` : 'Belum ada part'}
                        </div>
                        <div class="space-y-0.5 max-h-16 overflow-y-auto">
                            ${partsList}
                        </div>
                        ${hasUnfilledIrd ? `
                            <div class="mt-1.5">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200" title="Ada part yang belum mengisi Pemeriksaan IRD">
                                    <i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Belum isi IRD
                                </span>
                            </div>
                        ` : (hasPartialIrd ? `
                            <div class="mt-1.5">
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title="Pengisian IRD belum selesai (masih ada periode awal/tengah/akhir yang belum diisi)">
                                    <i class="fa-solid fa-clock text-[9px]"></i> IRD Belum Selesai
                                </span>
                            </div>
                        ` : '')}
                    </div>

                    ${canEdit ? `
                        <div class="mt-2 pt-1.5 border-t border-black/5 flex items-center justify-between gap-1 text-[11px]">
                            <button onclick="event.stopPropagation(); Views.IPQCProses.openPartModal('${box.mc_number}')" class="text-blue-600 hover:text-blue-800 font-bold hover:underline">
                                + Part
                            </button>
                            ${box.total_parts ? `
                                <button onclick="event.stopPropagation(); Views.IPQCProses.promptPlanningChange('${box.mc_number}')" class="text-slate-500 hover:text-slate-800 text-[10px]" title="Perubahan Planning">
                                    <i class="fa-solid fa-arrows-rotate"></i> Ganti Plan
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    },

    async openMcDetails(mcNumber) {
        const res = await fetch(`api/ipqc_proses.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
        const data = await res.json();
        const mcData = (data.grid || []).find(g => g.mc_number === mcNumber);
        const parts = mcData ? mcData.parts : [];
        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);

        let partsHtml = '';
        let partsTabsHtml = '';

        if (parts.length === 0) {
            partsHtml = `<div class="p-6 text-center text-slate-400">Belum ada data part yang dicek pada ${mcNumber} untuk tanggal ${formatDate(this.selectedDate)}.</div>`;
        } else {

            // Membuat tab untuk setiap part
            partsTabsHtml = parts.map((p, idx) => `
        <button
            type="button"
            onclick="Views.IPQCProses.switchMcPartTab(${idx})"
            class="mc-part-tab flex-shrink-0 px-4 py-2.5 rounded-lg text-xs font-bold border
            ${idx === 0
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-200'}"
        >
            ${esc(p.nama_part)}
        </button>
    `).join('');

            partsHtml = parts.map((p, idx) => {
                const val = p.validation_data || {};
                const pa = p.periode_awal || {};
                const pt = p.periode_tengah || {};
                const pk = p.periode_akhir || {};

                return `
                    <div
                        id="mc-part-pane-${idx}"
                        class="${idx === 0 ? '' : 'hidden'} bg-white border rounded-xl p-4 shadow-xs space-y-3"
                    >
                        <div class="flex items-center justify-between border-b pb-2">
                            <div>
                                <span class="text-xs font-bold text-slate-400">Part #${idx + 1}</span>
                                <h4 class="font-extrabold text-base text-slate-800">${esc(p.nama_part)}</h4>
                                <div class="text-xs text-slate-500 font-mono">${esc(p.kode_part)} | Lot: ${esc(p.no_lot || '-')}</div>
                            </div>
                            <div class="text-right">
                                <span class="px-2.5 py-1 rounded-full text-xs font-bold ${p.status === 'Close' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                                    Status: ${esc(p.status)}
                                </span>
                                ${(() => {
                                    const hasIrdDef = Boolean(p.ird_id || p.master_ird_id || (Array.isArray(p.ird_results) && p.ird_results.length > 0));
                                    if (!hasIrdDef) return '';
                                    const isFilled = (v) => String(v || '').trim() !== '' && String(v || '').trim() !== '-';
                                    const rows = Array.isArray(p.ird_results) ? p.ird_results : [];
                                    const anyFilled = rows.some(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].some(isFilled));
                                    const allFilled = rows.length > 0 && rows.every(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].every(isFilled));
                                    if (!anyFilled) {
                                        return `<div class="mt-1"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Belum isi IRD</span></div>`;
                                    }
                                    if (!allFilled) {
                                        return `<div class="mt-1"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"><i class="fa-solid fa-clock text-[9px]"></i> Pengisian IRD Belum Selesai</span></div>`;
                                    }
                                    return '';
                                })()}
                                ${p.alasan_close ? `<div class="text-[10px] text-red-600 mt-0.5">Alasan: ${esc(p.alasan_close)}</div>` : ''}
                            </div>
                        </div>

                        <!-- 3 Periods overview -->
                        <div class="grid grid-cols-3 gap-2 text-xs">
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Awal</span>
                                <div class="font-bold text-slate-800">${pa.qty ? `${pa.qty} pcs` : '-'} (Box: ${pa.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pa.timestamp || 'Belum diisi'}</div>
                            </div>
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Tengah</span>
                                <div class="font-bold text-slate-800">${pt.qty ? `${pt.qty} pcs` : '-'} (Box: ${pt.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pt.timestamp || 'Belum diisi'}</div>
                            </div>
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Akhir</span>
                                <div class="font-bold text-slate-800">${pk.qty ? `${pk.qty} pcs` : '-'} (Box: ${pk.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pk.timestamp || 'Belum diisi'}</div>
                            </div>
                        </div>

                        ${p.has_validation ? `
                            <div class="bg-blue-50/70 border border-blue-200 rounded-lg p-2.5 text-xs">
                                <div class="flex items-center justify-between font-bold text-blue-900 mb-1">
                                    <span><i class="fa-solid fa-stamp mr-1"></i> Validasi Proses: ${esc(val.no_validasi || '-')}</span>
                                    <span class="px-2 py-0.5 rounded text-[11px] ${val.keputusan_akhir === 'OK' ? 'bg-emerald-200 text-emerald-900' : 'bg-red-200 text-red-900'}">Keputusan: ${esc(val.keputusan_akhir || 'OK')}</span>
                                </div>
                                <div class="text-slate-600 text-[11px]">Setter: ${esc(val.setter_name || '-')} | Waktu: ${esc(val.waktu_validasi || '-')} | Kestabilan: ${esc(val.kestabilan_persen || '-')}%</div>
                            </div>
                        ` : ''}

                        <div class="flex justify-end items-center gap-2 pt-2 border-t">
                            <button onclick="Views.IRD.openSheetModal(null, ${p.id}, 'ipqc_proses')" class="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold border border-blue-200 flex items-center gap-1.5" title="Lihat Lembar Dokumen IRD Form-QC-02">
                                <i class="fa-solid fa-file-invoice text-blue-600"></i> Lembar IRD (Form-QC-02)
                            </button>
                            ${canEdit ? `
                                <button onclick="Views.IPQCProses.openPartModal('${mcNumber}', ${p.id})" class="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold">
                                    <i class="fa-solid fa-pen-to-square mr-1"></i> Edit Pemeriksaan Part
                                </button>
                                <button onclick="Views.IPQCProses.deletePart(${p.id}, '${mcNumber}')" class="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold">
                                    <i class="fa-solid fa-trash mr-1"></i> Hapus
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }

                Swal.fire({
            title: `Detail Part Mesin ${mcNumber}`,
            width: '750px',
            html: `
                <div class="text-left space-y-3 max-h-[70vh] overflow-y-auto px-1">
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-slate-500 font-semibold">Tanggal: ${formatDate(this.selectedDate)}</span>
                        ${canEdit ? `
                            <button onclick="Views.IPQCProses.openPartModal('${mcNumber}')" class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-xs">
                                + Tambah Kode Part Lain pada ${mcNumber}
                            </button>
                        ` : ''}
                    </div>
                    <div id="mc-part-tabs" class="flex gap-2 overflow-x-auto pb-2">
                        ${partsTabsHtml}
                    </div>

                    <div>
                        ${partsHtml}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    switchMcPartTab(index) {
        document.querySelectorAll('[id^="mc-part-pane-"]').forEach((pane, i) => {
            pane.classList.toggle('hidden', i !== index);
        });

        document.querySelectorAll('.mc-part-tab').forEach((tab, i) => {
            const active = i === index;

            tab.classList.toggle('bg-blue-600', active);
            tab.classList.toggle('text-white', active);
            tab.classList.toggle('border-blue-600', active);

            tab.classList.toggle('bg-white', !active);
            tab.classList.toggle('text-slate-600', !active);
            tab.classList.toggle('border-slate-200', !active);
        });
    },

    async openPartModal(mcNumber, partRecordId = null) {
        let pData = null;
        if (partRecordId) {
            const res = await fetch(`api/ipqc_proses.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
            const data = await res.json();
            for (const box of data.grid || []) {
                const found = (box.parts || []).find(p => p.id === partRecordId);
                if (found) { pData = found; break; }
            }
        }

        const partsReguler = App.cache.partsReguler;
        const mpProd = App.cache.mpProd;
        const jenisNgList = App.cache.jenisNg;

        const draftKey = `ipqc_val_stab_draft_${mcNumber}_${this.selectedDate}_${pData ? pData.id : 'new'}`;
        let savedDraft = null;
        try {
            const rawDraft = localStorage.getItem(draftKey);
            if (rawDraft) savedDraft = JSON.parse(rawDraft);
        } catch (e) { savedDraft = null; }

        const val = { ...(pData?.validation_data || {}), ...(savedDraft?.validation_data || {}) };
        if (savedDraft?.has_validation !== undefined) {
            pData = pData ? { ...pData, has_validation: savedDraft.has_validation } : { has_validation: savedDraft.has_validation };
        }
        const pa = pData?.periode_awal || {};
        const pt = pData?.periode_tengah || {};
        const pk = pData?.periode_akhir || {};
        const ngItems = pData?.temuan_ng || [];

        let nextValNo = val.no_validasi || '';
        if (!nextValNo) {
            try {
                const valRes = await fetch(
                    `api/ipqc_proses.php?action=get_next_validation_no&mc_number=${encodeURIComponent(mcNumber)}`
                ).then(r => r.json());
                nextValNo = valRes.no_validasi || '';
            } catch (e) { }
        }

        const hasValChecked = pData ? (pData.has_validation ? 'checked' : '') : '';
        let ipqcTabs = [{
            id: Date.now(),
            label: 'Part 1',
            recordId: pData ? pData.id : '',
            state: null
        }];

        let activeIpqcTab = 0;
        let isRestoringIpqcTab = false;

        const ipqcTabControlIds = [
            'form-ipqc-id', 'form-ipqc-part-id', 'form-ipqc-part-search', 'form-ipqc-lot', 'form-ipqc-prod-id', 'form-ipqc-prod-search',
            'form-ipqc-has-val', 'val-waktu', 'val-nomor', 'val-setter',
            'val-chk-setup', 'val-chk-break', 'val-chk-stop',
            'val-visual-decision', 'val-visual-ket', 'val-wt-std', 'val-wt-act',
            'val-final-decision', 'val-lead-name',
            'per-awal-box', 'per-awal-qty', 'per-tengah-box', 'per-tengah-qty',
            'per-akhir-box', 'per-akhir-qty', 'form-ipqc-problem',
            'form-ipqc-tindakan', 'form-ipqc-status', 'form-ipqc-ird-id'
        ];

        const captureIpqcTab = () => {
            const state = {};
            document.querySelectorAll(
                '#form-ipqc-id, #form-ipqc-part-id, #form-ipqc-part-search, #form-ipqc-lot, #form-ipqc-prod-id, #form-ipqc-prod-search, ' +
                '#form-ipqc-has-val, #val-waktu, #val-nomor, #val-setter, ' +
                '#val-chk-setup, #val-chk-break, #val-chk-stop, ' +
                '#val-visual-decision, #val-visual-ket, #val-wt-std, #val-wt-act, ' +
                '#val-final-decision, #val-lead-name, ' +
                '#stab-persen, #stab-status, #stab-cycle-time, #stab-qty, #stab-note, ' +
                '#per-awal-box, #per-awal-qty, #per-tengah-box, #per-tengah-qty, ' +
                '#per-akhir-box, #per-akhir-qty, #form-ipqc-problem, ' +
                '#form-ipqc-tindakan, #form-ipqc-status, #form-ipqc-ird-id'
            ).forEach(el => {
                state[el.id] = {
                    value: el.value,
                    checked: el.checked
                };
            });

            ['awal', 'tengah', 'akhir'].forEach(p => {
                state['stamp-' + p] = document.getElementById('stamp-' + p)?.innerText || '-';
            });

            state.ng = [...document.querySelectorAll('.ipqc-ng-row')].map(row => ({
                jenis_ng: row.querySelector('.ipqc-ng-sel')?.value || '',
                qty: row.querySelector('.ipqc-ng-qty')?.value || ''
            }));

            state.sigQC = document.getElementById('canvas-sig-qc')?.toDataURL() || '';
            state.sigLead = document.getElementById('canvas-sig-lead')?.toDataURL() || '';

            state.nomorPart = document.getElementById('ipqc-auto-nomor')?.innerText || '-';
            state.type = document.getElementById('ipqc-auto-type')?.innerText || '-';
            state.customer = document.getElementById('ipqc-auto-cust')?.innerText || '-';

            state.kestabilan = Views.IPQCProses.collectStabilityData();
            state.valPhotos = [...(Views.IPQCProses._valPhotos || [])];
            state.visualChecklist = Views.IPQCProses.collectVisualChecklist();

            state.irdRows = [...document.querySelectorAll('.ipqc-ird-row')].map(row => ({
                no: row.dataset.no,
                category: row.dataset.category,
                item: row.dataset.item,
                methode: row.dataset.methode,
                standard: row.dataset.standard,
                awal: row.querySelector('.ird-inp-awal')?.value || '',
                tengah: row.querySelector('.ird-inp-tengah')?.value || '',
                akhir: row.querySelector('.ird-inp-akhir')?.value || '',
                ket: row.querySelector('.ird-inp-ket')?.value || 'OK'
            }));

            return state;
        };

        const restoreIpqcTab = (state) => {
            isRestoringIpqcTab = true;

            document.querySelectorAll(
                '#form-ipqc-id, #form-ipqc-part-id, #form-ipqc-part-search, #form-ipqc-lot, #form-ipqc-prod-id, #form-ipqc-prod-search, ' +
                '#form-ipqc-has-val, #val-waktu, #val-nomor, #val-setter, ' +
                '#val-chk-setup, #val-chk-break, #val-chk-stop, ' +
                '#val-visual-decision, #val-visual-ket, #val-wt-std, #val-wt-act, ' +
                '#val-final-decision, #val-lead-name, ' +
                '#stab-persen, #stab-status, #stab-cycle-time, #stab-qty, #stab-note, ' +
                '#per-awal-box, #per-awal-qty, #per-tengah-box, #per-tengah-qty, ' +
                '#per-akhir-box, #per-akhir-qty, #form-ipqc-problem, ' +
                '#form-ipqc-tindakan, #form-ipqc-status, #form-ipqc-ird-id'
            ).forEach(el => {
                const v = state[el.id];
                if (!v) return;
                el.value = v.value ?? '';
                if (el.type === 'checkbox') el.checked = !!v.checked;
            });

            ['awal', 'tengah', 'akhir'].forEach(p => {
                const stamp = document.getElementById('stamp-' + p);
                if (stamp) stamp.innerText = state['stamp-' + p] || '-';
            });

            const partId = document.getElementById('form-ipqc-part-id')?.value;
            Views.IPQCProses.onPartSelected(partId);

            document.getElementById('ipqc-ng-container').innerHTML = '';
            (state.ng || []).forEach(it => Views.IPQCProses.addNgRow(it.jenis_ng, it.qty));

            Views.IPQCProses.toggleValidationSection(
                document.getElementById('form-ipqc-has-val').checked
            );

            Views.IPQCProses.initSignatures(state.sigQC || '', state.sigLead || '');
            Views.IPQCProses._valPhotos = Array.isArray(state.valPhotos) ? [...state.valPhotos] : [];
            Views.IPQCProses.renderValidationPhotos();
            if (state.kestabilan) {
                Views.IPQCProses.initStabilityTable(state.kestabilan);
            } else {
                Views.IPQCProses.initStabilityTable({});
            }

            if (Array.isArray(state.irdRows) && state.irdRows.length > 0) {
                state.irdRows.forEach(sr => {
                    const row = document.querySelector(`.ipqc-ird-row[data-no="${sr.no}"][data-item="${sr.item}"]`);
                    if (row) {
                        if (row.querySelector('.ird-inp-awal')) row.querySelector('.ird-inp-awal').value = sr.awal;
                        if (row.querySelector('.ird-inp-tengah')) row.querySelector('.ird-inp-tengah').value = sr.tengah;
                        if (row.querySelector('.ird-inp-akhir')) row.querySelector('.ird-inp-akhir').value = sr.akhir;
                        if (row.querySelector('.ird-inp-ket')) row.querySelector('.ird-inp-ket').value = sr.ket;
                    }
                });
            }

            if (state.visualChecklist) {
                Views.IPQCProses.restoreVisualChecklist(state.visualChecklist);
            }

            isRestoringIpqcTab = false;
        };

        Swal.fire({
            title: pData ? `Edit Part pada ${mcNumber}` : `Input Pengecekan Part pada ${mcNumber}`,
            width: '900px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                <div class="sticky top-0 z-20 bg-white pt-1 pb-2.5 border-b border-slate-200 space-y-2">
                    <div class="flex items-center gap-2 overflow-x-auto pb-1" id="ipqc-part-tabs">
                        <button type="button"
                            class="ipqc-part-tab px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold whitespace-nowrap">
                            Part 1
                        </button>
                        <button type="button"
                            id="ipqc-add-part-tab"
                            class="px-3 py-2 rounded-lg border border-dashed border-blue-400 text-blue-600 text-xs font-bold whitespace-nowrap">
                            + Tambah Part
                        </button>
                    </div>

                    <!-- Section Switcher (Data Part | Pemeriksaan IRD | Validasi | Kestabilan) -->
                    <div class="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl" id="ipqc-section-tabs">
                        <button type="button" id="ipqc-tab-sec-part" onclick="Views.IPQCProses.switchSection('part')"
                                class="flex-1 min-w-[110px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all bg-white text-blue-700 shadow-xs">
                            <i class="fa-solid fa-cube"></i>
                            <span>Data Part</span>
                        </button>
                        <button type="button" id="ipqc-tab-sec-ird" onclick="Views.IPQCProses.switchSection('ird')"
                                class="flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900">
                            <i class="fa-solid fa-file-circle-check"></i>
                            <span>Pemeriksaan IRD</span>
                        </button>
                        <button type="button" id="ipqc-tab-sec-val" onclick="Views.IPQCProses.switchSection('val')"
                                class="${hasValChecked ? '' : 'hidden '}flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900">
                            <i class="fa-solid fa-stamp"></i>
                            <span>Validasi Proses</span>
                        </button>
                        <button type="button" id="ipqc-tab-sec-stab" onclick="Views.IPQCProses.switchSection('stab')"
                                class="${hasValChecked ? '' : 'hidden '}flex-1 min-w-[110px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900">
                            <i class="fa-solid fa-chart-line"></i>
                            <span>Kestabilan</span>
                        </button>
                    </div>
                </div>
                    <input type="hidden" id="form-ipqc-id" value="${pData ? pData.id : ''}">
                    <input type="hidden" id="form-ipqc-mc" value="${mcNumber}">
                    <input type="hidden" id="form-ipqc-tgl" value="${this.selectedDate}">

                    <!-- SECTION 1: DATA PART -->
                    <div id="ipqc-section-part" class="space-y-4">

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Kode Part Reguler <span class="text-red-500">*</span></label>
                            <div class="relative">
    <input
        id="form-ipqc-part-search"
        type="text"
        autocomplete="off"
        value="${pData ? esc(partsReguler.find(pr => pr.id == pData.kode_part_id)?.kode_part || '') : ''}"
        placeholder="Ketik nama part, nomor part, atau customer..."
        onfocus="Views.IPQCProses.showPartSuggestions(this.value)"
        oninput="Views.IPQCProses.onPartSearchInput(this.value)"
        class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">

    <div
        id="ipqc-part-suggestions"
        class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-64 overflow-y-auto z-[99999] text-left">
    </div>

    <input
        type="hidden"
        id="form-ipqc-part-id"
        value="${pData ? pData.kode_part_id : ''}">
</div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">No. Lot</label>
                            <input id="form-ipqc-lot" type="text" value="${pData ? esc(pData.no_lot) : ''}" placeholder="Contoh: LOT-01-A" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">
                        </div>
                    </div>

                    <div class="bg-slate-50 border rounded-xl p-3 grid grid-cols-3 gap-2 text-xs">
                        <div>
                            <span class="text-slate-500 block">Nomor Part:</span>
                            <span id="ipqc-auto-nomor" class="font-bold text-slate-800">${pData ? esc(pData.nomor_part) : '-'}</span>
                        </div>
                        <div>
                            <span class="text-slate-500 block">Type:</span>
                            <span id="ipqc-auto-type" class="font-bold text-blue-700">${pData ? esc(pData.type) : '-'}</span>
                        </div>
                        <div>
                            <span class="text-slate-500 block">Customer:</span>
                            <span id="ipqc-auto-cust" class="font-bold text-slate-800">${pData ? esc(pData.nama_customer) : '-'}</span>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
    <label class="text-xs font-bold text-slate-600 uppercase">Manpower Produksi</label>

    <div class="relative">
        <input
            id="form-ipqc-prod-search"
            type="text"
            autocomplete="off"
            value="${pData ? esc(mpProd.find(mp => mp.id == pData.mp_prod_id)?.nama_mp || '') : ''}"
            placeholder="Ketik nama atau kode operator..."
            onfocus="Views.IPQCProses.showMpSuggestions(this.value)"
            oninput="Views.IPQCProses.onMpSearchInput(this.value)"
            class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-blue-500">

        <div
            id="ipqc-mp-suggestions"
            class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-56 overflow-y-auto z-[99999]">
        </div>

        <input
            type="hidden"
            id="form-ipqc-prod-id"
            value="${pData ? pData.mp_prod_id : ''}">
    </div>
</div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Manpower QC (Otomatis)</label>
                            <input type="text" disabled value="${App.user.nama_mp} (${App.user.role})" class="w-full px-3 py-2 bg-slate-100 border rounded-lg text-sm mt-1 text-slate-600 font-semibold">
                        </div>
                    </div>

                    <!-- TOGGLE VALIDASI PROSES (MEMBUKA TAB VALIDASI & KESTABILAN) -->
                    <div class="border rounded-xl p-3.5 bg-white shadow-xs">
                        <div class="flex items-center justify-between">
                            <label class="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" id="form-ipqc-has-val" onchange="Views.IPQCProses.toggleValidationSection(this.checked)" ${hasValChecked} class="rounded text-blue-600 w-4 h-4">
                                <div>
                                    <span class="font-extrabold text-sm text-slate-800 block">Validasi Proses &amp; Kestabilan (Ada / Tidak)</span>
                                    <span class="text-[11px] text-slate-500">Centang untuk memunculkan tab khusus <b>Validasi Proses</b> dan <b>Kestabilan</b> di atas.</span>
                                </div>
                            </label>
                            <div class="flex items-center gap-2">
                                <button type="button" id="ipqc-btn-goto-val" onclick="Views.IPQCProses.switchSection('val')" class="${hasValChecked ? '' : 'hidden '}px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold hover:bg-blue-100">
                                    Isi Validasi &rarr;
                                </button>
                                <button type="button" onclick="Views.IPQCProses.resetValidationForm()" class="text-xs text-red-500 hover:underline">
                                    <i class="fa-solid fa-arrow-rotate-left"></i> Reset
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- 3 PERIODE CHECK -->
                    <div class="border rounded-xl p-4 bg-slate-50">
                        <div class="mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Periode Check (Awal, Tengah, Akhir)</span>
                            <p class="text-[11px] text-slate-500">Stamp waktu otomatis ketika Qty & No. Box diisi.</p>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-blue-700 uppercase">1. Periode Awal</span>
                                    <span id="stamp-awal" class="text-[10px] text-slate-400 font-mono">${pa.timestamp || '-'}</span>
                                </div>
                                <input id="per-awal-box" type="text" value="${pa.no_box || ''}" oninput="Views.IPQCProses.touchPeriod('awal')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="per-awal-qty" type="number" step="any" value="${pa.qty || ''}" oninput="Views.IPQCProses.touchPeriod('awal')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>

                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-indigo-700 uppercase">2. Periode Tengah</span>
                                    <span id="stamp-tengah" class="text-[10px] text-slate-400 font-mono">${pt.timestamp || '-'}</span>
                                </div>
                                <input id="per-tengah-box" type="text" value="${pt.no_box || ''}" oninput="Views.IPQCProses.touchPeriod('tengah')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="per-tengah-qty" type="number" step="any" value="${pt.qty || ''}" oninput="Views.IPQCProses.touchPeriod('tengah')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>

                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-purple-700 uppercase">3. Periode Akhir</span>
                                    <span id="stamp-akhir" class="text-[10px] text-slate-400 font-mono">${pk.timestamp || '-'}</span>
                                </div>
                                <input id="per-akhir-box" type="text" value="${pk.no_box || ''}" oninput="Views.IPQCProses.touchPeriod('akhir')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="per-akhir-qty" type="number" step="any" value="${pk.qty || ''}" oninput="Views.IPQCProses.touchPeriod('akhir')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>
                        </div>
                    </div>

                    <!-- Temuan QC -->
                    <div class="border rounded-xl p-3.5 bg-slate-50">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Temuan QC (Defect & Qty)</span>
                            <button type="button" onclick="Views.IPQCProses.addNgRow()" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-bold flex items-center gap-1">
                                <i class="fa-solid fa-plus"></i> Tambah NG
                            </button>
                        </div>
                        <div id="ipqc-ng-container" class="space-y-2"></div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Informasi Problem</label>
                            <input id="form-ipqc-problem" type="text" value="${pData ? esc(pData.informasi_problem) : ''}" placeholder="Keterangan problem" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Tindakan</label>
                            <input id="form-ipqc-tindakan" type="text" value="${pData ? esc(pData.tindakan) : ''}" placeholder="Tindakan" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase">Status Pengecekan</label>
                        <select id="form-ipqc-status" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-bold">
                            <option value="Open" ${pData && pData.status === 'Open' ? 'selected' : ''}>Open</option>
                            <option value="Close" ${pData && pData.status === 'Close' ? 'selected' : ''}>Close</option>
                        </select>
                    </div>
                    </div><!-- END SECTION 1: DATA PART -->

                    <!-- SECTION 2: PEMERIKSAAN IRD (PASTI ADA) -->
                    <div id="ipqc-section-ird" class="hidden space-y-3">
                        <div class="border border-blue-200 rounded-xl p-4 bg-white shadow-xs space-y-3" id="ipqc-ird-panel">
                            <div class="flex items-center justify-between border-b pb-2">
                                <div>
                                    <span class="text-xs font-extrabold uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                                        <i class="fa-solid fa-file-invoice text-blue-600"></i> Standar Poin Pemeriksaan IRD (Form-QC-02)
                                    </span>
                                    <p class="text-[11px] text-slate-500">Pengecekan A. Dimensi & B. Visual per periode sesuai standar drawing part.</p>
                                </div>
                                <button type="button" onclick="Views.IPQCProses.previewIrdSheet()" class="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all">
                                    <i class="fa-solid fa-file-lines text-blue-600"></i> Lembar IRD
                                </button>
                            </div>

                            <input type="hidden" id="form-ipqc-ird-id" value="${pData?.ird_id || ''}">
                            <div id="ipqc-ird-table-container">
                                <div class="p-3 text-center text-slate-400 text-xs">Pilih Kode Part untuk memuat poin standar pemeriksaan IRD...</div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 3: VALIDASI PROSES (MUNCUL SAAT DICENTANG) -->
                    <div id="ipqc-section-val" class="hidden space-y-3">
                        <div class="border rounded-xl p-4 bg-white shadow-xs space-y-3" id="ipqc-validation-details">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <label class="text-xs font-bold text-slate-600 uppercase">Waktu Validasi (Otomatis)</label>
                                    <input id="val-waktu" type="text" value="${val.waktu_validasi || new Date().toLocaleTimeString('id-ID')}" readonly tabindex="-1" class="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs mt-1 bg-slate-100 text-slate-600 cursor-not-allowed pointer-events-none select-none font-mono">
                                </div>
                                <div>
                                    <label class="text-xs font-bold text-slate-600 uppercase">Nomor Validasi (Otomatis)</label>
                                    <input id="val-nomor" type="text" value="${val.no_validasi || nextValNo}" readonly tabindex="-1" class="w-full px-3 py-2 border border-blue-200 rounded-lg text-xs mt-1 font-mono font-bold text-blue-700 bg-blue-50/70 cursor-not-allowed pointer-events-none select-none">
                                </div>
                                <div>
                                    <label class="text-xs font-bold text-slate-600 uppercase">Nama Setter</label>
                                    <input id="val-setter" type="text" value="${val.setter_name || ''}" placeholder="Nama setter mesin" class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                                </div>
                            </div>

                            <div class="bg-slate-50 p-3 rounded-lg border">
                                <span class="text-xs font-bold text-slate-700 block mb-1.5 uppercase">Kondisi Start Mesin:</span>
                                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" id="val-chk-setup" ${val.chk_setup ? 'checked' : ''} class="rounded text-blue-600">
                                        <span>After Set up</span>
                                    </label>
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" id="val-chk-break" ${val.chk_break ? 'checked' : ''} class="rounded text-blue-600">
                                        <span>After Break &ge; 1 jam</span>
                                    </label>
                                    <label class="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" id="val-chk-stop" ${val.chk_stop ? 'checked' : ''} class="rounded text-blue-600">
                                        <span>Stop Proses problem</span>
                                    </label>
                                </div>
                            </div>

                            <div class="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 space-y-2">
                                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <span class="font-bold uppercase text-[11px]">Check Visual Produk dengan Standard / Spesifikasi:</span>
                                    <button type="button" onclick="Views.IPQCProses.resetVisualChecklistAllTidak()"
                                            class="px-2 py-0.5 bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 rounded text-[10px] font-bold self-start sm:self-auto">
                                        Reset Semua: Tidak
                                    </button>
                                </div>
                                <div id="val-visual-checklist-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    ${Views.IPQCProses.VISUAL_DEFECT_ITEMS.map((item, vIdx) => {
                                        const curAns = (val.visual_checklist && val.visual_checklist[item]) ? val.visual_checklist[item] : 'Tidak';
                                        const isYa = curAns === 'Ya';
                                        return `
                                            <div class="vis-chk-row flex items-center justify-between gap-2 bg-white/90 border border-amber-200/80 rounded-lg px-2.5 py-1.5" data-defect="${esc(item)}">
                                                <span class="text-[11px] font-semibold text-slate-800">${vIdx + 1}. ${esc(item)}</span>
                                                <div class="flex items-center gap-2.5 shrink-0 text-[11px]">
                                                    <label class="inline-flex items-center gap-1 cursor-pointer font-semibold ${isYa ? 'text-red-600' : 'text-slate-600'}">
                                                        <input type="radio" name="val-vis-chk-${vIdx}" value="Ya" ${isYa ? 'checked' : ''}
                                                               onchange="Views.IPQCProses.updateVisualDecisionFromChecklist()"
                                                               class="vis-chk-radio text-red-600 focus:ring-red-500">
                                                        <span>Ya</span>
                                                    </label>
                                                    <label class="inline-flex items-center gap-1 cursor-pointer font-semibold ${!isYa ? 'text-emerald-700' : 'text-slate-600'}">
                                                        <input type="radio" name="val-vis-chk-${vIdx}" value="Tidak" ${!isYa ? 'checked' : ''}
                                                               onchange="Views.IPQCProses.updateVisualDecisionFromChecklist()"
                                                               class="vis-chk-radio text-emerald-600 focus:ring-emerald-500">
                                                        <span>Tidak</span>
                                                    </label>
                                                </div>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                                <div class="pt-1 flex items-center gap-3">
                                    <label class="font-bold">Keputusan Visual (Otomatis):</label>
                                    <select id="val-visual-decision" class="px-2.5 py-1 border rounded text-xs font-bold ${val.visual_decision === 'NG' ? 'bg-red-50 text-red-700 border-red-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'}">
                                        <option value="OK" ${val.visual_decision !== 'NG' ? 'selected' : ''}>OK (Semua Tidak)</option>
                                        <option value="NG" ${val.visual_decision === 'NG' ? 'selected' : ''}>NG (Ada Defect)</option>
                                    </select>
                                </div>
                            </div>

                            <div class="bg-slate-50 border rounded-lg p-3 text-xs space-y-2">
                                <span class="font-bold block uppercase text-[11px] text-slate-700">Check Part Weight:</span>
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label class="text-[10px] text-slate-500 block uppercase">Berat Standar (gr)</label>
                                        <input id="val-wt-std" type="text" value="${val.wt_std || ''}" oninput="Views.IPQCProses.calcPartWeight()" placeholder="Contoh: 110 ± 2" class="w-full px-2 py-1.5 border rounded text-xs">
                                    </div>
                                    <div>
                                        <label class="text-[10px] text-slate-500 block uppercase">Berat Aktual (gr)</label>
                                        <input id="val-wt-act" type="number" step="any" value="${val.wt_act || ''}" oninput="Views.IPQCProses.calcPartWeight()" placeholder="Contoh: 108" class="w-full px-2 py-1.5 border rounded text-xs">
                                    </div>
                                </div>
                                <div id="val-wt-result" class="text-xs font-bold text-slate-500">
                                    ${val.weight_decision || 'Belum ada hasil pemeriksaan'}
                                </div>
                            </div>

                            <!-- Upload Foto Validasi (Kamera atau Galeri) -->
                            <div class="bg-slate-50 border rounded-lg p-3 text-xs space-y-2">
                                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <span class="font-bold block uppercase text-[11px] text-slate-700">Foto Validasi Proses (Kamera / Galeri)</span>
                                        <span class="text-[10px] text-slate-500">Ambil foto langsung dari kamera atau pilih dari galeri.</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <label class="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                                            <i class="fa-solid fa-camera"></i> Kamera
                                            <input type="file" accept="image/*" capture="environment" class="hidden" onchange="Views.IPQCProses.handleUploadValPhotos(event)">
                                        </label>
                                        <label class="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-xs">
                                            <i class="fa-solid fa-images"></i> Galeri
                                            <input type="file" accept="image/*" multiple class="hidden" onchange="Views.IPQCProses.handleUploadValPhotos(event)">
                                        </label>
                                    </div>
                                </div>
                                <div id="val-photos-preview" class="flex flex-wrap gap-2 pt-1"></div>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                <div>
                                    <div class="flex items-center justify-between mb-1">
                                        <label class="text-xs font-bold text-slate-700 uppercase">Tanda Tangan QC</label>
                                        <button type="button" onclick="Views.IPQCProses.clearSig('qc')" class="text-[11px] text-red-500 hover:underline">Hapus / Reset</button>
                                    </div>
                                    <canvas id="canvas-sig-qc" width="360" height="110" class="signature-canvas w-full"></canvas>
                                </div>
                                <div>
                                    <div class="flex items-center justify-between mb-1">
                                        <label class="text-xs font-bold text-slate-700 uppercase">Tanda Tangan Leader Produksi</label>
                                        <button type="button" onclick="Views.IPQCProses.clearSig('lead')" class="text-[11px] text-red-500 hover:underline">Hapus / Reset</button>
                                    </div>
                                    <canvas id="canvas-sig-lead" width="360" height="110" class="signature-canvas w-full"></canvas>
                                    <div class="mt-2">
                                        <label class="text-[10px] text-slate-500 block uppercase font-semibold">Nama Leader Produksi</label>
                                        <input id="val-lead-name" type="text" value="${val.lead_name || ''}" placeholder="Ketik nama Leader Produksi" class="w-full px-2 py-1.5 border rounded text-xs">
                                    </div>
                                </div>
                            </div>

                            <div class="flex items-center justify-between pt-2 border-t">
                                <div class="flex items-center gap-2">
                                    <label class="text-xs font-bold text-slate-700 uppercase">Keputusan Akhir Validasi:</label>
                                    <select id="val-final-decision" onchange="this.classList.toggle('text-red-600', this.value === 'NG'); this.classList.toggle('text-emerald-700', this.value === 'OK');"
                                            class="px-3 py-1.5 border rounded-lg text-xs font-bold ${val.keputusan_akhir === 'NG' ? 'text-red-600' : 'text-emerald-700'}">
                                        <option value="OK" ${val.keputusan_akhir !== 'NG' ? 'selected' : ''}>OK - Proses Stabil</option>
                                        <option value="NG" ${val.keputusan_akhir === 'NG' ? 'selected' : ''}>NG - Stop Proses</option>
                                    </select>
                                </div>
                                <button type="button" onclick="Views.IPQCProses.switchSection('stab')" class="px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold hover:bg-indigo-100">
                                    Lanjut ke Kestabilan &rarr;
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 4: KESTABILAN (MENGIKUTI VALIDASI - DATA KESTABILAN PROSES 1-30) -->
                    <div id="ipqc-section-stab" class="hidden space-y-3">
                        <div class="border border-indigo-200 rounded-xl p-4 bg-white shadow-xs space-y-3">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
                                <div>
                                    <span class="text-xs font-extrabold uppercase text-indigo-900 tracking-wider flex items-center gap-1.5">
                                        <i class="fa-solid fa-chart-line text-indigo-600"></i> Data Kestabilan Proses (Shot 1 - 30)
                                    </span>
                                    <p class="text-[11px] text-slate-500">Catat berat part per cavity &amp; tentukan Judge QC (OK/NG) secara manual. Persentase otomatis terakumulasi.</p>
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <div class="flex items-center gap-1 text-xs">
                                        <span class="font-bold text-slate-600">Shift:</span>
                                        <select id="stab-shift" class="px-2 py-1 border rounded-lg text-xs font-bold bg-white">
                                            <option value="1" ${(val.kestabilan_data?.shift || '1') === '1' ? 'selected' : ''}>1</option>
                                            <option value="2" ${val.kestabilan_data?.shift === '2' ? 'selected' : ''}>2</option>
                                            <option value="3" ${val.kestabilan_data?.shift === '3' ? 'selected' : ''}>3</option>
                                        </select>
                                    </div>
                                    <button type="button" onclick="Views.IPQCProses.addStabilityCavity()"
                                            class="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                                        <i class="fa-solid fa-plus"></i> Tambah Cavity
                                    </button>
                                    <button type="button" onclick="Views.IPQCProses.previewCurrentStabilitySheet()"
                                            class="px-2.5 py-1 bg-white hover:bg-slate-100 text-indigo-700 border border-indigo-300 rounded-lg text-xs font-bold flex items-center gap-1">
                                        <i class="fa-solid fa-file-lines"></i> Lembar Kestabilan
                                    </button>
                                </div>
                            </div>

                            <!-- Bar Stamp Waktu Mulai & Selesai Kestabilan + Status Approval Leader -->
                            <div class="bg-indigo-50/60 border border-indigo-200 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                                <div class="flex flex-wrap items-center gap-3">
                                    <div class="flex items-center gap-1.5">
                                        <button type="button" id="btn-stab-mulai" onclick="Views.IPQCProses.startStabilityTimer()"
                                                ${val.kestabilan_data?.waktu_mulai ? 'disabled' : ''}
                                                class="px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${val.kestabilan_data?.waktu_mulai ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'}">
                                            <i class="fa-solid fa-play"></i> Mulai Kestabilan
                                        </button>
                                        <input id="stab-waktu-mulai" type="text" readonly tabindex="-1"
                                               value="${esc(val.kestabilan_data?.waktu_mulai || '-')}"
                                               class="w-20 px-2 py-1 border border-slate-200 rounded-lg text-xs font-mono font-bold text-center bg-white text-slate-700 pointer-events-none select-none">
                                    </div>
                                    <div class="flex items-center gap-1.5">
                                        <button type="button" id="btn-stab-selesai" onclick="Views.IPQCProses.finishStabilityAndRequestApproval()"
                                                ${!val.kestabilan_data?.waktu_mulai || val.kestabilan_data?.waktu_selesai ? 'disabled' : ''}
                                                class="px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${!val.kestabilan_data?.waktu_mulai || val.kestabilan_data?.waktu_selesai ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'}">
                                            <i class="fa-solid fa-flag-checkered"></i> Selesai Kestabilan
                                        </button>
                                        <input id="stab-waktu-selesai" type="text" readonly tabindex="-1"
                                               value="${esc(val.kestabilan_data?.waktu_selesai || '-')}"
                                               class="w-20 px-2 py-1 border border-slate-200 rounded-lg text-xs font-mono font-bold text-center bg-white text-slate-700 pointer-events-none select-none">
                                    </div>
                                </div>
                                <div class="flex items-center gap-1.5">
                                    <span id="stab-approval-badge" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${val.diketahui_status === 'approved' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : (val.kestabilan_data?.waktu_selesai || val.diketahui_status === 'pending_leader' ? 'bg-amber-100 text-amber-800 border border-amber-200' : (val.kestabilan_data?.waktu_mulai ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-slate-100 text-slate-600 border border-slate-200'))}">
                                        ${val.diketahui_status === 'approved' ? '<i class="fa-solid fa-check-circle"></i> Approved Leader' : (val.kestabilan_data?.waktu_selesai || val.diketahui_status === 'pending_leader' ? '<i class="fa-solid fa-clock"></i> Menunggu Approve Leader' : (val.kestabilan_data?.waktu_mulai ? '<i class="fa-solid fa-spinner"></i> Sedang Berjalan' : '<i class="fa-regular fa-clock"></i> Belum Dimulai'))}
                                    </span>
                                </div>
                            </div>

                            <!-- Tabel 30 Shot -->
                            <div class="overflow-x-auto max-h-96 border border-slate-200 rounded-xl">
                                <table class="w-full text-xs border-collapse" id="stab-table">
                                    <thead id="stab-thead" class="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 border-b border-slate-300"></thead>
                                    <tbody id="stab-tbody" class="divide-y divide-slate-100"></tbody>
                                </table>
                            </div>

                            <!-- Akumulasi Persentase & TTD -->
                            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t items-center">
                                <div class="md:col-span-5 flex items-center gap-3 bg-indigo-50/70 border border-indigo-200 rounded-xl p-2.5">
                                    <div class="flex-1 text-center border-r border-indigo-200 pr-2">
                                        <span class="block text-[10px] font-bold text-slate-500 uppercase">Persentase OK</span>
                                        <span id="stab-persen-ok" class="text-lg font-black text-emerald-700">0%</span>
                                    </div>
                                    <div class="flex-1 text-center">
                                        <span class="block text-[10px] font-bold text-slate-500 uppercase">Persentase NG</span>
                                        <span id="stab-persen-ng" class="text-lg font-black text-red-600">0%</span>
                                    </div>
                                    <input type="hidden" id="stab-persen" value="${esc(val.kestabilan_persen || '0')}">
                                </div>
                                <div class="md:col-span-4">
                                    <label class="text-[10px] font-bold text-slate-600 uppercase block mb-0.5">Keterangan (KET)</label>
                                    <input id="stab-note" type="text" value="${esc(val.kestabilan_note || '')}" placeholder="Catatan tambahan..." class="w-full px-2.5 py-1.5 border rounded-lg text-xs">
                                </div>
                                <div class="md:col-span-3 text-[11px] bg-slate-50 border rounded-xl p-2 space-y-0.5">
                                    <div>Dibuat (QC): <b class="text-slate-800">${esc(App.user?.nama_mp || '-')}</b></div>
                                    <div>Diketahui (Leader): <b class="text-indigo-700">${esc(val.diketahui_by || 'Menunggu Leader')}</b></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Pengecekan',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                let isSavedOrReset = false;
                Views.IPQCProses._currentDraftKey = draftKey;
                Views.IPQCProses._markDraftReset = () => {
                    isSavedOrReset = true;
                    try { localStorage.removeItem(draftKey); } catch (e) { }
                };
                Views.IPQCProses._saveDraft = () => {
                    if (isSavedOrReset) return;
                    try {
                        const hasVal = document.getElementById('form-ipqc-has-val')?.checked ? 1 : 0;
                        const stab = Views.IPQCProses.collectStabilityData();
                        const draftPayload = {
                            has_validation: hasVal,
                            part_id: document.getElementById('form-ipqc-part-id')?.value || '',
                            part_search: document.getElementById('form-ipqc-part-search')?.value || '',
                            no_lot: document.getElementById('form-ipqc-lot')?.value || '',
                            mp_prod_id: document.getElementById('form-ipqc-prod-id')?.value || '',
                            mp_prod_search: document.getElementById('form-ipqc-prod-search')?.value || '',
                            validation_data: {
                                waktu_validasi: document.getElementById('val-waktu')?.value || '',
                                no_validasi: document.getElementById('val-nomor')?.value || '',
                                setter_name: document.getElementById('val-setter')?.value || '',
                                chk_setup: !!document.getElementById('val-chk-setup')?.checked,
                                chk_break: !!document.getElementById('val-chk-break')?.checked,
                                chk_stop: !!document.getElementById('val-chk-stop')?.checked,
                                visual_decision: document.getElementById('val-visual-decision')?.value || 'OK',
                                visual_checklist: Views.IPQCProses.collectVisualChecklist(),
                                wt_std: document.getElementById('val-wt-std')?.value || '',
                                wt_act: document.getElementById('val-wt-act')?.value || '',
                                keputusan_akhir: document.getElementById('val-final-decision')?.value || 'OK',
                                sig_qc: Views.IPQCProses.getSigData('qc'),
                                sig_lead: Views.IPQCProses.getSigData('lead'),
                                lead_name: document.getElementById('val-lead-name')?.value || '',
                                kestabilan_data: stab,
                                kestabilan_persen: document.getElementById('stab-persen')?.value || '0',
                                kestabilan_note: document.getElementById('stab-note')?.value || '',
                                photos: [...(Views.IPQCProses._valPhotos || [])],
                                diketahui_status: stab.diketahui_status || val.diketahui_status || ''
                            }
                        };
                        localStorage.setItem(draftKey, JSON.stringify(draftPayload));
                    } catch (e) { }
                };

                if (savedDraft && !pData?.id) {
                    if (savedDraft.part_id && document.getElementById('form-ipqc-part-id')) {
                        document.getElementById('form-ipqc-part-id').value = savedDraft.part_id;
                    }
                    if (savedDraft.part_search && document.getElementById('form-ipqc-part-search')) {
                        document.getElementById('form-ipqc-part-search').value = savedDraft.part_search;
                    }
                    if (savedDraft.no_lot && document.getElementById('form-ipqc-lot')) {
                        document.getElementById('form-ipqc-lot').value = savedDraft.no_lot;
                    }
                    if (savedDraft.mp_prod_id && document.getElementById('form-ipqc-prod-id')) {
                        document.getElementById('form-ipqc-prod-id').value = savedDraft.mp_prod_id;
                    }
                    if (savedDraft.mp_prod_search && document.getElementById('form-ipqc-prod-search')) {
                        document.getElementById('form-ipqc-prod-search').value = savedDraft.mp_prod_search;
                    }
                }

                // Inisialisasi tanda tangan, Kestabilan (1-30), Foto Validasi, dan NG untuk Part pertama
                this.initSignatures(val.sig_qc, val.sig_lead);
                this.initStabilityTable(val.kestabilan_data || {});
                this._valPhotos = Array.isArray(val.photos) ? [...val.photos] : [];
                this.renderValidationPhotos();

                ['ipqc-section-val', 'ipqc-section-stab'].forEach(secId => {
                    const el = document.getElementById(secId);
                    if (el) {
                        el.addEventListener('input', () => Views.IPQCProses._saveDraft?.());
                        el.addEventListener('change', () => Views.IPQCProses._saveDraft?.());
                        el.addEventListener('mouseup', () => setTimeout(() => Views.IPQCProses._saveDraft?.(), 50));
                        el.addEventListener('touchend', () => setTimeout(() => Views.IPQCProses._saveDraft?.(), 50));
                    }
                });
                document.getElementById('form-ipqc-has-val')?.addEventListener('change', () => Views.IPQCProses._saveDraft?.());

                if (ngItems.length > 0) {
                    ngItems.forEach(it => this.addNgRow(it.jenis_ng, it.qty));
                }

                // Inisialisasi Poin Standar IRD
                this.loadIrdPoints(pData ? pData.kode_part_id : null, pData ? pData.ird_results : null);

                const tabsEl = document.getElementById('ipqc-part-tabs');

                if (!tabsEl) {
                    console.error('IPQC: Elemen ipqc-part-tabs tidak ditemukan.');
                    return;
                }

                // Simpan kondisi Part aktif
                ipqcTabs[0].state = captureIpqcTab();

                // Render tombol tab
                const renderTabs = () => {
                    tabsEl.innerHTML = '';

                    ipqcTabs.forEach((tab, index) => {
                        const btn = document.createElement('button');

                        btn.type = 'button';
                        btn.className = [
                            'ipqc-tab-btn px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap',
                            index === activeIpqcTab
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                        ].join(' ');

                        btn.textContent = tab.label || `Part ${index + 1}`;
                        btn.dataset.tabIndex = index;

                        tabsEl.appendChild(btn);
                    });

                    // Tombol tambah selalu dibuat ulang setelah tab
                    const addBtn = document.createElement('button');

                    addBtn.type = 'button';
                    addBtn.id = 'ipqc-add-part-tab';
                    addBtn.className =
                        'px-3 py-2 rounded-lg border border-dashed border-blue-500 text-blue-600 text-xs font-bold whitespace-nowrap';

                    addBtn.textContent = '+ Tambah Part';

                    tabsEl.appendChild(addBtn);
                };

                // Event klik menggunakan delegation
                // Sehingga tetap aktif walaupun tombol dibuat ulang
                tabsEl.addEventListener('click', (event) => {

                    const addButton = event.target.closest('#ipqc-add-part-tab');

                    // KLIK TAMBAH PART
                    if (addButton) {
                        event.preventDefault();
                        event.stopPropagation();

                        // Simpan data tab sebelumnya
                        ipqcTabs[activeIpqcTab].state = captureIpqcTab();

                        // Buat kondisi form kosong berdasarkan struktur tab aktif
                        const blankState = captureIpqcTab();

                        ipqcTabControlIds.forEach(id => {
                            const element = document.getElementById(id);

                            if (!element) return;

                            if (id === 'form-ipqc-mc') {
                                blankState[id] = mcNumber;
                            } else if (id === 'form-ipqc-tgl') {
                                blankState[id] = this.selectedDate;
                            } else if (id === 'form-ipqc-status') {
                                blankState[id] = 'Open';
                            } else if (id === 'val-final-decision') {
                                blankState[id] = 'OK';
                            } else if (
                                element.type === 'checkbox'
                            ) {
                                blankState[id] = false;
                            } else {
                                blankState[id] = '';
                            }
                        });

                        ['awal', 'tengah', 'akhir'].forEach(period => {
                            blankState[`stamp-${period}`] = '-';
                        });

                        blankState.ng = [];
                        blankState.sig_qc = '';
                        blankState.sig_lead = '';
                        blankState.auto = ['-', '-', '-'];

                        // Tambahkan tab baru
                        const newIndex = ipqcTabs.length;

                        ipqcTabs.push({
                            label: `Part ${newIndex + 1}`,
                            state: blankState,
                            recordId: ''
                        });

                        activeIpqcTab = newIndex;

                        // Tampilkan form kosong
                        restoreIpqcTab(blankState);

                        // Perbarui tampilan tab
                        renderTabs();

                        console.log('IPQC: Tab baru berhasil dibuat:', newIndex + 1);

                        return;
                    }

                    // KLIK TAB YANG SUDAH ADA
                    const tabButton = event.target.closest('.ipqc-tab-btn');

                    if (tabButton) {
                        event.preventDefault();

                        const nextIndex = Number(tabButton.dataset.tabIndex);

                        if (
                            Number.isNaN(nextIndex) ||
                            nextIndex === activeIpqcTab ||
                            !ipqcTabs[nextIndex]
                        ) {
                            return;
                        }

                        // Simpan tab saat ini
                        ipqcTabs[activeIpqcTab].state = captureIpqcTab();

                        // Pindah tab
                        activeIpqcTab = nextIndex;

                        // Pulihkan isi tab tujuan
                        restoreIpqcTab(ipqcTabs[nextIndex].state);

                        renderTabs();
                    }
                });

                // Perbarui nama tab ketika Part dipilih
                const partSelect = document.getElementById('form-ipqc-part-id');

                if (partSelect) {
                    partSelect.addEventListener('change', () => {
                        const selected = partSelect.selectedOptions[0];

                        ipqcTabs[activeIpqcTab].label =
                            selected && selected.value
                                ? selected.textContent.trim()
                                : `Part ${activeIpqcTab + 1}`;

                        ipqcTabs[activeIpqcTab].state = captureIpqcTab();

                        renderTabs();
                    });
                }

                // Tampilkan tab pertama
                renderTabs();
            },
            willClose: () => {
                if (typeof Views.IPQCProses._saveDraft === 'function') {
                    Views.IPQCProses._saveDraft();
                }
            },
            preConfirm: () => {
                const id = document.getElementById('form-ipqc-id').value;
                const mc_number = document.getElementById('form-ipqc-mc').value;
                const tanggal = document.getElementById('form-ipqc-tgl').value;
                const kode_part_id = document.getElementById('form-ipqc-part-id').value;
                const no_lot = document.getElementById('form-ipqc-lot').value.trim();
                const mp_prod_id = document.getElementById('form-ipqc-prod-id').value;
                const status = document.getElementById('form-ipqc-status').value;
                const informasi_problem = document.getElementById('form-ipqc-problem').value.trim();
                const tindakan = document.getElementById('form-ipqc-tindakan').value.trim();

                if (!kode_part_id) {
                    Swal.showValidationMessage('Kode Part wajib dipilih!');
                    return false;
                }

                const periode_awal = {
                    no_box: document.getElementById('per-awal-box').value.trim(),
                    qty: document.getElementById('per-awal-qty').value.trim(),
                    timestamp: document.getElementById('stamp-awal').innerText !== '-' ? document.getElementById('stamp-awal').innerText : ''
                };
                const periode_tengah = {
                    no_box: document.getElementById('per-tengah-box').value.trim(),
                    qty: document.getElementById('per-tengah-qty').value.trim(),
                    timestamp: document.getElementById('stamp-tengah').innerText !== '-' ? document.getElementById('stamp-tengah').innerText : ''
                };
                const periode_akhir = {
                    no_box: document.getElementById('per-akhir-box').value.trim(),
                    qty: document.getElementById('per-akhir-qty').value.trim(),
                    timestamp: document.getElementById('stamp-akhir').innerText !== '-' ? document.getElementById('stamp-akhir').innerText : ''
                };

                const has_validation = document.getElementById('form-ipqc-has-val').checked ? 1 : 0;
                let validation_data = {};

                if (has_validation) {
                    validation_data = {
                        waktu_validasi: document.getElementById('val-waktu').value.trim(),
                        no_validasi: document.getElementById('val-nomor').value.trim(),
                        setter_name: document.getElementById('val-setter').value.trim(),
                        chk_setup: document.getElementById('val-chk-setup').checked,
                        chk_break: document.getElementById('val-chk-break').checked,
                        chk_stop: document.getElementById('val-chk-stop').checked,
                        visual_decision: document.getElementById('val-visual-decision').value,
                        visual_checklist: this.collectVisualChecklist(),
                        visual_ket: document.getElementById('val-visual-ket')?.value.trim() || '',
                        wt_std: document.getElementById('val-wt-std').value.trim(),
                        wt_act: document.getElementById('val-wt-act').value.trim(),
                        weight_decision: this.calcPartWeight() || '',
                        keputusan_akhir: document.getElementById('val-final-decision').value,
                        sig_qc: this.getSigData('qc'),
                        sig_lead: this.getSigData('lead'),
                        lead_name: document.getElementById('val-lead-name').value.trim(),
                        kestabilan_data: this.collectStabilityData(),
                        kestabilan_persen: document.getElementById('stab-persen')?.value.trim() || '0',
                        kestabilan_note: document.getElementById('stab-note')?.value.trim() || '',
                        photos: [...(this._valPhotos || [])]
                    };
                }

                const temuan_ng = [];
                document.querySelectorAll('.ipqc-ng-row').forEach(row => {
                    const ng = row.querySelector('.ipqc-ng-sel').value;
                    const q = parseFloat(row.querySelector('.ipqc-ng-qty').value) || 0;
                    if (ng && q > 0) temuan_ng.push({ jenis_ng: ng, qty: q });
                });

                const ird_id = document.getElementById('form-ipqc-ird-id')?.value ? parseInt(document.getElementById('form-ipqc-ird-id').value) : null;
                const ird_results = [];
                let irdNg = false;
                document.querySelectorAll('.ipqc-ird-row').forEach(row => {
                    const no = parseInt(row.dataset.no) || 1;
                    const category = row.dataset.category || 'Dimensi';
                    const item_checked = row.dataset.item || '';
                    const methode = row.dataset.methode || '';
                    const standard = row.dataset.standard || '';
                    const awal = row.querySelector('.ird-inp-awal')?.value || '';
                    const tengah = row.querySelector('.ird-inp-tengah')?.value || '';
                    const akhir = row.querySelector('.ird-inp-akhir')?.value || '';
                    const ket = row.querySelector('.ird-inp-ket')?.value || 'OK';
                    if (ket === 'NG') irdNg = true;
                    ird_results.push({
                        no, category, item_checked, methode, standard,
                        pengukuran: { awal, tengah, akhir },
                        keterangan: ket
                    });
                });
                const ird_overall_judgment = irdNg ? 'NG' : 'OK';

                const activePartPayload = {
                    id, mc_number, tanggal, kode_part_id, no_lot, mp_prod_id,
                    has_validation, validation_data,
                    periode_awal, periode_tengah, periode_akhir,
                    temuan_ng, informasi_problem, tindakan, status,
                    ird_id, ird_results, ird_overall_judgment
                };

                // Build payloads for all tabs (Part 1, Part 2, ...)
                const partsPayload = ipqcTabs.map((tab, tIdx) => {
                    if (tIdx === activeIpqcTab) return activePartPayload;
                    const st = tab.state || {};
                    const getVal = (k) => st[k]?.value ?? '';
                    const getChk = (k) => !!st[k]?.checked;
                    const tHasVal = getChk('form-ipqc-has-val') ? 1 : 0;
                    const tIrdRows = Array.isArray(st.irdRows) ? st.irdRows : [];
                    let tIrdNg = false;
                    const tIrdRes = tIrdRows.map(sr => {
                        if (sr.ket === 'NG') tIrdNg = true;
                        return {
                            no: parseInt(sr.no) || 1,
                            category: sr.category || 'Dimensi',
                            item_checked: sr.item || '',
                            methode: sr.methode || '',
                            standard: sr.standard || '',
                            pengukuran: { awal: sr.awal || '', tengah: sr.tengah || '', akhir: sr.akhir || '' },
                            keterangan: sr.ket || 'OK'
                        };
                    });
                    return {
                        id: getVal('form-ipqc-id'),
                        mc_number: getVal('form-ipqc-mc') || mc_number,
                        tanggal: getVal('form-ipqc-tgl') || tanggal,
                        kode_part_id: getVal('form-ipqc-part-id'),
                        no_lot: (getVal('form-ipqc-lot') || '').trim(),
                        mp_prod_id: getVal('form-ipqc-prod-id'),
                        has_validation: tHasVal,
                        validation_data: tHasVal ? {
                            waktu_validasi: getVal('val-waktu'),
                            no_validasi: getVal('val-nomor'),
                            setter_name: getVal('val-setter'),
                            chk_setup: getChk('val-chk-setup'),
                            chk_break: getChk('val-chk-break'),
                            chk_stop: getChk('val-chk-stop'),
                            visual_decision: getVal('val-visual-decision') || 'OK',
                            visual_checklist: st.visualChecklist || {},
                            visual_ket: getVal('val-visual-ket') || '',
                            wt_std: getVal('val-wt-std'),
                            wt_act: getVal('val-wt-act'),
                            weight_decision: '',
                            keputusan_akhir: getVal('val-final-decision') || 'OK',
                            sig_qc: st.sigQC || '',
                            sig_lead: st.sigLead || '',
                            lead_name: getVal('val-lead-name'),
                            kestabilan_data: st.kestabilan || {},
                            kestabilan_persen: st.kestabilan?.persen_ok ?? getVal('stab-persen') ?? '0',
                            kestabilan_note: getVal('stab-note'),
                            photos: Array.isArray(st.valPhotos) ? st.valPhotos : []
                        } : {},
                        periode_awal: {
                            no_box: getVal('per-awal-box'),
                            qty: getVal('per-awal-qty'),
                            timestamp: st['stamp-awal'] && st['stamp-awal'] !== '-' ? st['stamp-awal'] : ''
                        },
                        periode_tengah: {
                            no_box: getVal('per-tengah-box'),
                            qty: getVal('per-tengah-qty'),
                            timestamp: st['stamp-tengah'] && st['stamp-tengah'] !== '-' ? st['stamp-tengah'] : ''
                        },
                        periode_akhir: {
                            no_box: getVal('per-akhir-box'),
                            qty: getVal('per-akhir-qty'),
                            timestamp: st['stamp-akhir'] && st['stamp-akhir'] !== '-' ? st['stamp-akhir'] : ''
                        },
                        temuan_ng: (st.ng || []).filter(n => n.jenis_ng && parseFloat(n.qty) > 0),
                        informasi_problem: getVal('form-ipqc-problem'),
                        tindakan: getVal('form-ipqc-tindakan'),
                        status: getVal('form-ipqc-status') || 'Open',
                        ird_id: getVal('form-ipqc-ird-id') ? parseInt(getVal('form-ipqc-ird-id')) : null,
                        ird_results: tIrdRes,
                        ird_overall_judgment: tIrdNg ? 'NG' : 'OK'
                    };
                });

                return { parts: partsPayload };
            }
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const idempotencyToken = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
                const res = await fetch('api/ipqc_proses.php?action=save_parts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        idempotency_token: idempotencyToken,
                        parts: result.value?.parts || []
                    })
                });
                const data = await res.json();
                if (data.success) {
                    if (typeof Views.IPQCProses._markDraftReset === 'function') {
                        Views.IPQCProses._markDraftReset();
                    }
                    Swal.fire('Tersimpan', data.message, 'success');
                    await Views.IPQCProses.loadGrid();
                } else {
                    Swal.fire('Gagal', data.message || 'Gagal menyimpan pengecekan.', 'error');
                }
            } catch (err) {
                console.error('IPQC Save Error:', err);
                Swal.fire('Error', err.message || 'Terjadi kesalahan saat menyimpan.', 'error');
            }
        });
    },

    showPartSuggestions(keyword = '') {
        const dropdown = document.getElementById('ipqc-part-suggestions');
        if (!dropdown) return;

        const search = String(keyword || '').trim().toLowerCase();
        const parts = App.cache.partsReguler || [];

        const filtered = parts.filter(pr => {
            const searchable = [
                pr.kode_part,
                pr.nama_part,
                pr.nomor_part,
                pr.kode_mold,
                pr.nama_customer
            ].join(' ').toLowerCase();

            return !search || searchable.includes(search);
        });

        if (filtered.length === 0) {
            dropdown.innerHTML = `
            <div class="p-3 text-sm text-slate-500">
                Part "${esc(keyword)}" tidak ditemukan.
            </div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(pr => `
            <button type="button"
                onmousedown="event.preventDefault()"
                onclick="Views.IPQCProses.selectPart(${Number(pr.id)})"
                class="w-full text-left px-3 py-2.5 border-b hover:bg-blue-50">

                <div class="text-sm font-semibold text-slate-800">
                    ${esc(pr.nama_part || pr.kode_part)}
                </div>

                <div class="text-xs text-slate-500">
                    ${esc(pr.nomor_part || '')} | ${esc(pr.nama_customer || '')}
                </div>
            </button>
        `).join('');
        }

        dropdown.classList.remove('hidden');
    },

    onPartSearchInput(value) {
        const hiddenId = document.getElementById('form-ipqc-part-id');
        if (hiddenId) hiddenId.value = '';

        this.onPartSelected(null);
        this.showPartSuggestions(value);
    },

    selectPart(partId) {
        const pr = (App.cache.partsReguler || []).find(it => it.id == partId);
        if (!pr) return;

        document.getElementById('form-ipqc-part-search').value = pr.kode_part;
        document.getElementById('form-ipqc-part-id').value = pr.id;
        document.getElementById('ipqc-part-suggestions').classList.add('hidden');

        this.onPartSelected(pr.id);
    },

    showMpSuggestions(keyword = '') {
        const dropdown = document.getElementById('ipqc-mp-suggestions');
        if (!dropdown) return;

        const search = String(keyword || '').trim().toLowerCase();
        const manpower = App.cache.mpProd || [];

        const filtered = manpower.filter(mp => {
            const searchable = [
                mp.nama_mp,
                mp.kode_operator
            ].join(' ').toLowerCase();

            return !search || searchable.includes(search);
        });

        if (filtered.length === 0) {
            dropdown.innerHTML = `
            <div class="p-3 text-sm text-slate-500">
                Manpower tidak ditemukan.
            </div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(mp => `
            <button
                type="button"
                onmousedown="event.preventDefault()"
                onclick="Views.IPQCProses.selectMp(${Number(mp.id)})"
                class="w-full text-left px-3 py-2.5 border-b hover:bg-blue-50">

                <div class="text-sm font-semibold text-slate-800">
                    ${esc(mp.nama_mp)}
                </div>

                <div class="text-xs text-slate-500">
                    ${esc(mp.kode_operator || '')}
                </div>
            </button>
        `).join('');
        }

        dropdown.classList.remove('hidden');
    },

    onMpSearchInput(value) {
        const hiddenId = document.getElementById('form-ipqc-prod-id');

        if (hiddenId) hiddenId.value = '';

        this.showMpSuggestions(value);
    },

    selectMp(mpId) {
        const mp = (App.cache.mpProd || []).find(item => item.id == mpId);
        if (!mp) return;

        document.getElementById('form-ipqc-prod-search').value = mp.nama_mp;
        document.getElementById('form-ipqc-prod-id').value = mp.id;
        document.getElementById('ipqc-mp-suggestions').classList.add('hidden');
    },

    async onPartSelected(partId) {
        const pr = App.cache.partsReguler.find(it => it.id == partId);

        document.getElementById('ipqc-auto-nomor').innerText =
            pr ? pr.nomor_part : '-';

        document.getElementById('ipqc-auto-type').innerText =
            pr ? pr.type : '-';

        document.getElementById('ipqc-auto-cust').innerText =
            pr ? pr.nama_customer : '-';

        if (typeof ipqcTabs !== 'undefined' && !isRestoringIpqcTab) {
            const tab = ipqcTabs[activeIpqcTab];
            if (tab) {
                tab.label = pr ? pr.kode_part : `Part ${activeIpqcTab + 1}`;
                renderIpqcTabs();
            }
        }

        await this.loadIrdPoints(partId);
    },

    async loadIrdPoints(partId, existingResults = null) {
        const container = document.getElementById('ipqc-ird-table-container');
        const irdIdInput = document.getElementById('form-ipqc-ird-id');
        if (!container) return;

        if (!partId) {
            container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Pilih Kode Part untuk memuat poin standar pemeriksaan IRD...</div>';
            if (irdIdInput) irdIdInput.value = '';
            return;
        }

        container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Memuat poin standar IRD...</div>';

        try {
            const res = await fetch(`api/ird.php?action=list&tipe_ird=Process`);
            const json = await res.json();
            const items = json.data || [];
            
            const pr = (App.cache.partsReguler || []).find(it => it.id == partId);
            let matched = items.find(it => it.item_id == partId || (it.reguler_kode_part && pr && it.reguler_kode_part === pr.kode_part));
            if (!matched && items.length > 0) {
                matched = items.find(it => pr && pr.nama_part && it.product_name && it.product_name.toLowerCase().includes('fuel tank')) || items[0];
            }

            if (!matched) {
                container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Belum ada Master IRD Process yang terdaftar untuk part ini.</div>';
                if (irdIdInput) irdIdInput.value = '';
                return;
            }

            if (irdIdInput) irdIdInput.value = matched.id;
            const pts = matched.point_checks || [];
            const resultsMap = {};
            const isEditing = Array.isArray(existingResults) && existingResults.length > 0;
            if (isEditing) {
                existingResults.forEach(r => {
                    resultsMap[r.no + '_' + (r.item_checked || '')] = r;
                });
            }

            let rowsHtml = '';
            let currentCat = '';
            pts.forEach(p => {
                if (p.category !== currentCat) {
                    currentCat = p.category;
                    rowsHtml += `
                        <tr class="bg-slate-100 font-bold border-y text-slate-700">
                            <td colspan="8" class="p-1.5 pl-2 text-xs uppercase tracking-wider">${currentCat === 'Dimensi' ? '<i class="fa-solid fa-ruler-combined text-blue-600 mr-1"></i> A. DIMENSI' : '<i class="fa-solid fa-eye text-emerald-600 mr-1"></i> B. VISUAL'}</td>
                        </tr>
                    `;
                }

                let subList = [];
                if (Array.isArray(p.standards) && p.standards.length > 0) {
                    subList = p.standards.map(s => typeof s === 'string' ? { standard: s } : s);
                } else if (Array.isArray(p.sub_points) && p.sub_points.length > 0) {
                    subList = p.sub_points.map(sp => ({
                        standard: sp.label ? `${sp.label} : ${sp.standard}` : sp.standard,
                        min: sp.min,
                        max: sp.max
                    }));
                } else if (p.standard) {
                    const lines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                    subList = lines.map(l => ({ standard: l }));
                }
                if (subList.length === 0) subList = [{ standard: '-' }];

                const rowSpan = subList.length;

                subList.forEach((stdObj, sIdx) => {
                    const stdText = stdObj.standard || '';
                    const rule = (typeof parseStandardRule === 'function') ? parseStandardRule(stdText) : { min: null, max: null, type: 'visual', badge: '' };
                    const minVal = stdObj.min !== undefined && stdObj.min !== null ? stdObj.min : rule.min;
                    const maxVal = stdObj.max !== undefined && stdObj.max !== null ? stdObj.max : rule.max;
                    const stdType = stdObj.type || rule.type || 'visual';

                    const existing = (resultsMap[p.no + '_' + (p.item_checked || '') + '_' + sIdx] ||
                                      resultsMap[p.no + '_' + (p.item_checked || '')] || {});
                    const peng = existing.pengukuran || {};
                    const valAwal = isEditing ? (peng.awal ?? '') : '';
                    const valTengah = isEditing ? (peng.tengah ?? '') : '';
                    const valAkhir = isEditing ? (peng.akhir ?? '') : '';
                    const valKet = existing.keterangan || 'OK';

                    if (sIdx === 0) {
                        rowsHtml += `
                            <tr class="ipqc-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-category="${esc(p.category || 'Dimensi')}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode)}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-stdtype="${stdType}">
                                <td rowspan="${rowSpan}" class="p-2 text-center font-bold text-slate-600 w-8 align-middle bg-white border-r border-slate-100">${p.no}</td>
                                <td rowspan="${rowSpan}" class="p-2 font-semibold text-slate-800 w-36 align-middle bg-white border-r border-slate-100">${esc(p.item_checked)}</td>
                                <td rowspan="${rowSpan}" class="p-2 text-slate-600 w-28 align-middle bg-white border-r border-slate-100">${esc(p.methode || '-')}</td>
                                <td class="p-2 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-blue-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-awal w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAwal)}" placeholder="Awal" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-tengah w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valTengah)}" placeholder="Tengah" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-akhir w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAkhir)}" placeholder="Akhir" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-16">
                                    <select class="ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold ${valKet === 'NG' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}" onchange="Views.IPQCProses.updateOverallJudgment()">
                                        <option value="OK" ${valKet !== 'NG' ? 'selected' : ''}>OK</option>
                                        <option value="NG" ${valKet === 'NG' ? 'selected' : ''}>NG</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    } else {
                        rowsHtml += `
                            <tr class="ipqc-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-category="${esc(p.category || 'Dimensi')}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode)}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-stdtype="${stdType}">
                                <td class="p-2 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-blue-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-awal w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAwal)}" placeholder="Awal" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-tengah w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valTengah)}" placeholder="Tengah" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-akhir w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAkhir)}" placeholder="Akhir" oninput="Views.IPQCProses.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-16">
                                    <select class="ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold ${valKet === 'NG' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}" onchange="Views.IPQCProses.updateOverallJudgment()">
                                        <option value="OK" ${valKet !== 'NG' ? 'selected' : ''}>OK</option>
                                        <option value="NG" ${valKet === 'NG' ? 'selected' : ''}>NG</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    }
                });
            });

            container.innerHTML = `
                <div class="space-y-2">
                    <div class="flex items-center justify-between text-xs pb-1">
                        <span class="text-slate-600 font-semibold">Standard IRD: <b class="text-blue-900">${esc(matched.product_name)}</b> (${esc(matched.form_code || 'Form-QC-02')})</span>
                        <div class="flex items-center gap-2">
                            <span id="ipqc-overall-judgment-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">Hasil IRD: Siap Diisi</span>
                            <button type="button" onclick="Views.IPQCProses.setAllIrdOk()" class="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded text-xs font-bold flex items-center gap-1">
                                <i class="fa-solid fa-check-double"></i> Set Semua OK
                            </button>
                        </div>
                    </div>
                    <div class="overflow-x-auto max-h-60 border rounded-lg">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-100 text-slate-700 font-bold border-b sticky top-0 bg-white">
                                <tr>
                                    <th class="p-2 text-center w-8">No</th>
                                    <th class="p-2 w-36">Point Cek</th>
                                    <th class="p-2 w-28">Alat Ukur</th>
                                    <th class="p-2">Standard / Spesifikasi</th>
                                    <th class="p-2 text-center w-20">Awal</th>
                                    <th class="p-2 text-center w-20">Tengah</th>
                                    <th class="p-2 text-center w-20">Akhir</th>
                                    <th class="p-2 text-center w-16">Status</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100">
                                ${rowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

            // If editing, run initial validation
            if (isEditing) {
                document.querySelectorAll('.ipqc-ird-row').forEach(row => {
                    const inp = row.querySelector('.ird-inp-awal');
                    if (inp && inp.value) Views.IPQCProses.validateIrdInput(inp);
                });
            }
        } catch (e) {
            container.innerHTML = `<div class="p-3 text-center text-red-500 text-xs">Gagal memuat standar IRD: ${e.message}</div>`;
        }
    },

    validateIrdInput(input) {
        const row = input.closest('.ipqc-ird-row');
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

        // Evaluate row status
        const inps = [
            row.querySelector('.ird-inp-awal'),
            row.querySelector('.ird-inp-tengah'),
            row.querySelector('.ird-inp-akhir')
        ].filter(Boolean);

        let rowHasNg = false;
        let anyFilled = false;
        inps.forEach(inp => {
            const v = inp.value.trim();
            if (v && v !== '-') {
                anyFilled = true;
                if (typeof evaluateMeasurement === 'function' && evaluateMeasurement(v, minVal, maxVal, stdType) === 'NG') {
                    rowHasNg = true;
                }
            }
        });

        const selKet = row.querySelector('.ird-inp-ket');
        if (selKet) {
            if (rowHasNg) {
                selKet.value = 'NG';
                selKet.className = 'ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold text-red-600 bg-red-50 border-red-300';
            } else if (anyFilled) {
                selKet.value = 'OK';
                selKet.className = 'ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold text-emerald-700 bg-emerald-50 border-emerald-300';
            }
        }

        this.updateOverallJudgment();
    },

    VISUAL_DEFECT_ITEMS: [
        'Short mold', 'Sink mark', 'Silver', 'Flow mark', 'Weld line',
        'Ejector mark', 'Flashing / burry', 'Bending / deformasi', 'Crack', 'Scratch',
        'Gas mark / burn mark', 'Air trap', 'Bubble', 'Dirty', 'Over cut',
        'Black dot', 'Yellowish', 'Cloudy', 'Whiteness', 'Kontaminasi'
    ],

    collectVisualChecklist() {
        const result = {};
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row').forEach(row => {
            const defect = row.dataset.defect;
            if (!defect) return;
            const checked = row.querySelector('.vis-chk-radio:checked');
            result[defect] = checked ? checked.value : 'Tidak';
        });
        return result;
    },

    restoreVisualChecklist(savedMap = {}) {
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row').forEach(row => {
            const defect = row.dataset.defect;
            if (!defect) return;
            const targetVal = savedMap[defect] === 'Ya' ? 'Ya' : 'Tidak';
            row.querySelectorAll('.vis-chk-radio').forEach(rad => {
                rad.checked = (rad.value === targetVal);
            });
        });
        this.updateVisualDecisionFromChecklist();
    },

    resetVisualChecklistAllTidak() {
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-radio').forEach(rad => {
            rad.checked = (rad.value === 'Tidak');
        });
        this.updateVisualDecisionFromChecklist();
    },

    updateVisualDecisionFromChecklist() {
        const rows = document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row');
        if (!rows.length) return;
        let hasYa = false;
        rows.forEach(row => {
            const checked = row.querySelector('.vis-chk-radio:checked');
            if (checked && checked.value === 'Ya') hasYa = true;
        });
        const sel = document.getElementById('val-visual-decision');
        if (sel) {
            sel.value = hasYa ? 'NG' : 'OK';
            sel.className = `px-2.5 py-1 border rounded text-xs font-bold ${hasYa ? 'bg-red-50 text-red-700 border-red-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'}`;
        }
    },

    updateOverallJudgment() {
        let hasNg = false;
        document.querySelectorAll('.ipqc-ird-row .ird-inp-ket').forEach(sel => {
            if (sel.value === 'NG') hasNg = true;
        });

        const badge = document.getElementById('ipqc-overall-judgment-badge');
        if (badge) {
            if (hasNg) {
                badge.innerText = 'Hasil IRD: NG';
                badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300';
            } else {
                badge.innerText = 'Hasil IRD: OK';
                badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
            }
        }
    },
    
    setAllIrdOk() {
        document.querySelectorAll('.ipqc-ird-row').forEach(row => {
            const inpAwal = row.querySelector('.ird-inp-awal');
            const inpTengah = row.querySelector('.ird-inp-tengah');
            const inpAkhir = row.querySelector('.ird-inp-akhir');
            const selKet = row.querySelector('.ird-inp-ket');
            if (inpAwal && (!inpAwal.value || inpAwal.value === '-')) inpAwal.value = 'OK';
            if (inpTengah && (!inpTengah.value || inpTengah.value === '-')) inpTengah.value = 'OK';
            if (inpAkhir && (!inpAkhir.value || inpAkhir.value === '-')) inpAkhir.value = 'OK';
            if (selKet) selKet.value = 'OK';
        });
    },

    previewIrdSheet() {
        const irdId = document.getElementById('form-ipqc-ird-id')?.value;
        const partId = document.getElementById('form-ipqc-id')?.value;
        if (partId) {
            Views.IRD.openSheetModal(null, partId, 'ipqc_proses');
        } else if (irdId) {
            Views.IRD.openSheetModal(irdId);
        } else {
            Swal.fire('Info', 'Pilih kode part terlebih dahulu untuk melihat lembar IRD.', 'info');
        }
    },

    switchSection(sec) {
        const sections = ['part', 'ird', 'val', 'stab'];
        sections.forEach(s => {
            const box = document.getElementById(`ipqc-section-${s}`);
            const btn = document.getElementById(`ipqc-tab-sec-${s}`);
            if (box) box.classList.toggle('hidden', s !== sec);
            if (btn) {
                if (s === sec) {
                    btn.classList.add('bg-white', 'text-blue-700', 'shadow-xs');
                    btn.classList.remove('text-slate-600', 'hover:text-slate-900');
                } else {
                    btn.classList.remove('bg-white', 'text-blue-700', 'shadow-xs');
                    btn.classList.add('text-slate-600', 'hover:text-slate-900');
                }
            }
        });
    },

    toggleValidationSection(show) {
        const tabVal = document.getElementById('ipqc-tab-sec-val');
        const tabStab = document.getElementById('ipqc-tab-sec-stab');
        const btnGoto = document.getElementById('ipqc-btn-goto-val');
        if (tabVal) tabVal.classList.toggle('hidden', !show);
        if (tabStab) tabStab.classList.toggle('hidden', !show);
        if (btnGoto) btnGoto.classList.toggle('hidden', !show);

        if (!show) {
            const valBox = document.getElementById('ipqc-section-val');
            const stabBox = document.getElementById('ipqc-section-stab');
            if ((valBox && !valBox.classList.contains('hidden')) || (stabBox && !stabBox.classList.contains('hidden'))) {
                this.switchSection('part');
            }
        }
    },

    resetValidationForm() {
        const chk = document.getElementById('form-ipqc-has-val');
        if (chk) chk.checked = false;
        this.toggleValidationSection(false);
    },

    _valPhotos: [],

    renderValidationPhotos() {
        const container = document.getElementById('val-photos-preview');
        if (!container) return;
        const photos = this._valPhotos || [];
        if (photos.length === 0) {
            container.innerHTML = '<span class="text-[11px] text-slate-400 italic">Belum ada foto validasi yang diunggah.</span>';
            return;
        }
        container.innerHTML = photos.map((url, idx) => `
            <div class="relative group border border-slate-200 rounded-lg overflow-hidden bg-white shadow-xs">
                <img src="${esc(url)}" class="h-16 w-20 object-cover cursor-pointer" onclick="Views.IRD?.previewSingleImage ? Views.IRD.previewSingleImage('${esc(url)}') : window.open('${esc(url)}','_blank')" alt="Foto Validasi">
                <button type="button" onclick="Views.IPQCProses.removeValPhoto(${idx})"
                        class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center opacity-90 hover:opacity-100 shadow"
                        title="Hapus foto">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `).join('');
    },

    removeValPhoto(idx) {
        this._valPhotos.splice(idx, 1);
        this.renderValidationPhotos();
    },

    async handleUploadValPhotos(event) {
        const files = Array.from(event.target.files || []);
        if (!files.length) return;
        const container = document.getElementById('val-photos-preview');
        if (container) {
            container.insertAdjacentHTML('beforeend', '<span id="val-photo-uploading" class="text-xs text-blue-600 self-center"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Mengunggah...</span>');
        }
        for (const file of files) {
            const fd = new FormData();
            fd.append('photo', file);
            try {
                const res = await fetch('api/ipqc_proses.php?action=upload_validation_photo', { method: 'POST', body: fd });
                const json = await res.json();
                if (json.success && json.url) {
                    this._valPhotos.push(json.url);
                } else {
                    Swal.showValidationMessage(json.message || 'Gagal mengunggah foto.');
                }
            } catch (e) {
                console.error('Upload val photo error:', e);
            }
        }
        event.target.value = '';
        this.renderValidationPhotos();
    },

    _stabState: { cavities: ['Cav 1'], rows: [] },

    initStabilityTable(stabData = {}) {
        const cavs = Array.isArray(stabData.cavities) && stabData.cavities.length > 0
            ? [...stabData.cavities]
            : ['Cav 1'];
        const existingRows = Array.isArray(stabData.rows) ? stabData.rows : [];
        const rows = [];
        for (let i = 0; i < 30; i++) {
            const r = existingRows[i] || {};
            const cells = cavs.map((_, cIdx) => {
                const c = (Array.isArray(r.cells) && r.cells[cIdx]) ? r.cells[cIdx] : {};
                return { weight: c.weight ?? '', judge: c.judge ?? '-' };
            });
            rows.push({ no: i + 1, cells, problem: r.problem || '' });
        }
        this._stabState = {
            cavities: cavs,
            rows,
            waktu_mulai: stabData.waktu_mulai || '',
            waktu_selesai: stabData.waktu_selesai || '',
            diketahui_status: stabData.diketahui_status || ''
        };
        const shiftEl = document.getElementById('stab-shift');
        if (shiftEl && stabData.shift) shiftEl.value = stabData.shift;
        this.syncStabilityTimerUI();
        this.renderStabilityTable();
    },

    syncStabilityTimerUI() {
        const mulai = this._stabState?.waktu_mulai || '';
        const selesai = this._stabState?.waktu_selesai || '';
        const status = this._stabState?.diketahui_status || '';
        const mulaiEl = document.getElementById('stab-waktu-mulai');
        const selesaiEl = document.getElementById('stab-waktu-selesai');
        const btnMulai = document.getElementById('btn-stab-mulai');
        const btnSelesai = document.getElementById('btn-stab-selesai');
        const badge = document.getElementById('stab-approval-badge');

        if (mulaiEl) mulaiEl.value = mulai || '-';
        if (selesaiEl) selesaiEl.value = selesai || '-';
        if (btnMulai) {
            btnMulai.disabled = Boolean(mulai);
            btnMulai.className = `px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${mulai ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'}`;
        }
        if (btnSelesai) {
            btnSelesai.disabled = !mulai || Boolean(selesai);
            btnSelesai.className = `px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${(!mulai || selesai) ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'}`;
        }
        if (badge) {
            if (status === 'approved') {
                badge.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200';
                badge.innerHTML = '<i class="fa-solid fa-check-circle"></i> Approved Leader';
            } else if (selesai || status === 'pending_leader') {
                badge.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200';
                badge.innerHTML = '<i class="fa-solid fa-clock"></i> Menunggu Approve Leader';
            } else if (mulai) {
                badge.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200';
                badge.innerHTML = '<i class="fa-solid fa-spinner"></i> Sedang Berjalan';
            } else {
                badge.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
                badge.innerHTML = '<i class="fa-regular fa-clock"></i> Belum Dimulai';
            }
        }
    },

    startStabilityTimer() {
        const nowTime = new Date().toLocaleTimeString('id-ID');
        this._stabState.waktu_mulai = nowTime;
        this.syncStabilityTimerUI();
        if (typeof this._saveDraft === 'function') this._saveDraft();
    },

    async finishStabilityAndRequestApproval() {
        const nowTime = new Date().toLocaleTimeString('id-ID');
        if (!this._stabState.waktu_mulai) {
            this._stabState.waktu_mulai = nowTime;
        }
        this._stabState.waktu_selesai = nowTime;
        if (this._stabState.diketahui_status !== 'approved') {
            this._stabState.diketahui_status = 'pending_leader';
        }
        this.syncStabilityTimerUI();
        if (typeof this._saveDraft === 'function') this._saveDraft();

        const partId = document.getElementById('form-ipqc-id')?.value;
        if (partId) {
            try {
                const stabData = this.collectStabilityData();
                const res = await fetch('api/ipqc_proses.php?action=submit_kestabilan', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: parseInt(partId),
                        kestabilan_data: stabData,
                        kestabilan_persen: document.getElementById('stab-persen')?.value || '0',
                        kestabilan_note: document.getElementById('stab-note')?.value || ''
                    })
                });
                const json = await res.json();
                if (json.success) {
                    const badge = document.getElementById('stab-approval-badge');
                    if (badge) {
                        badge.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Terkirim ke Approval Leader';
                    }
                }
            } catch (e) {
                console.error('Submit kestabilan error:', e);
            }
        }
    },

    renderStabilityTable() {
        const thead = document.getElementById('stab-thead');
        const tbody = document.getElementById('stab-tbody');
        if (!thead || !tbody) return;

        const { cavities, rows } = this._stabState;

        thead.innerHTML = `
            <tr>
                <th rowspan="2" class="p-1.5 border border-slate-300 text-center w-10">NO</th>
                <th colspan="${cavities.length}" class="p-1 border border-slate-300 text-center bg-indigo-50 text-indigo-900">
                    SIDE / JUDGEMENT (CAVITY)
                </th>
                <th rowspan="2" class="p-1.5 border border-slate-300 text-center w-16">QTY OK</th>
                <th rowspan="2" class="p-1.5 border border-slate-300 text-center w-36">PROBLEM</th>
            </tr>
            <tr>
                ${cavities.map((cavName, cIdx) => `
                    <th class="p-1 border border-slate-300 text-center min-w-[115px] bg-white">
                        <div class="flex items-center justify-center gap-1">
                            <input type="text"
                                   value="${esc(cavName)}"
                                   onchange="Views.IPQCProses._stabState.cavities[${cIdx}] = this.value.trim() || 'Cav ${cIdx + 1}'"
                                   class="w-20 px-1.5 py-0.5 border border-slate-300 rounded text-[11px] text-center font-bold text-slate-800"
                                   placeholder="RH / LH / Cav">
                            ${cavities.length > 1 ? `
                                <button type="button" onclick="Views.IPQCProses.removeStabilityCavity(${cIdx})" class="text-red-400 hover:text-red-600 text-[11px]" title="Hapus Cavity">
                                    <i class="fa-solid fa-xmark"></i>
                                </button>
                            ` : ''}
                        </div>
                    </th>
                `).join('')}
            </tr>
        `;

        tbody.innerHTML = rows.map((r, rIdx) => `
            <tr class="hover:bg-slate-50/70">
                <td class="p-1 border border-slate-200 text-center font-bold text-slate-600">${r.no}</td>
                ${r.cells.map((cell, cIdx) => {
                    const j = cell.judge || '-';
                    const jCls = j === 'OK'
                        ? 'bg-emerald-600 text-white'
                        : (j === 'NG' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200');
                    return `
                        <td class="p-1 border border-slate-200">
                            <div class="flex items-center gap-1 justify-center">
                                <input type="number" step="any"
                                       value="${esc(cell.weight)}"
                                       oninput="Views.IPQCProses.onStabWeightInput(${rIdx}, ${cIdx}, this.value)"
                                       placeholder="Berat"
                                       class="w-16 px-1.5 py-1 border border-slate-300 rounded text-xs text-center font-mono">
                                <button type="button"
                                        onclick="Views.IPQCProses.toggleStabJudge(${rIdx}, ${cIdx}, this)"
                                        class="w-9 py-1 rounded text-[10px] font-black transition-all ${jCls}">
                                    ${esc(j)}
                                </button>
                            </div>
                        </td>
                    `;
                }).join('')}
                <td class="p-1 border border-slate-200 text-center font-bold text-slate-800 stab-row-qty-ok" data-row="${rIdx}">0</td>
                <td class="p-1 border border-slate-200">
                    <input type="text"
                           value="${esc(r.problem || '')}"
                           oninput="Views.IPQCProses._stabState.rows[${rIdx}].problem = this.value"
                           placeholder="-"
                           class="w-full px-1.5 py-1 border border-slate-200 rounded text-xs">
                </td>
            </tr>
        `).join('');

        this.recalcStability();
    },

    addStabilityCavity() {
        this._stabState = this.collectStabilityData();
        const nextNum = this._stabState.cavities.length + 1;
        this._stabState.cavities.push(`Cav ${nextNum}`);
        this._stabState.rows.forEach(r => {
            r.cells.push({ weight: '', judge: '-' });
        });
        this.renderStabilityTable();
    },

    removeStabilityCavity(cIdx) {
        if (this._stabState.cavities.length <= 1) return;
        this._stabState = this.collectStabilityData();
        this._stabState.cavities.splice(cIdx, 1);
        this._stabState.rows.forEach(r => {
            r.cells.splice(cIdx, 1);
        });
        this.renderStabilityTable();
    },

    onStabWeightInput(rIdx, cIdx, val) {
        if (!this._stabState.rows[rIdx] || !this._stabState.rows[rIdx].cells[cIdx]) return;
        this._stabState.rows[rIdx].cells[cIdx].weight = val;
        if (typeof this._saveDraft === 'function') this._saveDraft();
    },

    toggleStabJudge(rIdx, cIdx, btn) {
        const cell = this._stabState.rows[rIdx]?.cells[cIdx];
        if (!cell) return;
        const next = cell.judge === '-' ? 'OK' : (cell.judge === 'OK' ? 'NG' : '-');
        cell.judge = next;
        btn.innerText = next;
        btn.className = 'w-9 py-1 rounded text-[10px] font-black transition-all ' + (
            next === 'OK'
                ? 'bg-emerald-600 text-white'
                : (next === 'NG' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200')
        );
        this.recalcStability();
        if (typeof this._saveDraft === 'function') this._saveDraft();
    },

    recalcStability() {
        let totalChecked = 0;
        let totalOk = 0;
        let totalNg = 0;

        this._stabState.rows.forEach((r, rIdx) => {
            let rowOk = 0;
            r.cells.forEach(c => {
                if (c.judge === 'OK') {
                    rowOk++;
                    totalOk++;
                    totalChecked++;
                } else if (c.judge === 'NG') {
                    totalNg++;
                    totalChecked++;
                }
            });
            const qtyCell = document.querySelector(`.stab-row-qty-ok[data-row="${rIdx}"]`);
            if (qtyCell) {
                const anyFilled = r.cells.some(c => c.judge !== '-' || String(c.weight).trim() !== '');
                qtyCell.innerText = anyFilled ? rowOk : '';
            }
        });

        const pctOk = totalChecked > 0 ? Math.round((totalOk / totalChecked) * 1000) / 10 : 0;
        const pctNg = totalChecked > 0 ? Math.round((totalNg / totalChecked) * 1000) / 10 : 0;

        const okEl = document.getElementById('stab-persen-ok');
        const ngEl = document.getElementById('stab-persen-ng');
        const hiddenEl = document.getElementById('stab-persen');
        if (okEl) okEl.innerText = `${pctOk}%`;
        if (ngEl) ngEl.innerText = `${pctNg}%`;
        if (hiddenEl) hiddenEl.value = String(pctOk);
    },

    collectStabilityData() {
        const shift = document.getElementById('stab-shift')?.value || '1';
        let totalChecked = 0;
        let totalOk = 0;
        let totalNg = 0;
        this._stabState.rows.forEach(r => {
            r.cells.forEach(c => {
                if (c.judge === 'OK') { totalOk++; totalChecked++; }
                else if (c.judge === 'NG') { totalNg++; totalChecked++; }
            });
        });
        const persen_ok = totalChecked > 0 ? Math.round((totalOk / totalChecked) * 1000) / 10 : 0;
        const persen_ng = totalChecked > 0 ? Math.round((totalNg / totalChecked) * 1000) / 10 : 0;

        return {
            shift,
            waktu_mulai: this._stabState.waktu_mulai || document.getElementById('stab-waktu-mulai')?.value?.replace('-', '') || '',
            waktu_selesai: this._stabState.waktu_selesai || document.getElementById('stab-waktu-selesai')?.value?.replace('-', '') || '',
            diketahui_status: this._stabState.diketahui_status || '',
            cavities: [...this._stabState.cavities],
            rows: this._stabState.rows.map(r => ({
                no: r.no,
                cells: r.cells.map(c => ({ weight: c.weight, judge: c.judge })),
                problem: r.problem || ''
            })),
            persen_ok,
            persen_ng
        };
    },

    previewCurrentStabilitySheet() {
        const stabData = this.collectStabilityData();
        const partSearch = document.getElementById('form-ipqc-part-search')?.value || '-';
        const nomorPart = document.getElementById('ipqc-auto-nomor')?.innerText || '-';
        const mcNumber = document.getElementById('form-ipqc-mc')?.value || '-';
        const tgl = document.getElementById('form-ipqc-tgl')?.value || this.selectedDate;
        const wtStd = document.getElementById('val-wt-std')?.value || '-';
        this.openStabilitySheetModal({
            nama_part: partSearch,
            nomor_part: nomorPart,
            mc_number: mcNumber,
            tanggal: tgl,
            validation_data: {
                wt_std: wtStd,
                kestabilan_data: stabData,
                kestabilan_note: document.getElementById('stab-note')?.value || '',
                dibuat_by: App.user?.nama_mp || '',
                dibuat_ttd: App.user?.ttd_photo || '',
                diketahui_by: '',
                diketahui_ttd: ''
            }
        });
    },

    openStabilitySheetModal(rec) {
        const val = rec.validation_data || {};
        const stab = val.kestabilan_data || {};
        const cavs = Array.isArray(stab.cavities) && stab.cavities.length > 0 ? stab.cavities : ['Cav 1'];
        const rows = Array.isArray(stab.rows) ? stab.rows : [];
        const pctOk = stab.persen_ok !== undefined ? stab.persen_ok : (val.kestabilan_persen || 0);
        const pctNg = stab.persen_ng !== undefined ? stab.persen_ng : 0;

        let rowsHtml = '';
        for (let i = 0; i < 30; i++) {
            const r = rows[i] || { no: i + 1, cells: [], problem: '' };
            let rowOk = 0;
            let anyFilled = false;
            const cavCells = cavs.map((_, cIdx) => {
                const c = (Array.isArray(r.cells) && r.cells[cIdx]) ? r.cells[cIdx] : { weight: '', judge: '-' };
                if (c.judge === 'OK') { rowOk++; anyFilled = true; }
                else if (c.judge === 'NG' || String(c.weight || '').trim() !== '') { anyFilled = true; }
                const txt = c.weight !== '' ? `${esc(c.weight)}${c.judge !== '-' ? ` (${c.judge})` : ''}` : (c.judge !== '-' ? c.judge : '&nbsp;');
                return `<td class="border border-black p-1 text-center font-mono text-[10px] ${c.judge === 'NG' ? 'text-red-600 font-bold' : ''}">${txt}</td>`;
            }).join('');
            rowsHtml += `
                <tr>
                    <td class="border border-black p-1 text-center font-bold text-[10px]">${i + 1}</td>
                    ${cavCells}
                    <td class="border border-black p-1 text-center font-bold text-[10px]">${anyFilled ? rowOk : '&nbsp;'}</td>
                    <td class="border border-black p-1 text-[10px]">${esc(r.problem || '')}</td>
                </tr>
            `;
        }

        Swal.fire({
            title: '',
            width: '860px',
            html: `
                <div class="text-left bg-white text-black p-2 font-sans">
                    <div class="no-print flex items-center justify-between pb-3 mb-3 border-b">
                        <span class="px-2.5 py-1 bg-indigo-100 text-indigo-900 rounded-md text-xs font-bold border border-indigo-200">
                            Lembar Data Kestabilan Proses (Shot 1 - 30)
                        </span>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="window.print()" class="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold">
                                <i class="fa-solid fa-print mr-1"></i> Cetak / Print
                            </button>
                            <button type="button" onclick="Swal.close()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold">
                                Tutup
                            </button>
                        </div>
                    </div>

                    <div id="ird-printable-document" class="border-2 border-black p-3 text-[11px] bg-white">
                        <div class="grid grid-cols-12 border-b-2 border-black pb-2 mb-2 items-center">
                            <div class="col-span-4 flex items-center gap-2">
                                <img src="assets/img/logo-mwt.png" class="w-11 h-11 object-contain" alt="Logo">
                                <div class="font-bold text-[10px] leading-tight">
                                    PT. MADA WIKRI TUNGGAL<br>PLANT 3, PASIR GOMBONG
                                </div>
                            </div>
                            <div class="col-span-8 text-center">
                                <h2 class="text-lg font-extrabold tracking-wider uppercase">DATA KESTABILAN PROSES</h2>
                            </div>
                        </div>

                        <div class="grid grid-cols-12 gap-2 text-[11px] mb-2 border-b border-black pb-2">
                            <div class="col-span-7 space-y-0.5">
                                <div>NAMA PART : <b>${esc(rec.nama_part || rec.kode_part || '-')}</b></div>
                                <div>NO PART : <b class="font-mono">${esc(rec.nomor_part || '-')}</b></div>
                                <div>PROSES : <b>${esc(rec.mc_number || '-')}</b></div>
                                <div>PART WEIGHT : <b class="font-mono">${esc(val.wt_std || '-')}</b></div>
                            </div>
                            <div class="col-span-5 space-y-0.5">
                                <div>TANGGAL : <b>${esc(rec.tanggal ? formatDate(rec.tanggal) : '-')}</b></div>
                                <div>SHIFT : <b>${esc(stab.shift || '1')}</b></div>
                            </div>
                        </div>

                        <div class="grid grid-cols-12 gap-2 items-start">
                            <div class="col-span-8">
                                <table class="w-full border-collapse">
                                    <thead>
                                        <tr class="bg-slate-100 font-bold text-[10px]">
                                            <th rowspan="2" class="border border-black p-1 w-8">NO</th>
                                            <th colspan="${cavs.length}" class="border border-black p-1">SIDE / JUDGEMENT (CAVITY)</th>
                                            <th rowspan="2" class="border border-black p-1 w-14">QTY OK</th>
                                            <th rowspan="2" class="border border-black p-1">PROBLEM</th>
                                        </tr>
                                        <tr class="bg-slate-100 font-bold text-[10px]">
                                            ${cavs.map(c => `<th class="border border-black p-1">${esc(c)}</th>`).join('')}
                                        </tr>
                                    </thead>
                                    <tbody>${rowsHtml}</tbody>
                                </table>
                            </div>

                            <div class="col-span-4 space-y-3">
                                <table class="w-full border-collapse text-center">
                                    <tr><th colspan="2" class="border border-black p-1 bg-slate-100">PERSENTASE</th></tr>
                                    <tr>
                                        <th class="border border-black p-1 w-1/2">OK</th>
                                        <th class="border border-black p-1 w-1/2">NG</th>
                                    </tr>
                                    <tr>
                                        <td class="border border-black p-3 text-lg font-black text-emerald-700">${pctOk}%</td>
                                        <td class="border border-black p-3 text-lg font-black text-red-600">${pctNg}%</td>
                                    </tr>
                                </table>

                                <table class="w-full border-collapse text-center">
                                    <tr class="bg-slate-100 font-bold">
                                        <th class="border border-black p-1 w-1/2">DIBUAT</th>
                                        <th class="border border-black p-1 w-1/2">DIKETAHUI</th>
                                    </tr>
                                    <tr>
                                        <td class="border border-black p-1 h-16 align-middle">
                                            ${val.dibuat_ttd ? `<img src="${esc(val.dibuat_ttd)}" class="h-12 mx-auto object-contain">` : '&nbsp;'}
                                        </td>
                                        <td class="border border-black p-1 h-16 align-middle">
                                            ${val.diketahui_ttd ? `<img src="${esc(val.diketahui_ttd)}" class="h-12 mx-auto object-contain">` : '&nbsp;'}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="border border-black p-1 font-bold text-[10px]">${esc(val.dibuat_by || rec.qc_nama || '-')}</td>
                                        <td class="border border-black p-1 font-bold text-[10px]">${esc(val.diketahui_by || '-')}</td>
                                    </tr>
                                </table>

                                <div class="border border-black p-2 min-h-20 text-[10px] space-y-1">
                                    <div><b>Waktu Mulai:</b> ${esc(stab.waktu_mulai || '-')} &nbsp;|&nbsp; <b>Selesai:</b> ${esc(stab.waktu_selesai || '-')}</div>
                                    <div><b>KET :</b><br><span>${esc(val.kestabilan_note || '-')}</span></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    calcPartWeight() {
        const stdInput = document.getElementById('val-wt-std')?.value || '';
        const actualInput = document.getElementById('val-wt-act')?.value || '';
        const result = document.getElementById('val-wt-result');

        if (!result) return;

        // Format standar: 110 ± 2 atau 110 +/- 2
        const match = stdInput.match(
            /^\s*(\d+(?:[.,]\d+)?)\s*(?:±|\+\/-)\s*(\d+(?:[.,]\d+)?)\s*$/
        );

        const actual = parseFloat(actualInput.replace(',', '.'));

        if (!match || actualInput === '' || !Number.isFinite(actual)) {
            result.innerText = 'Lengkapi berat standar dan aktual';
            result.className = 'text-xs font-bold text-slate-500';
            return;
        }

        const nominal = parseFloat(match[1].replace(',', '.'));
        const tolerance = parseFloat(match[2].replace(',', '.'));

        const lower = nominal - tolerance;
        const upper = nominal + tolerance;

        const isOK = actual >= lower && actual <= upper;

        result.innerText = isOK
            ? `OK — Batas ${lower} sampai ${upper} gr`
            : `NG — Batas ${lower} sampai ${upper} gr`;

        result.className = isOK
            ? 'text-xs font-bold text-green-700'
            : 'text-xs font-bold text-red-700';

        return isOK ? 'OK' : 'NG';
    },

    touchPeriod(period) {
        const box = document.getElementById(`per-${period}-box`)?.value.trim();
        const qty = document.getElementById(`per-${period}-qty`)?.value.trim();
        const stampEl = document.getElementById(`stamp-${period}`);
        if (!stampEl) return;
        if (!box && !qty) {
            stampEl.innerText = '-';
        } else if (stampEl.innerText === '-' || !stampEl.innerText) {
            stampEl.innerText = new Date().toLocaleTimeString('id-ID');
        }
    },

    addNgRow(selectedNg = '', qty = '') {
        const container = document.getElementById('ipqc-ng-container');
        if (!container) return;
        const row = document.createElement('div');
        row.className = 'ipqc-ng-row flex items-center gap-2 bg-white p-2 border rounded-lg';
        row.innerHTML = `
            <select class="ipqc-ng-sel flex-1 px-2 py-1.5 border rounded text-xs">
                <option value="">-- Pilih Jenis NG --</option>
                ${App.cache.jenisNg.map(n => `<option value="${esc(n.nama_ng)}" ${selectedNg === n.nama_ng ? 'selected' : ''}>${esc(n.nama_ng)}</option>`).join('')}
            </select>
            <input type="number" step="any" value="${qty}" placeholder="Qty" class="ipqc-ng-qty w-24 px-2 py-1.5 border rounded text-xs font-bold">
            <button type="button" onclick="this.parentElement.remove()" class="text-red-500 hover:text-red-700 p-1">
                <i class="fa-solid fa-trash text-xs"></i>
            </button>
        `;
        container.appendChild(row);
    },

    initSignatures(qcBase64, leadBase64) {
        const qcCanvas = document.getElementById('canvas-sig-qc');
        const leadCanvas = document.getElementById('canvas-sig-lead');
        this.setupCanvasDrawing(qcCanvas, qcBase64);
        this.setupCanvasDrawing(leadCanvas, leadBase64);
    },

    setupCanvasDrawing(canvas, initialImage) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';

        let drawing = false;

        const getPos = (e) => {
            const rect = canvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            return {
                x: (clientX - rect.left) * (canvas.width / rect.width),
                y: (clientY - rect.top) * (canvas.height / rect.height)
            };
        };

        const start = (e) => {
            drawing = true;
            const pos = getPos(e);
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
            e.preventDefault();
        };

        const draw = (e) => {
            if (!drawing) return;
            const pos = getPos(e);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
            e.preventDefault();
        };

        const stop = () => { drawing = false; };

        canvas.addEventListener('mousedown', start);
        canvas.addEventListener('mousemove', draw);
        window.addEventListener('mouseup', stop);

        canvas.addEventListener('touchstart', start, { passive: false });
        canvas.addEventListener('touchmove', draw, { passive: false });
        window.addEventListener('touchend', stop);

        if (initialImage) {
            const img = new Image();
            img.onload = () => ctx.drawImage(img, 0, 0);
            img.src = initialImage;
        }
    },

    clearSig(type) {
        const id = type === 'qc' ? 'canvas-sig-qc' : 'canvas-sig-lead';
        const canvas = document.getElementById(id);
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    },

    getSigData(type) {
        const id = type === 'qc' ? 'canvas-sig-qc' : 'canvas-sig-lead';
        const canvas = document.getElementById(id);
        return canvas ? canvas.toDataURL() : '';
    },

    promptPlanningChange(mcNumber) {
        Swal.fire({
            title: `Perubahan Planning ${mcNumber}`,
            text: 'Masukkan alasan perubahan planning part. Status pengecekan mesin akan di-Close.',
            input: 'text',
            inputPlaceholder: 'Contoh: Ganti mold Cover Handle shift 2',
            showCancelButton: true,
            confirmButtonText: 'Tutup Planning (Close)',
            confirmButtonColor: '#2563eb'
        }).then(async (res) => {
            if (res.isConfirmed && res.value) {
                const r = await fetch('api/ipqc_proses.php?action=close_planning', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ mc_number: mcNumber, tanggal: this.selectedDate, alasan: res.value })
                });
                const d = await r.json();
                if (d.success) {
                    Swal.fire('Berhasil', d.message, 'success');
                    await Views.IPQCProses.loadGrid();
                }
            }
        });
    },

    promptAddCustomMc() {
        Swal.fire({
            title: 'Tambah Mesin MC Hari Ini',
            text: 'Masukkan nomor mesin baru',
            input: 'text',
            inputPlaceholder: 'Contoh: MC 36 atau MC 01-B',
            showCancelButton: true,
            confirmButtonText: 'Buka Input MC',
            confirmButtonColor: '#2563eb'
        }).then((res) => {
            if (res.isConfirmed && res.value) {
                Views.IPQCProses.openPartModal(res.value.trim());
            }
        });
    },

    async deletePart(id, mcNumber) {
        const confirm = await Swal.fire({
            title: 'Hapus Part ini?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/ipqc_proses.php?action=delete_part', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.IPQCProses.loadGrid();
            }
        }
    }
};

// =========================================================================
// 11. LAPORAN HARIAN IPQC ASSY (MEJA ASSY 01 - 13)
// =========================================================================
Views.IPQCAssy = {
    selectedDate: new Date().toISOString().slice(0, 10),

    async render(container) {
        const isPrivileged = ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'].includes(App.user.role);
        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);
        const today = new Date().toISOString().slice(0, 10);
        this.selectedDate = isPrivileged ? this.selectedDate : today;

        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-screwdriver-wrench text-indigo-600"></i> Laporan Harian IPQC Assy
                        </h1>
                        <p class="text-sm text-slate-500">Pemeriksaan visual & assembly harian per meja (Meja Assy 01 - 13) dengan 3 periode check.</p>
                    </div>

                    <div class="flex items-center gap-2 flex-wrap">
                        ${isPrivileged ? `
                            <div class="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs">
                                <label class="text-xs font-bold text-slate-500 uppercase">Tanggal:</label>
                                <input type="date" value="${this.selectedDate}" onchange="Views.IPQCAssy.onDateChange(this.value)" 
                                       class="text-sm font-semibold text-slate-800 border-0 focus:ring-0 p-0">
                            </div>
                        ` : `
                            <div class="px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold rounded-xl flex items-center gap-2">
                                <i class="fa-solid fa-lock"></i> Mode Operator QC (Hanya Hari Ini: ${formatDate(today)})
                            </div>
                        `}

                        ${canEdit ? `
                            <button onclick="Views.IPQCAssy.promptAddCustomMeja()" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5">
                                <i class="fa-solid fa-plus"></i> Tambah Meja Assy
                            </button>
                        ` : ''}
                    </div>
                </div>

                <!-- Status Color Legend -->
                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
                    <div class="flex items-center gap-4 flex-wrap">
                        <span class="text-slate-500 uppercase tracking-wider font-bold">Indikator Meja:</span>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-400 inline-block"></span>
                            <span class="text-slate-700">Putih = Belum Dicheck</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-amber-400 inline-block"></span>
                            <span class="text-amber-700">Kuning = Pengecekan Berlangsung</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="w-3.5 h-3.5 rounded-full bg-emerald-500 inline-block"></span>
                            <span class="text-emerald-700">Hijau = Selesai / Close</span>
                        </div>
                    </div>
                    <div class="text-slate-400 text-[11px]">
                        Klik pada kotak meja untuk menambah atau mengedit part assy
                    </div>
                </div>

                <div id="ipqc-assy-grid-container" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    <div class="col-span-full text-center p-8 text-slate-400">
                        <i class="fa-solid fa-spinner fa-spin text-2xl text-indigo-600"></i>
                        <span class="ml-2 font-medium">Memuat grid meja assy...</span>
                    </div>
                </div>
            </div>
        `;

        await this.loadGrid();
    },

    async onDateChange(d) {
        this.selectedDate = d;
        await this.loadGrid();
    },

    async loadGrid() {
        const res = await fetch(`api/ipqc_assy.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
        const data = await res.json();
        const container = document.getElementById('ipqc-assy-grid-container');
        if (!container) return;

        if (!data.success) {
            container.innerHTML = `<div class="col-span-full p-6 text-red-500 text-center">Gagal memuat status meja assy.</div>`;
            return;
        }

        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);

        container.innerHTML = data.grid.map(box => {
            const colorClass =
                box.status_color === 'green' ? 'mc-status-green' :
                    box.status_color === 'yellow' ? 'mc-status-yellow' : 'mc-status-white';

            const statusText =
                box.status_color === 'green' ? 'Selesai' :
                    box.status_color === 'yellow' ? 'Berjalan' : 'Belum Cek';

            const partsList = box.parts.map(p => `
                <div class="text-[11px] font-semibold truncate border-b border-black/5 py-0.5 flex items-center justify-between">
                    <span class="truncate" title="${esc(p.nama_part)}">${esc(p.nama_part)}</span>
                    <span class="text-[10px] ${p.status === 'Close' ? 'text-emerald-700' : 'text-amber-700'} font-bold ml-1">${esc(p.status)}</span>
                </div>
            `).join('');

            return `
                <div class="mc-box ${colorClass} p-3 rounded-xl shadow-xs flex flex-col justify-between min-h-[140px]" onclick="Views.IPQCAssy.openMejaDetails('${box.meja_number}')">
                    <div>
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="font-extrabold text-sm tracking-tight">${esc(box.meja_number)}</span>
                            <span class="status-badge px-2 py-0.5 rounded-full text-[10px] font-bold">
                                ${statusText}
                            </span>
                        </div>
                        <div class="text-[10px] text-slate-500 font-medium mb-1">
                            ${box.total_parts ? `${box.total_parts} Part Running` : 'Belum ada part'}
                        </div>
                        <div class="space-y-0.5 max-h-16 overflow-y-auto">
                            ${partsList}
                        </div>
                    </div>

                    ${canEdit ? `
                        <div class="mt-2 pt-1.5 border-t border-black/5 flex items-center justify-between gap-1 text-[11px]">
                            <button onclick="event.stopPropagation(); Views.IPQCAssy.openPartModal('${box.meja_number}')" class="text-indigo-600 hover:text-indigo-800 font-bold hover:underline">
                                + Part
                            </button>
                            ${box.total_parts ? `
                                <button onclick="event.stopPropagation(); Views.IPQCAssy.promptPlanningChange('${box.meja_number}')" class="text-slate-500 hover:text-slate-800 text-[10px]" title="Perubahan Planning">
                                    <i class="fa-solid fa-arrows-rotate"></i> Ganti Plan
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    },

    async openMejaDetails(mejaNumber) {
        const res = await fetch(`api/ipqc_assy.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
        const data = await res.json();
        const boxData = (data.grid || []).find(g => g.meja_number === mejaNumber);
        const parts = boxData ? boxData.parts : [];
        const canEdit = ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC'].includes(App.user.role);

        let partsHtml = '';
        if (parts.length === 0) {
            partsHtml = `<div class="p-6 text-center text-slate-400">Belum ada data part pada ${mejaNumber} untuk tanggal ${formatDate(this.selectedDate)}.</div>`;
        } else {
            partsHtml = parts.map((p, idx) => {
                const pa = p.periode_awal || {};
                const pt = p.periode_tengah || {};
                const pk = p.periode_akhir || {};

                return `
                    <div class="bg-white border rounded-xl p-4 shadow-xs space-y-3">
                        <div class="flex items-center justify-between border-b pb-2">
                            <div>
                                <span class="text-xs font-bold text-slate-400">Part #${idx + 1}</span>
                                <h4 class="font-extrabold text-base text-slate-800">${esc(p.nama_part)}</h4>
                                <div class="text-xs text-slate-500 font-mono">${esc(p.kode_part)} | Lot: ${esc(p.no_lot || '-')}</div>
                            </div>
                            <div class="text-right">
                                <span class="px-2.5 py-1 rounded-full text-xs font-bold ${p.status === 'Close' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                                    Status: ${esc(p.status)}
                                </span>
                                ${(() => {
                                    const hasIrdDef = Boolean(p.ird_id || p.master_ird_id || (Array.isArray(p.ird_results) && p.ird_results.length > 0));
                                    if (!hasIrdDef) return '';
                                    const isFilled = (v) => String(v || '').trim() !== '' && String(v || '').trim() !== '-';
                                    const rows = Array.isArray(p.ird_results) ? p.ird_results : [];
                                    const anyFilled = rows.some(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].some(isFilled));
                                    const allFilled = rows.length > 0 && rows.every(r => [r.pengukuran?.awal, r.pengukuran?.tengah, r.pengukuran?.akhir].every(isFilled));
                                    if (!anyFilled) {
                                        return `<div class="mt-1"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Belum isi IRD</span></div>`;
                                    }
                                    if (!allFilled) {
                                        return `<div class="mt-1"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"><i class="fa-solid fa-clock text-[9px]"></i> Pengisian IRD Belum Selesai</span></div>`;
                                    }
                                    return '';
                                })()}
                                ${p.alasan_close ? `<div class="text-[10px] text-red-600 mt-0.5">Alasan: ${esc(p.alasan_close)}</div>` : ''}
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-2 text-xs">
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Awal</span>
                                <div class="font-bold text-slate-800">${pa.qty ? `${pa.qty} pcs` : '-'} (Box: ${pa.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pa.timestamp || 'Belum diisi'}</div>
                            </div>
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Tengah</span>
                                <div class="font-bold text-slate-800">${pt.qty ? `${pt.qty} pcs` : '-'} (Box: ${pt.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pt.timestamp || 'Belum diisi'}</div>
                            </div>
                            <div class="bg-slate-50 p-2 rounded-lg border">
                                <span class="text-slate-500 font-bold block text-[10px] uppercase">Periode Akhir</span>
                                <div class="font-bold text-slate-800">${pk.qty ? `${pk.qty} pcs` : '-'} (Box: ${pk.no_box || '-'})</div>
                                <div class="text-[10px] text-slate-500">${pk.timestamp || 'Belum diisi'}</div>
                            </div>
                        </div>

                        <div class="flex justify-end items-center gap-2 pt-2 border-t">
                            ${canEdit ? `
                                <button onclick="Views.IPQCAssy.openPartModal('${mejaNumber}', ${p.id})" class="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold">
                                    <i class="fa-solid fa-pen-to-square mr-1"></i> Edit Pemeriksaan Part
                                </button>
                                <button onclick="Views.IPQCAssy.deletePart(${p.id}, '${mejaNumber}')" class="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold">
                                    <i class="fa-solid fa-trash mr-1"></i> Hapus
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }

        Swal.fire({
            title: `Detail Part ${mejaNumber}`,
            width: '750px',
            html: `
                <div class="text-left space-y-3 max-h-[70vh] overflow-y-auto px-1">
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-slate-500 font-semibold">Tanggal: ${formatDate(this.selectedDate)}</span>
                        ${canEdit ? `
                            <button onclick="Views.IPQCAssy.openPartModal('${mejaNumber}')" class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold shadow-xs">
                                + Tambah Kode Part Lain pada ${mejaNumber}
                            </button>
                        ` : ''}
                    </div>
                    <div class="space-y-3">
                        ${partsHtml}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    async openPartModal(mejaNumber, partRecordId = null) {
        let pData = null;
        if (partRecordId) {
            const res = await fetch(`api/ipqc_assy.php?action=get_grid&tanggal=${encodeURIComponent(this.selectedDate)}`);
            const data = await res.json();
            for (const box of data.grid || []) {
                const found = (box.parts || []).find(p => p.id === partRecordId);
                if (found) { pData = found; break; }
            }
        }

        const partsReguler = App.cache.partsReguler || [];
        const mpProd = App.cache.mpProd || [];
        const ngItems = pData ? (pData.temuan_ng || []) : [];
        const pa = pData ? (pData.periode_awal || {}) : {};
        const pt = pData ? (pData.periode_tengah || {}) : {};
        const pk = pData ? (pData.periode_akhir || {}) : {};

        const assyTabs = [{
            label: pData ? (pData.kode_part || 'Part 1') : 'Part 1',
            state: null
        }];
        let activeAssyTab = 0;

        const captureAssyTab = () => {
            const state = {};
            document.querySelectorAll(
                '#form-assy-id, #form-assy-meja, #form-assy-tgl, #form-assy-part-id, #form-assy-part-search, ' +
                '#form-assy-lot, #form-assy-prod-id, #form-assy-prod-search, ' +
                '#assy-awal-box, #assy-awal-qty, #assy-tengah-box, #assy-tengah-qty, ' +
                '#assy-akhir-box, #assy-akhir-qty, #form-assy-problem, #form-assy-tindakan, #form-assy-status'
            ).forEach(el => {
                state[el.id] = { value: el.value };
            });
            ['awal', 'tengah', 'akhir'].forEach(p => {
                state[`assy-stamp-${p}`] = document.getElementById(`assy-stamp-${p}`)?.innerText || '-';
            });
            state.ng = [...document.querySelectorAll('.assy-ng-row')].map(row => ({
                jenis_ng: row.querySelector('.assy-ng-sel')?.value || '',
                qty: row.querySelector('.assy-ng-qty')?.value || ''
            }));
            state.nomorPart = document.getElementById('assy-auto-nomor')?.innerText || '-';
            state.type = document.getElementById('assy-auto-type')?.innerText || '-';
            state.customer = document.getElementById('assy-auto-cust')?.innerText || '-';
            return state;
        };

        const restoreAssyTab = (state) => {
            document.querySelectorAll(
                '#form-assy-id, #form-assy-meja, #form-assy-tgl, #form-assy-part-id, #form-assy-part-search, ' +
                '#form-assy-lot, #form-assy-prod-id, #form-assy-prod-search, ' +
                '#assy-awal-box, #assy-awal-qty, #assy-tengah-box, #assy-tengah-qty, ' +
                '#assy-akhir-box, #assy-akhir-qty, #form-assy-problem, #form-assy-tindakan, #form-assy-status'
            ).forEach(el => {
                const v = state[el.id];
                if (!v) return;
                el.value = v.value ?? '';
            });
            ['awal', 'tengah', 'akhir'].forEach(p => {
                const st = document.getElementById(`assy-stamp-${p}`);
                if (st) st.innerText = state[`assy-stamp-${p}`] || '-';
            });
            const partId = document.getElementById('form-assy-part-id')?.value;
            Views.IPQCAssy.onPartSelected(partId);
            const ngCont = document.getElementById('assy-ng-container');
            if (ngCont) {
                ngCont.innerHTML = '';
                (state.ng || []).forEach(it => Views.IPQCAssy.addNgRow(it.jenis_ng, it.qty));
            }
        };

        const initPartSearchVal = pData ? (partsReguler.find(pr => pr.id == pData.kode_part_id)?.kode_part || '') : '';
        const initMpObj = pData ? mpProd.find(mp => mp.id == pData.mp_prod_id) : null;
        const initMpSearchVal = initMpObj ? `${initMpObj.nama_mp} (${initMpObj.kode_operator})` : '';

        Swal.fire({
            title: partRecordId ? `Edit Part pada ${mejaNumber}` : `Input Pengecekan Part pada ${mejaNumber}`,
            width: '860px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                    <!-- Sticky Multi-Part Tabs -->
                    <div class="sticky top-0 z-20 bg-white py-2 border-b">
                        <div class="flex items-center gap-2 overflow-x-auto" id="assy-part-tabs">
                            <button type="button" class="assy-tab-btn px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold whitespace-nowrap">
                                Part 1
                            </button>
                            <button type="button" id="assy-add-part-tab" class="px-3 py-2 rounded-lg border border-dashed border-indigo-400 text-indigo-600 text-xs font-bold whitespace-nowrap">
                                + Tambah Part
                            </button>
                        </div>
                    </div>

                    <input type="hidden" id="form-assy-id" value="${partRecordId || ''}">
                    <input type="hidden" id="form-assy-meja" value="${mejaNumber}">
                    <input type="hidden" id="form-assy-tgl" value="${this.selectedDate}">

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Kode Part Reguler <span class="text-red-500">*</span></label>
                            <div class="relative">
                                <input id="form-assy-part-search" type="text" autocomplete="off"
                                       value="${esc(initPartSearchVal)}"
                                       placeholder="Ketik nama part, nomor part, atau customer..."
                                       onfocus="Views.IPQCAssy.showPartSuggestions(this.value)"
                                       oninput="Views.IPQCAssy.onPartSearchInput(this.value)"
                                       class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-indigo-500">
                                <div id="assy-part-suggestions" class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-64 overflow-y-auto z-[99999] text-left"></div>
                                <input type="hidden" id="form-assy-part-id" value="${pData ? pData.kode_part_id : ''}">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">No. Lot</label>
                            <input id="form-assy-lot" type="text" value="${pData ? esc(pData.no_lot || '') : ''}" placeholder="Contoh: LOT-ASY-01" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-indigo-500">
                        </div>
                    </div>

                    <div class="bg-slate-50 border rounded-xl p-3 grid grid-cols-3 gap-2 text-xs">
                        <div>
                            <span class="text-slate-500 block">Nomor Part:</span>
                            <span id="assy-auto-nomor" class="font-bold text-slate-800">${pData ? esc(pData.nomor_part || '-') : '-'}</span>
                        </div>
                        <div>
                            <span class="text-slate-500 block">Type:</span>
                            <span id="assy-auto-type" class="font-bold text-indigo-700">${pData ? esc(pData.type || '-') : '-'}</span>
                        </div>
                        <div>
                            <span class="text-slate-500 block">Customer:</span>
                            <span id="assy-auto-cust" class="font-bold text-slate-800">${pData ? esc(pData.nama_customer || '-') : '-'}</span>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Manpower Produksi</label>
                            <div class="relative">
                                <input id="form-assy-prod-search" type="text" autocomplete="off"
                                       value="${esc(initMpSearchVal)}"
                                       placeholder="Ketik nama atau kode operator..."
                                       onfocus="Views.IPQCAssy.showMpSuggestions(this.value)"
                                       oninput="Views.IPQCAssy.onMpSearchInput(this.value)"
                                       class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-indigo-500">
                                <div id="assy-mp-suggestions" class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-60 overflow-y-auto z-[99999] text-left"></div>
                                <input type="hidden" id="form-assy-prod-id" value="${pData ? (pData.mp_prod_id || '') : ''}">
                            </div>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Manpower QC (Otomatis)</label>
                            <input type="text" disabled value="${App.user.nama_mp} (${App.user.role})" class="w-full px-3 py-2 bg-slate-100 border rounded-lg text-sm mt-1 text-slate-600 font-semibold">
                        </div>
                    </div>

                    <!-- 3 Periods -->
                    <div class="border rounded-xl p-4 bg-slate-50">
                        <div class="mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Periode Check (Awal, Tengah, Akhir)</span>
                            <p class="text-[11px] text-slate-500">Stamp waktu otomatis ketika Qty &amp; No. Box diisi.</p>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-blue-700 uppercase">1. Periode Awal</span>
                                    <span id="assy-stamp-awal" class="text-[10px] text-slate-400 font-mono">${pa.timestamp || '-'}</span>
                                </div>
                                <input id="assy-awal-box" type="text" value="${pa.no_box || ''}" oninput="Views.IPQCAssy.touchPeriod('awal')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="assy-awal-qty" type="number" step="any" value="${pa.qty || ''}" oninput="Views.IPQCAssy.touchPeriod('awal')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>
                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-indigo-700 uppercase">2. Periode Tengah</span>
                                    <span id="assy-stamp-tengah" class="text-[10px] text-slate-400 font-mono">${pt.timestamp || '-'}</span>
                                </div>
                                <input id="assy-tengah-box" type="text" value="${pt.no_box || ''}" oninput="Views.IPQCAssy.touchPeriod('tengah')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="assy-tengah-qty" type="number" step="any" value="${pt.qty || ''}" oninput="Views.IPQCAssy.touchPeriod('tengah')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>
                            <div class="bg-white p-3 rounded-lg border space-y-2">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-extrabold text-purple-700 uppercase">3. Periode Akhir</span>
                                    <span id="assy-stamp-akhir" class="text-[10px] text-slate-400 font-mono">${pk.timestamp || '-'}</span>
                                </div>
                                <input id="assy-akhir-box" type="text" value="${pk.no_box || ''}" oninput="Views.IPQCAssy.touchPeriod('akhir')" placeholder="No. Box" class="w-full px-2 py-1.5 border rounded text-xs">
                                <input id="assy-akhir-qty" type="number" step="any" value="${pk.qty || ''}" oninput="Views.IPQCAssy.touchPeriod('akhir')" placeholder="Qty Check" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                            </div>
                        </div>
                    </div>

                    <!-- Temuan QC (Defect & Qty) -->
                    <div class="border rounded-xl p-3.5 bg-slate-50">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-bold uppercase text-slate-700">Temuan QC (Defect &amp; Qty)</span>
                            <button type="button" onclick="Views.IPQCAssy.addNgRow()" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-bold flex items-center gap-1">
                                <i class="fa-solid fa-plus"></i> Tambah NG
                            </button>
                        </div>
                        <div id="assy-ng-container" class="space-y-2"></div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Informasi Problem</label>
                            <input id="form-assy-problem" type="text" value="${pData ? esc(pData.informasi_problem || '') : ''}" placeholder="Keterangan problem" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Tindakan</label>
                            <input id="form-assy-tindakan" type="text" value="${pData ? esc(pData.tindakan || '') : ''}" placeholder="Tindakan koreksi" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase">Status Pengecekan</label>
                        <select id="form-assy-status" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-bold">
                            <option value="Open" ${pData && pData.status === 'Open' ? 'selected' : ''}>Open</option>
                            <option value="Close" ${pData && pData.status === 'Close' ? 'selected' : ''}>Close</option>
                        </select>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Pengecekan',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#4f46e5',
            didOpen: () => {
                if (ngItems.length > 0) {
                    ngItems.forEach(it => Views.IPQCAssy.addNgRow(it.jenis_ng, it.qty));
                }
                if (pData) {
                    Views.IPQCAssy.onPartSelected(pData.kode_part_id);
                }

                const tabsEl = document.getElementById('assy-part-tabs');
                const renderTabs = () => {
                    if (!tabsEl) return;
                    tabsEl.innerHTML = '';
                    assyTabs.forEach((tab, index) => {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = [
                            'assy-tab-btn px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap',
                            index === activeAssyTab ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                        ].join(' ');
                        btn.textContent = tab.label || `Part ${index + 1}`;
                        btn.dataset.tabIndex = index;
                        tabsEl.appendChild(btn);
                    });

                    const addBtn = document.createElement('button');
                    addBtn.type = 'button';
                    addBtn.id = 'assy-add-part-tab';
                    addBtn.className = 'px-3 py-2 rounded-lg border border-dashed border-indigo-500 text-indigo-600 text-xs font-bold whitespace-nowrap';
                    addBtn.textContent = '+ Tambah Part';
                    tabsEl.appendChild(addBtn);
                };

                Views.IPQCAssy._onAssyPartChanged = (pr) => {
                    if (assyTabs[activeAssyTab]) {
                        assyTabs[activeAssyTab].label = pr ? (pr.kode_part || pr.nama_part) : `Part ${activeAssyTab + 1}`;
                        renderTabs();
                    }
                };

                if (tabsEl) {
                    tabsEl.addEventListener('click', (event) => {
                        const addButton = event.target.closest('#assy-add-part-tab');
                        if (addButton) {
                            event.preventDefault();
                            event.stopPropagation();
                            assyTabs[activeAssyTab].state = captureAssyTab();
                            const blankState = {
                                'form-assy-id': { value: '' },
                                'form-assy-meja': { value: mejaNumber },
                                'form-assy-tgl': { value: this.selectedDate },
                                'form-assy-part-id': { value: '' },
                                'form-assy-part-search': { value: '' },
                                'form-assy-lot': { value: '' },
                                'form-assy-prod-id': { value: '' },
                                'form-assy-prod-search': { value: '' },
                                'assy-awal-box': { value: '' },
                                'assy-awal-qty': { value: '' },
                                'assy-tengah-box': { value: '' },
                                'assy-tengah-qty': { value: '' },
                                'assy-akhir-box': { value: '' },
                                'assy-akhir-qty': { value: '' },
                                'form-assy-problem': { value: '' },
                                'form-assy-tindakan': { value: '' },
                                'form-assy-status': { value: 'Open' },
                                'assy-stamp-awal': '-',
                                'assy-stamp-tengah': '-',
                                'assy-stamp-akhir': '-',
                                ng: []
                            };
                            assyTabs.push({ label: `Part ${assyTabs.length + 1}`, state: blankState });
                            activeAssyTab = assyTabs.length - 1;
                            restoreAssyTab(blankState);
                            renderTabs();
                            return;
                        }

                        const tabButton = event.target.closest('.assy-tab-btn');
                        if (tabButton) {
                            event.preventDefault();
                            const nextIndex = Number(tabButton.dataset.tabIndex);
                            if (Number.isNaN(nextIndex) || nextIndex === activeAssyTab || !assyTabs[nextIndex]) return;
                            assyTabs[activeAssyTab].state = captureAssyTab();
                            activeAssyTab = nextIndex;
                            restoreAssyTab(assyTabs[nextIndex].state);
                            renderTabs();
                        }
                    });
                }

                assyTabs[0].state = captureAssyTab();
                renderTabs();
            },
            willClose: () => {
                if (typeof Views.IPQCProses._saveDraft === 'function') {
                    Views.IPQCProses._saveDraft();
                }
            },
            preConfirm: () => {
                assyTabs[activeAssyTab].state = captureAssyTab();
                const partsPayload = [];

                for (let i = 0; i < assyTabs.length; i++) {
                    const st = assyTabs[i].state || {};
                    const getVal = (k) => (st[k]?.value ?? '').toString().trim();
                    const kode_part_id = getVal('form-assy-part-id');
                    if (!kode_part_id) {
                        Swal.showValidationMessage(`Kode Part wajib dipilih pada Part ${i + 1}!`);
                        return false;
                    }
                    partsPayload.push({
                        id: getVal('form-assy-id'),
                        meja_number: getVal('form-assy-meja') || mejaNumber,
                        tanggal: getVal('form-assy-tgl') || this.selectedDate,
                        kode_part_id,
                        no_lot: getVal('form-assy-lot'),
                        mp_prod_id: getVal('form-assy-prod-id'),
                        periode_awal: {
                            no_box: getVal('assy-awal-box'),
                            qty: getVal('assy-awal-qty'),
                            timestamp: st['assy-stamp-awal'] && st['assy-stamp-awal'] !== '-' ? st['assy-stamp-awal'] : ''
                        },
                        periode_tengah: {
                            no_box: getVal('assy-tengah-box'),
                            qty: getVal('assy-tengah-qty'),
                            timestamp: st['assy-stamp-tengah'] && st['assy-stamp-tengah'] !== '-' ? st['assy-stamp-tengah'] : ''
                        },
                        periode_akhir: {
                            no_box: getVal('assy-akhir-box'),
                            qty: getVal('assy-akhir-qty'),
                            timestamp: st['assy-stamp-akhir'] && st['assy-stamp-akhir'] !== '-' ? st['assy-stamp-akhir'] : ''
                        },
                        temuan_ng: (st.ng || []).filter(n => n.jenis_ng && parseFloat(n.qty) > 0),
                        informasi_problem: getVal('form-assy-problem'),
                        tindakan: getVal('form-assy-tindakan'),
                        status: getVal('form-assy-status') || 'Open'
                    });
                }

                return { parts: partsPayload };
            }
        }).then(async (res) => {
            if (!res.isConfirmed) return;
            try {
                const idempotencyToken = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
                const r = await fetch('api/ipqc_assy.php?action=save_parts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        idempotency_token: idempotencyToken,
                        parts: res.value?.parts || []
                    })
                });
                const d = await r.json();
                if (d.success) {
                    Swal.fire('Tersimpan', d.message, 'success');
                    await Views.IPQCAssy.loadGrid();
                } else {
                    Swal.fire('Gagal', d.message || 'Gagal menyimpan data Assy.', 'error');
                }
            } catch (err) {
                console.error('IPQC Assy Save Error:', err);
                Swal.fire('Error', err.message || 'Terjadi kesalahan saat menyimpan.', 'error');
            }
        });
    },

    showPartSuggestions(keyword = '') {
        const dropdown = document.getElementById('assy-part-suggestions');
        if (!dropdown) return;
        const search = String(keyword || '').trim().toLowerCase();
        const parts = App.cache.partsReguler || [];
        const filtered = parts.filter(pr => {
            const searchable = [pr.kode_part, pr.nama_part, pr.nomor_part, pr.kode_mold, pr.nama_customer].join(' ').toLowerCase();
            return !search || searchable.includes(search);
        });
        if (filtered.length === 0) {
            dropdown.innerHTML = `<div class="p-3 text-sm text-slate-500">Part "${esc(keyword)}" tidak ditemukan.</div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(pr => `
                <button type="button" onmousedown="event.preventDefault()" onclick="Views.IPQCAssy.selectPart(${Number(pr.id)})"
                        class="w-full text-left px-3 py-2.5 border-b hover:bg-indigo-50">
                    <div class="text-sm font-semibold text-slate-800">${esc(pr.nama_part || pr.kode_part)}</div>
                    <div class="text-xs text-slate-500">${esc(pr.nomor_part || '')} | ${esc(pr.nama_customer || '')}</div>
                </button>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    },

    onPartSearchInput(value) {
        const hiddenId = document.getElementById('form-assy-part-id');
        if (hiddenId) hiddenId.value = '';
        this.onPartSelected(null);
        this.showPartSuggestions(value);
    },

    selectPart(partId) {
        const pr = (App.cache.partsReguler || []).find(it => it.id == partId);
        if (!pr) return;
        document.getElementById('form-assy-part-search').value = pr.kode_part;
        document.getElementById('form-assy-part-id').value = pr.id;
        document.getElementById('assy-part-suggestions').classList.add('hidden');
        this.onPartSelected(pr.id);
    },

    showMpSuggestions(keyword = '') {
        const dropdown = document.getElementById('assy-mp-suggestions');
        if (!dropdown) return;
        const search = String(keyword || '').trim().toLowerCase();
        const list = App.cache.mpProd || [];
        const filtered = list.filter(mp => {
            const searchable = [mp.nama_mp, mp.kode_operator].join(' ').toLowerCase();
            return !search || searchable.includes(search);
        });
        if (filtered.length === 0) {
            dropdown.innerHTML = `<div class="p-3 text-sm text-slate-500">Operator "${esc(keyword)}" tidak ditemukan.</div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(mp => `
                <button type="button" onmousedown="event.preventDefault()" onclick="Views.IPQCAssy.selectMp(${Number(mp.id)})"
                        class="w-full text-left px-3 py-2.5 border-b hover:bg-indigo-50">
                    <div class="text-sm font-semibold text-slate-800">${esc(mp.nama_mp)}</div>
                    <div class="text-xs text-slate-500 font-mono">${esc(mp.kode_operator || '')}</div>
                </button>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    },

    onMpSearchInput(value) {
        const hiddenId = document.getElementById('form-assy-prod-id');
        if (hiddenId) hiddenId.value = '';
        this.showMpSuggestions(value);
    },

    selectMp(mpId) {
        const mp = (App.cache.mpProd || []).find(it => it.id == mpId);
        if (!mp) return;
        document.getElementById('form-assy-prod-search').value = `${mp.nama_mp} (${mp.kode_operator})`;
        document.getElementById('form-assy-prod-id').value = mp.id;
        document.getElementById('assy-mp-suggestions').classList.add('hidden');
    },

    addNgRow(selectedNg = '', qty = '') {
        const container = document.getElementById('assy-ng-container');
        if (!container) return;
        const jenisNg = App.cache.jenisNg || [];
        const row = document.createElement('div');
        row.className = 'assy-ng-row flex items-center gap-2 bg-white p-2 border rounded-lg shadow-xs';
        row.innerHTML = `
            <div class="flex-1">
                <select class="assy-ng-sel w-full px-2 py-1.5 border rounded text-xs">
                    <option value="">-- Pilih Jenis NG --</option>
                    ${jenisNg.map(ng => `<option value="${esc(ng.nama_ng)}" ${selectedNg === ng.nama_ng ? 'selected' : ''}>${esc(ng.nama_ng)}</option>`).join('')}
                </select>
            </div>
            <div class="w-24">
                <input type="number" step="any" value="${qty}" placeholder="Qty" class="assy-ng-qty w-full px-2 py-1.5 border rounded text-xs">
            </div>
            <button type="button" onclick="this.parentElement.remove()" class="text-red-500 hover:text-red-700 p-1">
                <i class="fa-solid fa-trash text-xs"></i>
            </button>
        `;
        container.appendChild(row);
    },

    async onPartSelected(partId, existingResults = null) {
        const pr = (App.cache.partsReguler || []).find(it => it.id == partId);
        const noEl = document.getElementById('assy-auto-nomor');
        const tyEl = document.getElementById('assy-auto-type');
        const cuEl = document.getElementById('assy-auto-cust');
        if (noEl) noEl.innerText = pr ? pr.nomor_part : '-';
        if (tyEl) tyEl.innerText = pr ? pr.type : '-';
        if (cuEl) cuEl.innerText = pr ? pr.nama_customer : '-';
        if (typeof this._onAssyPartChanged === 'function') {
            this._onAssyPartChanged(pr || null);
        }
    },

    async loadIrdPointsAssy(partId, existingResults = null) {
        const container = document.getElementById('assy-ird-table-container');
        const irdIdInput = document.getElementById('form-assy-ird-id');
        if (!container) return;

        if (!partId) {
            container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Pilih Kode Part untuk memuat poin standar pemeriksaan IRD...</div>';
            if (irdIdInput) irdIdInput.value = '';
            return;
        }

        container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Memuat poin standar IRD...</div>';

        try {
            const res = await fetch(`api/ird.php?action=list&tipe_ird=Process`);
            const json = await res.json();
            const items = json.data || [];
            
            const pr = (App.cache.partsReguler || []).find(it => it.id == partId);
            let matched = items.find(it => it.item_id == partId || (it.reguler_kode_part && pr && it.reguler_kode_part === pr.kode_part));
            if (!matched && items.length > 0) {
                matched = items.find(it => pr && pr.nama_part && it.product_name && it.product_name.toLowerCase().includes('fuel tank')) || items[0];
            }

            if (!matched) {
                container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Belum ada Master IRD Process/Assy yang terdaftar untuk part ini.</div>';
                if (irdIdInput) irdIdInput.value = '';
                return;
            }

            if (irdIdInput) irdIdInput.value = matched.id;
            const pts = matched.point_checks || [];
            const resultsMap = {};
            const isEditing = Array.isArray(existingResults) && existingResults.length > 0;
            if (isEditing) {
                existingResults.forEach(r => {
                    resultsMap[r.no + '_' + (r.item_checked || '') + '_' + (r.sub_idx !== undefined ? r.sub_idx : '0')] = r;
                    resultsMap[r.no + '_' + (r.item_checked || '')] = r;
                });
            }

            let rowsHtml = '';
            let currentCat = '';
            pts.forEach(p => {
                if (p.category !== currentCat) {
                    currentCat = p.category;
                    rowsHtml += `
                        <tr class="bg-slate-100 font-bold border-y text-slate-700">
                            <td colspan="8" class="p-1.5 pl-2 text-xs uppercase tracking-wider">${currentCat === 'Dimensi' ? '<i class="fa-solid fa-ruler-combined text-indigo-600 mr-1"></i> A. DIMENSI' : '<i class="fa-solid fa-eye text-emerald-600 mr-1"></i> B. VISUAL'}</td>
                        </tr>
                    `;
                }

                let subList = [];
                if (Array.isArray(p.standards) && p.standards.length > 0) {
                    subList = p.standards.map(s => typeof s === 'string' ? { standard: s } : s);
                } else if (Array.isArray(p.sub_points) && p.sub_points.length > 0) {
                    subList = p.sub_points.map(sp => ({
                        standard: sp.label ? `${sp.label} : ${sp.standard}` : sp.standard,
                        min: sp.min,
                        max: sp.max
                    }));
                } else if (p.standard) {
                    const lines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                    subList = lines.map(l => ({ standard: l }));
                }
                if (subList.length === 0) subList = [{ standard: '-' }];

                const rowSpan = subList.length;

                subList.forEach((stdObj, sIdx) => {
                    const stdText = stdObj.standard || '';
                    const rule = (typeof parseStandardRule === 'function') ? parseStandardRule(stdText) : { min: null, max: null, type: 'visual', badge: '' };
                    const minVal = stdObj.min !== undefined && stdObj.min !== null ? stdObj.min : rule.min;
                    const maxVal = stdObj.max !== undefined && stdObj.max !== null ? stdObj.max : rule.max;
                    const stdType = stdObj.type || rule.type || 'visual';

                    const existing = (resultsMap[p.no + '_' + (p.item_checked || '') + '_' + sIdx] ||
                                      resultsMap[p.no + '_' + (p.item_checked || '')] || {});
                    const peng = existing.pengukuran || {};
                    const valAwal = isEditing ? (peng.awal ?? '') : '';
                    const valTengah = isEditing ? (peng.tengah ?? '') : '';
                    const valAkhir = isEditing ? (peng.akhir ?? '') : '';
                    const valKet = existing.keterangan || 'OK';

                    if (sIdx === 0) {
                        rowsHtml += `
                            <tr class="assy-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-category="${esc(p.category || 'Dimensi')}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode)}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-stdtype="${stdType}">
                                <td rowspan="${rowSpan}" class="p-2 text-center font-bold text-slate-600 w-8 align-middle bg-white border-r border-slate-100">${p.no}</td>
                                <td rowspan="${rowSpan}" class="p-2 font-semibold text-slate-800 w-36 align-middle bg-white border-r border-slate-100">${esc(p.item_checked)}</td>
                                <td rowspan="${rowSpan}" class="p-2 text-slate-600 w-28 align-middle bg-white border-r border-slate-100">${esc(p.methode || '-')}</td>
                                <td class="p-2 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-indigo-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-awal w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAwal)}" placeholder="Awal" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-tengah w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valTengah)}" placeholder="Tengah" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-akhir w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAkhir)}" placeholder="Akhir" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-16">
                                    <select class="ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold ${valKet === 'NG' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}" onchange="Views.IPQCAssy.updateOverallJudgment()">
                                        <option value="OK" ${valKet !== 'NG' ? 'selected' : ''}>OK</option>
                                        <option value="NG" ${valKet === 'NG' ? 'selected' : ''}>NG</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    } else {
                        rowsHtml += `
                            <tr class="assy-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-category="${esc(p.category || 'Dimensi')}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode)}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-stdtype="${stdType}">
                                <td class="p-2 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-indigo-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-awal w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAwal)}" placeholder="Awal" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-tengah w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valTengah)}" placeholder="Tengah" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-20">
                                    <input type="text" class="ird-inp-akhir w-full px-1.5 py-1 border rounded text-xs text-center font-semibold" value="${esc(valAkhir)}" placeholder="Akhir" oninput="Views.IPQCAssy.validateIrdInput(this)">
                                </td>
                                <td class="p-1.5 w-16">
                                    <select class="ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold ${valKet === 'NG' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}" onchange="Views.IPQCAssy.updateOverallJudgment()">
                                        <option value="OK" ${valKet !== 'NG' ? 'selected' : ''}>OK</option>
                                        <option value="NG" ${valKet === 'NG' ? 'selected' : ''}>NG</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    }
                });
            });

            container.innerHTML = `
                <div class="space-y-2">
                    <div class="flex items-center justify-between text-xs pb-1">
                        <span class="text-slate-600 font-semibold">Standard IRD: <b class="text-indigo-900">${esc(matched.product_name)}</b> (${esc(matched.form_code || 'Form-QC-02')})</span>
                        <div class="flex items-center gap-2">
                            <span id="assy-overall-judgment-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">Hasil IRD: Siap Diisi</span>
                            <button type="button" onclick="Views.IPQCAssy.setAllIrdAssyOk()" class="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded text-xs font-bold flex items-center gap-1">
                                <i class="fa-solid fa-check-double"></i> Set Semua OK
                            </button>
                        </div>
                    </div>
                    <div class="overflow-x-auto max-h-60 border rounded-lg">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-100 text-slate-700 font-bold border-b sticky top-0 bg-white">
                                <tr>
                                    <th class="p-2 text-center w-8">No</th>
                                    <th class="p-2 w-36">Point Cek</th>
                                    <th class="p-2 w-28">Alat Ukur</th>
                                    <th class="p-2">Standard / Spesifikasi</th>
                                    <th class="p-2 text-center w-20">Awal</th>
                                    <th class="p-2 text-center w-20">Tengah</th>
                                    <th class="p-2 text-center w-20">Akhir</th>
                                    <th class="p-2 text-center w-16">Status</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100">
                                ${rowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

            if (isEditing) {
                document.querySelectorAll('.assy-ird-row').forEach(row => {
                    const inp = row.querySelector('.ird-inp-awal');
                    if (inp && inp.value) Views.IPQCAssy.validateIrdInput(inp);
                });
            }
        } catch (e) {
            container.innerHTML = `<div class="p-3 text-center text-red-500 text-xs">Gagal memuat standar IRD: ${e.message}</div>`;
        }
    },

    validateIrdInput(input) {
        const row = input.closest('.assy-ird-row');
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

        const inps = [
            row.querySelector('.ird-inp-awal'),
            row.querySelector('.ird-inp-tengah'),
            row.querySelector('.ird-inp-akhir')
        ].filter(Boolean);

        let rowHasNg = false;
        let anyFilled = false;
        inps.forEach(inp => {
            const v = inp.value.trim();
            if (v && v !== '-') {
                anyFilled = true;
                if (typeof evaluateMeasurement === 'function' && evaluateMeasurement(v, minVal, maxVal, stdType) === 'NG') {
                    rowHasNg = true;
                }
            }
        });

        const selKet = row.querySelector('.ird-inp-ket');
        if (selKet) {
            if (rowHasNg) {
                selKet.value = 'NG';
                selKet.className = 'ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold text-red-600 bg-red-50 border-red-300';
            } else if (anyFilled) {
                selKet.value = 'OK';
                selKet.className = 'ird-inp-ket w-full px-1 py-1 border rounded text-xs font-bold text-emerald-700 bg-emerald-50 border-emerald-300';
            }
        }

        this.updateOverallJudgment();
    },

    VISUAL_DEFECT_ITEMS: [
        'Short mold', 'Sink mark', 'Silver', 'Flow mark', 'Weld line',
        'Ejector mark', 'Flashing / burry', 'Bending / deformasi', 'Crack', 'Scratch',
        'Gas mark / burn mark', 'Air trap', 'Bubble', 'Dirty', 'Over cut',
        'Black dot', 'Yellowish', 'Cloudy', 'Whiteness', 'Kontaminasi'
    ],

    collectVisualChecklist() {
        const result = {};
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row').forEach(row => {
            const defect = row.dataset.defect;
            if (!defect) return;
            const checked = row.querySelector('.vis-chk-radio:checked');
            result[defect] = checked ? checked.value : 'Tidak';
        });
        return result;
    },

    restoreVisualChecklist(savedMap = {}) {
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row').forEach(row => {
            const defect = row.dataset.defect;
            if (!defect) return;
            const targetVal = savedMap[defect] === 'Ya' ? 'Ya' : 'Tidak';
            row.querySelectorAll('.vis-chk-radio').forEach(rad => {
                rad.checked = (rad.value === targetVal);
            });
        });
        this.updateVisualDecisionFromChecklist();
    },

    resetVisualChecklistAllTidak() {
        document.querySelectorAll('#val-visual-checklist-grid .vis-chk-radio').forEach(rad => {
            rad.checked = (rad.value === 'Tidak');
        });
        this.updateVisualDecisionFromChecklist();
    },

    updateVisualDecisionFromChecklist() {
        const rows = document.querySelectorAll('#val-visual-checklist-grid .vis-chk-row');
        if (!rows.length) return;
        let hasYa = false;
        rows.forEach(row => {
            const checked = row.querySelector('.vis-chk-radio:checked');
            if (checked && checked.value === 'Ya') hasYa = true;
        });
        const sel = document.getElementById('val-visual-decision');
        if (sel) {
            sel.value = hasYa ? 'NG' : 'OK';
            sel.className = `px-2.5 py-1 border rounded text-xs font-bold ${hasYa ? 'bg-red-50 text-red-700 border-red-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'}`;
        }
    },

    updateOverallJudgment() {
        let hasNg = false;
        document.querySelectorAll('.assy-ird-row .ird-inp-ket').forEach(sel => {
            if (sel.value === 'NG') hasNg = true;
        });

        const badge = document.getElementById('assy-overall-judgment-badge');
        if (badge) {
            if (hasNg) {
                badge.innerText = 'Hasil IRD: NG';
                badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300';
            } else {
                badge.innerText = 'Hasil IRD: OK';
                badge.className = 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
            }
        }
    },

    setAllIrdAssyOk() {
        document.querySelectorAll('.assy-ird-row').forEach(row => {
            const inpAwal = row.querySelector('.ird-inp-awal');
            const inpTengah = row.querySelector('.ird-inp-tengah');
            const inpAkhir = row.querySelector('.ird-inp-akhir');
            const selKet = row.querySelector('.ird-inp-ket');
            if (inpAwal && (!inpAwal.value || inpAwal.value === '-')) inpAwal.value = 'OK';
            if (inpTengah && (!inpTengah.value || inpTengah.value === '-')) inpTengah.value = 'OK';
            if (inpAkhir && (!inpAkhir.value || inpAkhir.value === '-')) inpAkhir.value = 'OK';
            if (selKet) selKet.value = 'OK';
        });
        this.updateOverallJudgment();
    },

    previewIrdAssySheet() {
        const irdId = document.getElementById('form-assy-ird-id')?.value;
        const partId = document.getElementById('form-assy-id')?.value;
        if (partId) {
            Views.IRD.openSheetModal(null, partId, 'ipqc_assy');
        } else if (irdId) {
            Views.IRD.openSheetModal(irdId);
        } else {
            Swal.fire('Info', 'Pilih kode part terlebih dahulu untuk melihat lembar IRD.', 'info');
        }
    },

    touchPeriod(period) {
        const box = document.getElementById(`assy-${period}-box`)?.value.trim();
        const qty = document.getElementById(`assy-${period}-qty`)?.value.trim();
        const stampEl = document.getElementById(`assy-stamp-${period}`);
        if (!stampEl) return;
        if (!box && !qty) {
            stampEl.innerText = '-';
        } else if (stampEl.innerText === '-' || !stampEl.innerText) {
            stampEl.innerText = new Date().toLocaleTimeString('id-ID');
        }
    },

    promptPlanningChange(mejaNumber) {
        Swal.fire({
            title: `Perubahan Planning ${mejaNumber}`,
            input: 'text',
            inputPlaceholder: 'Alasan perubahan planning',
            showCancelButton: true,
            confirmButtonText: 'Tutup Planning (Close)',
            confirmButtonColor: '#4f46e5'
        }).then(async (res) => {
            if (res.isConfirmed && res.value) {
                const r = await fetch('api/ipqc_assy.php?action=close_planning', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ meja_number: mejaNumber, tanggal: this.selectedDate, alasan: res.value })
                });
                const d = await r.json();
                if (d.success) {
                    Swal.fire('Berhasil', d.message, 'success');
                    await Views.IPQCAssy.loadGrid();
                }
            }
        });
    },

    promptAddCustomMeja() {
        Swal.fire({
            title: 'Tambah Meja Assy Hari Ini',
            input: 'text',
            inputPlaceholder: 'Contoh: Meja Assy 14 atau Meja Assy Ekstra',
            showCancelButton: true,
            confirmButtonText: 'Buka Input Meja',
            confirmButtonColor: '#4f46e5'
        }).then((res) => {
            if (res.isConfirmed && res.value) {
                Views.IPQCAssy.openPartModal(res.value.trim());
            }
        });
    },

    async deletePart(id, mejaNumber) {
        const confirm = await Swal.fire({
            title: 'Hapus Part ini?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/ipqc_assy.php?action=delete_part', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.IPQCAssy.loadGrid();
            }
        }
    }
};

// =========================================================================
// 12. DAFTAR PROBLEM SUPPLIER VIEW
// =========================================================================
Views.ProblemSupplier = {
    async render(container) {
        const canEdit = App.canEdit() || App.user.role === 'Incoming QC';
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-truck-ramp-box text-red-600"></i> Daftar Problem Supplier
                        </h1>
                        <p class="text-sm text-slate-500">Tracking ketidaksesuaian supplier, frekuensi 1 tahun, ilustrasi problem foto, Corrective Action, & IMS.</p>
                    </div>
                    ${canEdit ? `
                        <button onclick="Views.ProblemSupplier.openModal()" class="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                            <i class="fa-solid fa-plus"></i> Tambah Problem Supplier Manual
                        </button>
                    ` : ''}
                </div>

                <div class="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
                    <div class="flex-1 relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="prob-sup-search" oninput="Views.ProblemSupplier.loadTable()" placeholder="Cari supplier, item, problem, atau lot..." 
                               class="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500">
                    </div>
                    <select id="prob-sup-status" onchange="Views.ProblemSupplier.loadTable()" class="px-3 py-2 text-sm border border-slate-200 rounded-lg">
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
                                    <th class="px-4 py-3.5">Tanggal</th>
                                    <th class="px-4 py-3.5">Supplier</th>
                                    <th class="px-4 py-3.5">Item & Nomor Item</th>
                                    <th class="px-4 py-3.5">Problem (NG)</th>
                                    <th class="px-4 py-3.5">Ilustrasi Foto</th>
                                    <th class="px-4 py-3.5">Freq & Last Date Problem</th>
                                    <th class="px-4 py-3.5">Corrective Action</th>
                                    <th class="px-4 py-3.5">Status IMS</th>
                                    <th class="px-4 py-3.5 text-right w-24">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="prob-sup-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="9" class="text-center p-6 text-slate-400">Memuat problem supplier...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const search = document.getElementById('prob-sup-search')?.value || '';
        const status = document.getElementById('prob-sup-status')?.value || '';
        const res = await fetch(`api/problem_supplier.php?action=list&search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`);
        const data = await res.json();
        const tbody = document.getElementById('prob-sup-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="9" class="text-center p-6 text-slate-400">Tidak ada data problem supplier.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit() || App.user.role === 'Incoming QC';
        tbody.innerHTML = data.data.map(p => {
            const photoThumbnail = p.foto_ilustrasi
                ? `<img src="${esc(p.foto_ilustrasi)}" onclick="Views.ProblemSupplier.viewPhoto('${esc(p.foto_ilustrasi)}')" class="w-10 h-10 object-cover rounded-lg border cursor-pointer hover:opacity-80" title="Klik untuk perbesar">`
                : `<span class="text-xs text-amber-500 font-semibold flex items-center gap-1"><i class="fa-solid fa-camera"></i> Belum ada</span>`;

            return `
                <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">${formatDateTime(p.tanggal_waktu)}</td>
                    <td class="px-4 py-3.5 font-bold text-slate-800">${esc(p.nama_supplier)}</td>
                    <td class="px-4 py-3.5">
                        <div class="font-semibold text-slate-800">${esc(p.nama_item)}</div>
                        <div class="text-xs text-slate-500 font-mono">${esc(p.nomor_item)} (${esc(p.kategori)})</div>
                    </td>
                    <td class="px-4 py-3.5">
                        <div class="font-bold text-red-700">${esc(p.problem)}</div>
                        <div class="text-xs text-slate-500 mt-1">
                            NG: ${p.qty} pcs
                        </div>
                    </td>
                    <td class="px-4 py-3.5">${photoThumbnail}</td>
                    <td class="px-4 py-3.5">
    <div class="text-xs font-semibold text-slate-700">
        Frekuensi:
    </div>
    <div class="font-bold text-red-600">
        ${p.freq_problem} kali / 1 tahun
    </div>

    <div class="text-xs font-semibold text-slate-700 mt-2">
        Tanggal terakhir:
    </div>
    <div class="text-xs text-slate-500">
        ${p.tanggal_problem_terakhir
                    ? formatDate(p.tanggal_problem_terakhir)
                    : '-'}
    </div>
</td>
                    <td class="px-4 py-3.5 text-xs font-semibold">
                        <span class="text-blue-700 bg-blue-50 px-2 py-0.5 rounded">${esc(p.action_type)}</span>
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${p.status === 'Open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">
                            ${esc(p.status)}
                        </span>
                    </td>
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                        ${canEdit ? `
                            <button onclick="Views.ProblemSupplier.openModal(${p.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50" title="Edit Problem">
                                <i class="fa-solid fa-pen-to-square"></i>
                            </button>
                            <button onclick="Views.ProblemSupplier.deleteProb(${p.id})" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1" title="Hapus">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    },

    viewPhoto(src) {
        Swal.fire({
            imageUrl: src,
            imageAlt: 'Ilustrasi Problem',
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    async openModal(problemId = null) {
        let p = null;
        if (problemId) {
            const res = await fetch('api/problem_supplier.php?action=list');
            const data = await res.json();
            p = (data.data || []).find(it => it.id === problemId);
        }

        const suppliers = App.cache.suppliers;
        const incomingItems = App.cache.incomingItems;
        const jenisNgList = App.cache.jenisNg;

        const actionDetail = p?.action_detail || {};
        const imsDetail = p?.ims_detail || {};

        Swal.fire({
            title: p ? 'Detail Problem Supplier' : 'Input Problem Supplier Manual',
            width: '850px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                    <input type="hidden" id="form-ps-id" value="${p ? p.id : ''}">
                    <input type="hidden" id="form-ps-dt" value="${p ? p.tanggal_waktu : new Date().toISOString()}">

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
    <div>
        <label class="text-xs font-bold text-slate-600 uppercase">Supplier</label>
        <input
            id="form-ps-sup-name"
            type="text"
            readonly
            value="${p ? esc(p.nama_supplier || '') : ''}"
            placeholder="Otomatis mengikuti kode item"
            class="w-full px-3 py-2 border rounded-lg text-sm mt-1 bg-slate-100">
        <input type="hidden" id="form-ps-sup"
            value="${p ? p.supplier_id : ''}">
    </div>

    <div class="relative">
    <label class="text-xs font-bold text-slate-600 uppercase">
        Kode Item (Searchable) <span class="text-red-500">*</span>
    </label>

    <input
        id="form-ps-item-search"
        type="text"
        autocomplete="off"
        value="${p ? esc(incomingItems.find(it => it.id == p.incoming_item_id)?.kode_item || '') : ''}"
        placeholder="Ketik nama item, nomor item, atau supplier..."
        onfocus="Views.ProblemSupplier.showItemSuggestions(this.value)"
        oninput="Views.ProblemSupplier.onItemSearchInput(this.value)"
        class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-red-500">

    <div
        id="ps-item-suggestions"
        class="hidden absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-64 overflow-y-auto z-[99999] text-left">
    </div>

    <input
        type="hidden"
        id="form-ps-item"
        value="${p ? p.incoming_item_id : ''}">
</div>
</div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Nomor Item</label>
                            <input id="form-ps-nomor" type="text" readonly value="${p ? esc(p.nomor_item) : ''}" class="w-full px-3 py-2 bg-slate-100 border rounded-lg text-xs mt-1">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Kategori</label>
                            <input id="form-ps-kat" type="text" readonly value="${p ? esc(p.kategori) : ''}" class="w-full px-3 py-2 bg-slate-100 border rounded-lg text-xs mt-1">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">No. Lot</label>
                            <input id="form-ps-lot" type="text" value="${p ? esc(p.no_lot) : ''}" class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Problem (Jenis NG) <span class="text-red-500">*</span></label>
                            <select id="form-ps-ng" onchange="Views.ProblemSupplier.onSupOrItemChange()" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 focus:ring-2 focus:ring-red-500">
                                <option value="">-- Pilih Jenis NG --</option>
                                ${jenisNgList.map(ng => `<option value="${esc(ng.nama_ng)}" ${p && p.problem === ng.nama_ng ? 'selected' : ''}>${esc(ng.nama_ng)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Qty Problem (pcs/kg)</label>
                            <input id="form-ps-qty" type="number" step="any" value="${p ? p.qty : ''}" placeholder="0" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                        </div>
                    </div>

                    <div class="bg-red-50/60 border border-red-200 rounded-xl p-3 grid grid-cols-2 gap-3 text-xs">
                        <div>
                            <span class="text-slate-500 block uppercase font-bold text-[10px]">Frekuensi Problem (1 Tahun):</span>
                            <span id="ps-auto-freq" class="text-base font-extrabold text-red-600">${p ? p.freq_problem : 1} kali</span>
                        </div>
                        <div>
                            <span class="text-slate-500 block uppercase font-bold text-[10px]">Tanggal Problem Terakhir:</span>
                            <span id="ps-auto-last-date" class="text-sm font-bold text-slate-800">${p?.tanggal_problem_terakhir ? formatDate(p.tanggal_problem_terakhir) : 'Belum pernah terjadi'}</span>
                        </div>
                    </div>

                    <div class="border rounded-xl p-3 bg-white">
                        <label class="text-xs font-bold text-slate-700 uppercase block mb-1">
                            <i class="fa-solid fa-camera mr-1"></i> Ilustrasi Problem (Upload Foto dari Media Internal HP / Komputer)
                        </label>
                        <input type="file" id="form-ps-file" accept="image/*" onchange="Views.ProblemSupplier.previewPhoto(event)" class="text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100">
                        <div id="ps-photo-preview-container" class="mt-2 ${p?.foto_ilustrasi ? '' : 'hidden'}">
                            <img id="ps-photo-preview" src="${p?.foto_ilustrasi ? esc(p.foto_ilustrasi) : ''}" class="max-h-40 rounded-lg border shadow-xs object-contain">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Nama Operator</label>
                            <input id="form-ps-operator" type="text" value="${p ? esc(p.nama_operator) : App.user.nama_mp}" class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase">Lokasi Problem</label>
                            <input id="form-ps-lokasi" type="text" value="${p ? esc(p.lokasi_problem) : 'Incoming QC Area'}" class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                        </div>
                    </div>

                    <div class="border rounded-xl p-3 bg-slate-50 space-y-2">
                        <div class="flex items-center justify-between">
                            <label class="text-xs font-bold text-slate-700 uppercase">Corrective Action</label>
                            <select id="form-ps-action-type" onchange="Views.ProblemSupplier.onActionTypeChange(this.value)" class="px-2.5 py-1 border rounded text-xs font-bold text-blue-700 bg-white">
                                <option value="Return" ${p && p.action_type === 'Return' ? 'selected' : ''}>Return</option>
                                <option value="Sortir" ${p && p.action_type === 'Sortir' ? 'selected' : ''}>Sortir</option>
                                <option value="Repair" ${p && p.action_type === 'Repair' ? 'selected' : ''}>Repair</option>
                                <option value="Lainnya" ${p && p.action_type === 'Lainnya' ? 'selected' : ''}>Lainnya (Manual)</option>
                            </select>
                        </div>
                        <div id="ps-action-details-container"></div>
                    </div>

                    <div class="border rounded-xl p-3 bg-slate-50 space-y-3">
                        <span class="text-xs font-bold uppercase text-slate-700 block">Informasi Masalah Supplier (IMS)</span>
                        <div class="grid grid-cols-2 gap-2 text-xs">
                            <div>
                                <label class="text-[10px] text-slate-500 uppercase">Start Date</label>
                                <input id="ims-start" type="date" value="${imsDetail.start_date || ''}" class="w-full px-2 py-1.5 border rounded">
                            </div>
                            <div>
                                <label class="text-[10px] text-slate-500 uppercase">End Date</label>
                                <input id="ims-end" type="date" value="${imsDetail.end_date || ''}" class="w-full px-2 py-1.5 border rounded">
                            </div>
                        </div>

                        <div class="space-y-3">

    <div>
        <label class="text-xs font-semibold text-slate-600 block mb-1">
            Dokumen IMS 1 (File dari QC)
        </label>
        <input id="ims-file-1" type="file" accept=".pdf,.xls,.xlsx"
            class="w-full text-xs border rounded p-2 bg-white">

        ${imsDetail.dokumen_ims_1 ? `
            <a href="${esc(imsDetail.dokumen_ims_1)}" target="_blank"
               class="text-blue-600 text-xs underline mt-1 inline-block">
                Lihat Dokumen IMS 1
            </a>
        ` : ''}
    </div>

    <div>
        <label class="text-xs font-semibold text-slate-600 block mb-1">
            Jawaban IMS 1 (File dari Supplier)
        </label>
        <input id="ims-jawaban-1" type="file" accept=".pdf,.xls,.xlsx"
            class="w-full text-xs border rounded p-2 bg-white">

        ${imsDetail.jawaban_1 ? `
            <a href="${esc(imsDetail.jawaban_1)}" target="_blank"
               class="text-blue-600 text-xs underline mt-1 inline-block">
                Lihat Jawaban IMS 1
            </a>
        ` : ''}
    </div>

</div>

                        <div class="grid grid-cols-2 gap-2 items-center">
                            <div>
                                <label class="text-xs font-semibold text-slate-600 block mb-1">Verifikasi QC</label>
                                <select id="ims-verifikasi" onchange="Views.ProblemSupplier.onVerifikasiChange(this.value)" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                                    <option value="OK" ${imsDetail.verifikasi === 'OK' ? 'selected' : ''}>OK</option>
                                    <option value="NG" ${imsDetail.verifikasi === 'NG' ? 'selected' : ''}>NG</option>
                                </select>
                            </div>
                            <div>
                                <label class="text-xs font-semibold text-slate-600 block mb-1">Status Problem</label>
                                <select id="form-ps-status" class="w-full px-2 py-1.5 border rounded text-xs font-bold">
                                    <option value="Open" ${p && p.status === 'Open' ? 'selected' : ''}>Open</option>
                                    <option value="Close" ${p && p.status === 'Close' ? 'selected' : ''}>Close</option>
                                </select>
                            </div>
                        </div>

                        <div id="ims-jawaban-2-container"
     class="${imsDetail.verifikasi === 'NG' ? '' : 'hidden'} space-y-3">

    <div>
        <label class="text-xs font-semibold text-red-600 block mb-1">
            Jawaban IMS 2 (File dari Supplier)
        </label>
        <input id="ims-jawaban-2" type="file" accept=".pdf,.xls,.xlsx"
            class="w-full text-xs border rounded p-2 bg-white">

        ${imsDetail.jawaban_2 ? `
            <a href="${esc(imsDetail.jawaban_2)}" target="_blank"
               class="text-blue-600 text-xs underline mt-1 inline-block">
                Lihat Jawaban IMS 2
            </a>
        ` : ''}
    </div>
</div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Problem',
            confirmButtonColor: '#dc2626',
            didOpen: () => {
                const actionType = p ? p.action_type : 'Return';
                Views.ProblemSupplier.onActionTypeChange(actionType, actionDetail);
            },
            preConfirm: async () => {
                const id = document.getElementById('form-ps-id').value;
                const tanggal_waktu = document.getElementById('form-ps-dt').value;
                const supplier_id = document.getElementById('form-ps-sup').value;
                const incoming_item_id = document.getElementById('form-ps-item').value;
                const nomor_item = document.getElementById('form-ps-nomor').value;
                const kategori = document.getElementById('form-ps-kat').value;
                const no_lot = document.getElementById('form-ps-lot').value.trim();
                const problem = document.getElementById('form-ps-ng').value;
                const qty = parseFloat(document.getElementById('form-ps-qty').value) || 0;
                const nama_operator = document.getElementById('form-ps-operator').value.trim();
                const lokasi_problem = document.getElementById('form-ps-lokasi').value.trim();
                const action_type = document.getElementById('form-ps-action-type').value;
                const status = document.getElementById('form-ps-status').value;

                if (!supplier_id || !incoming_item_id || !problem) {
                    Swal.showValidationMessage('Supplier, Item, dan Problem (NG) wajib diisi!');
                    return false;
                }

                let action_detail = {};
                if (action_type === 'Return') {
                    action_detail = {
                        qty_return: document.getElementById('act-return-qty')?.value || '',
                        status: document.getElementById('act-return-status')?.value || 'Open'
                    };
                } else if (action_type === 'Sortir') {
                    action_detail = {
                        qty_total: document.getElementById('act-sortir-tot')?.value || '',
                        qty_ok: document.getElementById('act-sortir-ok')?.value || '',
                        qty_ng: document.getElementById('act-sortir-ng')?.value || '',
                        status: document.getElementById('act-sortir-status')?.value || 'Open'
                    };
                } else if (action_type === 'Repair') {
                    action_detail = {
                        qty_total: document.getElementById('act-repair-tot')?.value || '',
                        qty_ok: document.getElementById('act-repair-ok')?.value || '',
                        qty_ng: document.getElementById('act-repair-ng')?.value || '',
                        status: document.getElementById('act-repair-status')?.value || 'Open'
                    };
                } else {
                    action_detail = { notes: document.getElementById('act-manual-text')?.value || '' };
                }

                const readImsFile = async (inputId, oldPath) => {
                    const file = document.getElementById(inputId)?.files?.[0];

                    if (!file) {
                        return { path: oldPath || '' };
                    }

                    if (file.size > 10 * 1024 * 1024) {
                        Swal.showValidationMessage('Ukuran setiap dokumen maksimal 10 MB.');
                        throw new Error('Ukuran file melebihi 10 MB.');
                    }

                    const dataUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = () => reject(new Error('Gagal membaca file.'));
                        reader.readAsDataURL(file);
                    });

                    return {
                        name: file.name,
                        data_url: dataUrl
                    };
                };

                let ims_detail;

                try {
                    ims_detail = {
                        start_date: document.getElementById('ims-start').value,
                        end_date: document.getElementById('ims-end').value,

                        dokumen_ims_1: await readImsFile(
                            'ims-file-1',
                            '${imsDetail.dokumen_ims_1 || \'\'}'
                        ),

                        jawaban_1: await readImsFile(
                            'ims-jawaban-1',
                            '${imsDetail.jawaban_1 || \'\'}'
                        ),

                        verifikasi: document.getElementById('ims-verifikasi').value,

                        jawaban_2: await readImsFile(
                            'ims-jawaban-2',
                            '${imsDetail.jawaban_2 || \'\'}'
                        )
                    };
                } catch (error) {
                    Swal.showValidationMessage(error.message);
                    return false;
                }

                const foto_preview = document.getElementById('ps-photo-preview')?.src || '';

                return {
                    id, tanggal_waktu, supplier_id, incoming_item_id, nomor_item, kategori, no_lot,
                    problem, qty, nama_operator, lokasi_problem, action_type, action_detail, ims_detail,
                    status, foto_ilustrasi: foto_preview
                };
            }
        }).then(async (result) => {
            if (!result.isConfirmed) return;

            try {
                const res = await fetch('api/problem_supplier.php?action=save', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(result.value)
                });

                const responseText = await res.text();
                let data;

                try {
                    data = JSON.parse(responseText);
                } catch (e) {
                    throw new Error('Respons server tidak valid: ' + responseText.substring(0, 300));
                }

                if (!res.ok || !data.success) {
                    throw new Error(data.message || 'Gagal menyimpan Problem Supplier.');
                }

                await Views.ProblemSupplier.loadTable();

                Swal.fire({
                    title: 'Tersimpan',
                    text: data.message || 'Problem Supplier berhasil disimpan.',
                    icon: 'success'
                });

            } catch (error) {
                console.error('Problem Supplier Save Error:', error);

                Swal.fire({
                    title: 'Gagal Menyimpan',
                    text: error.message || 'Terjadi kesalahan saat menyimpan data.',
                    icon: 'error'
                });
            }
        });
    },

    previewPhoto(event) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const prev = document.getElementById('ps-photo-preview');
                const cont = document.getElementById('ps-photo-preview-container');
                if (prev && cont) {
                    prev.src = e.target.result;
                    cont.classList.remove('hidden');
                }
            };
            reader.readAsDataURL(file);
        }
    },

    showItemSuggestions(keyword = '') {
        const dropdown = document.getElementById('ps-item-suggestions');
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
                onclick="Views.ProblemSupplier.selectProblemItem(${Number(it.id)})"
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

    onItemSearchInput(value) {
        const hiddenId = document.getElementById('form-ps-item');
        if (hiddenId) hiddenId.value = '';

        document.getElementById('form-ps-sup').value = '';
        document.getElementById('form-ps-sup-name').value = '';
        document.getElementById('form-ps-nomor').value = '';
        document.getElementById('form-ps-kat').value = '';

        this.showItemSuggestions(value);
    },

    selectProblemItem(itemId) {
        const item = (App.cache.incomingItems || []).find(it => it.id == itemId);
        if (!item) return;

        document.getElementById('form-ps-item-search').value = item.kode_item;
        document.getElementById('form-ps-item').value = item.id;

        document.getElementById('ps-item-suggestions').classList.add('hidden');

        document.getElementById('form-ps-sup').value = item.supplier_id || '';
        document.getElementById('form-ps-sup-name').value = item.nama_supplier || '';

        document.getElementById('form-ps-nomor').value = item.nomor_item || '';
        document.getElementById('form-ps-kat').value = item.kategori || '';

        this.onSupOrItemChange();
    },

    showItemSuggestions(keyword = '') {
        const dropdown = document.getElementById('ps-item-suggestions');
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
                Item tidak ditemukan.
            </div>`;
        } else {
            dropdown.innerHTML = filtered.slice(0, 80).map(it => `
            <button type="button"
                onmousedown="event.preventDefault()"
                onclick="Views.ProblemSupplier.selectProblemItem(${Number(it.id)})"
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

    onItemSearchInput(value) {
        document.getElementById('form-ps-item').value = '';
        document.getElementById('form-ps-sup').value = '';
        document.getElementById('form-ps-sup-name').value = '';
        document.getElementById('form-ps-nomor').value = '';
        document.getElementById('form-ps-kat').value = '';

        this.showItemSuggestions(value);
    },

    selectProblemItem(itemId) {
        const item = (App.cache.incomingItems || []).find(it => it.id == itemId);
        if (!item) return;

        document.getElementById('form-ps-item-search').value = item.kode_item;
        document.getElementById('form-ps-item').value = item.id;
        document.getElementById('ps-item-suggestions').classList.add('hidden');

        document.getElementById('form-ps-sup').value = item.supplier_id || '';
        document.getElementById('form-ps-sup-name').value = item.nama_supplier || '';
        document.getElementById('form-ps-nomor').value = item.nomor_item || '';
        document.getElementById('form-ps-kat').value = item.kategori || '';

        this.onSupOrItemChange();
    },

    async onSupOrItemChange() {
        const itemId = document.getElementById('form-ps-item')?.value || '';
        const item = (App.cache.incomingItems || []).find(
            it => String(it.id) === String(itemId)
        );

        if (!item) return;

        // Isi supplier otomatis berdasarkan item
        document.getElementById('form-ps-sup').value =
            item.supplier_id || '';

        document.getElementById('form-ps-sup-name').value =
            item.nama_supplier || '';

        // Isi informasi item
        document.getElementById('form-ps-nomor').value =
            item.nomor_item || '';

        document.getElementById('form-ps-kat').value =
            item.kategori || '';

        const ng = document.getElementById('form-ps-ng')?.value || '';

        // Perbarui frekuensi dan tanggal problem terakhir
        if (item.supplier_id && itemId && ng) {
            const res = await fetch('api/problem_supplier.php?action=calc_meta', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    supplier_id: item.supplier_id,
                    incoming_item_id: itemId,
                    problem: ng
                })
            });

            const data = await res.json();

            if (data.success) {
                document.getElementById('ps-auto-freq').innerText =
                    `${data.freq_problem} kali`;

                document.getElementById('ps-auto-last-date').innerText =
                    data.tanggal_problem_terakhir
                        ? formatDate(data.tanggal_problem_terakhir)
                        : 'Belum pernah terjadi';
            }
        }
    },

    onActionTypeChange(actionType, existingData = {}) {
        const container = document.getElementById('ps-action-details-container');
        if (!container) return;

        if (actionType === 'Return') {
            container.innerHTML = `
                <div class="grid grid-cols-2 gap-2 text-xs">
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty Return</label>
                        <input id="act-return-qty" type="number" step="any" value="${existingData.qty_return || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Status Return</label>
                        <select id="act-return-status" class="w-full px-2 py-1.5 border rounded">
                            <option value="Open" ${existingData.status === 'Open' ? 'selected' : ''}>Open</option>
                            <option value="Returned" ${existingData.status === 'Returned' ? 'selected' : ''}>Returned / Selesai</option>
                        </select>
                    </div>
                </div>
            `;
        } else if (actionType === 'Sortir') {
            container.innerHTML = `
                <div class="grid grid-cols-4 gap-2 text-xs">
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty Total</label>
                        <input id="act-sortir-tot" type="number" step="any" value="${existingData.qty_total || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty OK</label>
                        <input id="act-sortir-ok" type="number" step="any" value="${existingData.qty_ok || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty NG</label>
                        <input id="act-sortir-ng" type="number" step="any" value="${existingData.qty_ng || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Status</label>
                        <select id="act-sortir-status" class="w-full px-2 py-1.5 border rounded">
                            <option value="Open">Open</option>
                            <option value="Done">Done</option>
                        </select>
                    </div>
                </div>
            `;
        } else if (actionType === 'Repair') {
            container.innerHTML = `
                <div class="grid grid-cols-4 gap-2 text-xs">
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty Total</label>
                        <input id="act-repair-tot" type="number" step="any" value="${existingData.qty_total || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty OK</label>
                        <input id="act-repair-ok" type="number" step="any" value="${existingData.qty_ok || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Qty NG</label>
                        <input id="act-repair-ng" type="number" step="any" value="${existingData.qty_ng || ''}" placeholder="0" class="w-full px-2 py-1.5 border rounded">
                    </div>
                    <div>
                        <label class="text-[10px] text-slate-500 uppercase">Status</label>
                        <select id="act-repair-status" class="w-full px-2 py-1.5 border rounded">
                            <option value="Open">Open</option>
                            <option value="Done">Done</option>
                        </select>
                    </div>
                </div>
            `;
        } else {
            container.innerHTML = `
                <div>
                    <label class="text-[10px] text-slate-500 uppercase">Tindakan Korektif Manual</label>
                    <input id="act-manual-text" type="text" value="${existingData.notes || ''}" placeholder="Uraikan tindakan..." class="w-full px-2 py-1.5 border rounded text-xs">
                </div>
            `;
        }
    },

    onVerifikasiChange(val) {
        const cont = document.getElementById('ims-jawaban-2-container');
        if (cont) cont.classList.toggle('hidden', val !== 'NG');
    },

    async deleteProb(id) {
        const confirm = await Swal.fire({
            title: 'Hapus Problem Supplier?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus'
        });
        if (confirm.isConfirmed) {
            const res = await fetch('api/problem_supplier.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (data.success) {
                Swal.fire('Dihapus', data.message, 'success');
                await Views.ProblemSupplier.loadTable();
            }
        }
    }
};

// =========================================================================
// 13. LAPORAN OUTGOING (REGULER, AJI, INOAC, EXPORT)
// =========================================================================
Views.Outgoing = {
    _rowsById: {},
    _arrivals: [],
    _currentPartsPool: [],

    async render(container, type, title) {
        const canEdit = App.canEdit() || App.user.role.toLowerCase().includes('oqc');
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800">${title}</h1>
                        <p class="text-sm text-slate-500">Pemeriksaan kualitas produk akhir sebelum pengiriman ke customer (${type.toUpperCase()}).</p>
                    </div>
                    ${canEdit ? `
                        <button onclick="Views.Outgoing.openModal('${type}', '${title}')" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                            <i class="fa-solid fa-plus"></i> Input ${title}
                        </button>
                    ` : ''}
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Tanggal</th>
                                    <th class="px-4 py-3.5">Part</th>
                                    <th class="px-4 py-3.5">Customer</th>
                                    <th class="px-4 py-3.5">No. Lot</th>
                                    <th class="px-4 py-3.5">Kedatangan &amp; Qty</th>
                                    <th class="px-4 py-3.5">IRD</th>
                                    <th class="px-4 py-3.5">Problem &amp; Tindakan</th>
                                    <th class="px-4 py-3.5">Status</th>
                                    <th class="px-4 py-3.5 text-center w-28">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="oqc-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="9" class="text-center p-6 text-slate-400">Memuat laporan outgoing...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable(type, title);
    },

    async loadTable(type, title = 'Laporan Outgoing') {
        const res = await fetch(`api/outgoing.php?action=list&type=${type}`);
        const data = await res.json();
        const tbody = document.getElementById('oqc-table-body');
        if (!tbody) return;

        this._rowsById = {};
        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="9" class="text-center p-6 text-slate-400">Belum ada inspeksi outgoing ${type}.</td></tr>`;
            return;
        }

        const canEdit = App.canEdit() || App.user.role.toLowerCase().includes('oqc');
        tbody.innerHTML = data.data.map(r => {
            this._rowsById[r.id] = r;
            const arrivals = Array.isArray(r.kedatangan_data) ? r.kedatangan_data : [];
            const irdArr = Array.isArray(r.ird_results) ? r.ird_results : [];
            const hasIrdFilled = irdArr.some(pt => {
                const s = pt.samples || {};
                const vals = Array.isArray(s) ? s : [s.s1, s.s2, s.s3, s.s4, s.s5];
                return vals.some(v => String(v ?? '').trim() !== '' && String(v ?? '').trim() !== '-');
            });
            const hasMasterOrSavedIrd = Boolean(r.master_ird_id || r.ird_id || irdArr.length > 0);
            const escapedTitle = esc(title).replace(/'/g, "\\'");

            return `
                <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">${formatDateTime(r.tanggal_waktu)}</td>
                    <td class="px-4 py-3.5">
                        <div class="font-bold text-slate-800">${esc(r.kode_part)}</div>
                        ${r.catatan ? `<div class="text-[11px] text-slate-500 truncate max-w-[200px]" title="${esc(r.catatan)}">${esc(r.catatan)}</div>` : ''}
                    </td>
                    <td class="px-4 py-3.5 text-xs font-semibold text-slate-700">${esc(r.nama_customer || '-')}</td>
                    <td class="px-4 py-3.5 font-mono text-xs text-slate-600">
                        <div>${esc(r.no_lot || '-')}</div>
                        ${r.operator_name ? `<div class="text-[10px] font-sans text-slate-500 mt-0.5">Op: ${esc(r.operator_name)}</div>` : ''}
                    </td>
                    <td class="px-4 py-3.5">
                        <div class="font-bold text-slate-800">Output: ${r.qty_delivery} pcs <span class="text-xs font-normal text-slate-500">(${r.sampling_qty} sampling)</span></div>
                        ${arrivals.length > 0 ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold mt-0.5">${arrivals.length} Kedatangan</span>` : ''}
                        ${type === 'export' && (r.qty_wip !== '' || r.qty_schedule_delivery !== '') ? `
                            <div class="text-[10px] text-slate-500 mt-0.5">
                                ${r.qty_wip !== '' && r.qty_wip !== null ? `WIP: <b>${esc(r.qty_wip)}</b>` : ''}
                                ${r.qty_wip !== '' && r.qty_wip !== null && r.qty_schedule_delivery !== '' && r.qty_schedule_delivery !== null ? ' | ' : ''}
                                ${r.qty_schedule_delivery !== '' && r.qty_schedule_delivery !== null ? `Sched. Delivery: <b>${esc(r.qty_schedule_delivery)}</b>` : ''}
                            </div>
                        ` : ''}
                    </td>
                    <td class="px-4 py-3.5">
                        <div class="flex flex-col gap-1 items-start">
                            ${hasMasterOrSavedIrd && !hasIrdFilled ? `
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                    <i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Belum isi IRD
                                </span>
                            ` : (hasIrdFilled ? `
                                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${r.ird_overall_judgment === 'NG' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'}">
                                    IRD: ${esc(r.ird_overall_judgment || 'OK')}
                                </span>
                            ` : '<span class="text-xs text-slate-400">-</span>')}
                            <button onclick="Views.IRD.openSheetModal(null, ${r.id}, 'outgoing')" class="px-2 py-0.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded text-[11px] font-bold border border-indigo-200 inline-flex items-center gap-1" title="Lihat Lembar IRD Form-QC-03">
                                <i class="fa-solid fa-file-invoice text-indigo-600"></i> Sheet IRD
                            </button>
                        </div>
                    </td>
                    <td class="px-4 py-3.5 text-xs text-slate-600">
                        <div><b>Problem:</b> ${esc(r.informasi_problem || r.catatan || '-')}</div>
                        ${r.tindakan ? `<div class="text-slate-500 mt-0.5"><b>Tindakan:</b> ${esc(r.tindakan)}</div>` : ''}
                    </td>
                    <td class="px-4 py-3.5">
                        <span class="inline-flex px-2 py-0.5 rounded text-xs font-semibold ${String(r.status || '').toLowerCase() === 'open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${esc(r.status)}</span>
                    </td>
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                        ${canEdit ? `
                            <button onclick="Views.Outgoing.openModal('${type}', '${escapedTitle}', ${r.id})" class="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50" title="Edit Laporan">
                                <i class="fa-solid fa-pen-to-square"></i>
                            </button>
                            <button onclick="Views.Outgoing.deleteReport(${r.id}, '${type}', '${escapedTitle}')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 ml-1" title="Hapus Laporan">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');
    },

    async deleteReport(id, type, title) {
        const conf = await Swal.fire({
            title: 'Hapus Laporan Outgoing?',
            text: 'Data yang dihapus tidak dapat dikembalikan.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal'
        });
        if (!conf.isConfirmed) return;
        const res = await fetch('api/outgoing.php?action=delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (data.success) {
            Swal.fire('Terhapus', data.message, 'success');
            await this.loadTable(type, title);
        } else {
            Swal.fire('Gagal', data.message || 'Gagal menghapus data.', 'error');
        }
    },

    async openModal(type, title, editId = null) {
        if (!App.cache.partsReguler || App.cache.partsReguler.length === 0) {
            try {
                const pr = await fetch('api/part_reguler.php?action=list').then(r => r.json());
                App.cache.partsReguler = pr.data || [];
            } catch (e) { App.cache.partsReguler = []; }
        }
        if (type === 'export' && (!App.cache.partsExport || App.cache.partsExport.length === 0)) {
            try {
                const pe = await fetch('api/part_export.php?action=list').then(r => r.json());
                App.cache.partsExport = pe.data || [];
            } catch (e) { App.cache.partsExport = []; }
        }
        if (!App.cache.jenisNg || App.cache.jenisNg.length === 0) {
            try {
                const ng = await fetch('api/jenis_ng.php?action=list').then(r => r.json());
                App.cache.jenisNg = ng.data || [];
            } catch (e) { App.cache.jenisNg = []; }
        }
        if (!App.cache.mpProd || App.cache.mpProd.length === 0) {
            try {
                const mp = await fetch('api/manpower_prod.php?action=list').then(r => r.json());
                App.cache.mpProd = mp.data || [];
            } catch (e) { App.cache.mpProd = []; }
        }

        const customers = App.cache.customers || [];
        const parts = type === 'export' ? (App.cache.partsExport || []) : (App.cache.partsReguler || []);
        this._currentPartsPool = parts;

        const rec = editId ? (this._rowsById[editId] || null) : null;
        const now = new Date();
        const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
        const curDate = rec && rec.tanggal_waktu ? rec.tanggal_waktu.slice(0, 16) : localNow.toISOString().slice(0, 16);

        const matchedPart = rec
            ? parts.find(p => (rec.kode_part_id && String(p.id) === String(rec.kode_part_id)) || p.kode_part === rec.kode_part || p.nama_part === rec.kode_part)
            : null;
        const partDisplay = rec ? (matchedPart ? `${matchedPart.kode_part || matchedPart.nama_part} | ${matchedPart.nama_part}` : rec.kode_part) : '';

        this._arrivals = (rec && Array.isArray(rec.kedatangan_data) && rec.kedatangan_data.length > 0)
            ? rec.kedatangan_data.map(a => ({ ...a }))
            : [{
                qty_box: '',
                qty_per_box: '',
                qty_sampling: rec ? (rec.sampling_qty || '') : '',
                timestamp: rec && rec.tanggal_waktu ? rec.tanggal_waktu.slice(11, 19) : ''
            }];

        this._activeSection = 'part';
        this._irdInteracted = Boolean(rec && Array.isArray(rec.ird_results) && rec.ird_results.some(pt => {
            const s = pt.samples || {};
            const vals = Array.isArray(s) ? s : [s.s1, s.s2, s.s3, s.s4, s.s5];
            return vals.some(v => String(v ?? '').trim() !== '' && String(v ?? '').trim() !== '-');
        }));

        Swal.fire({
            title: rec ? `Edit ${title}` : `Input ${title}`,
            width: '880px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                    <input type="hidden" id="form-oqc-id" value="${rec ? rec.id : ''}">
                    <input type="hidden" id="form-oqc-type" value="${type}">
                    <input type="hidden" id="form-oqc-part" value="${rec ? esc(rec.kode_part) : ''}">
                    <input type="hidden" id="form-oqc-part-id" value="${matchedPart ? matchedPart.id : (rec?.kode_part_id || '')}">

                    <!-- Section Switcher (Data Part & Kedatangan | Pemeriksaan IRD) -->
                    <div class="sticky top-0 z-20 bg-white pt-1 pb-2.5 border-b border-slate-200">
                        <div class="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl" id="oqc-section-tabs">
                            <button type="button" id="oqc-tab-sec-part" onclick="Views.Outgoing.switchSection('part')"
                                    class="flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all bg-white text-blue-700 shadow-xs">
                                <i class="fa-solid fa-box-open"></i>
                                <span>Data Part &amp; Kedatangan</span>
                            </button>
                            <button type="button" id="oqc-tab-sec-ird" onclick="Views.Outgoing.switchSection('ird')"
                                    class="flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900">
                                <i class="fa-solid fa-file-shield"></i>
                                <span>Pemeriksaan IRD</span>
                            </button>
                        </div>
                    </div>

                    <!-- SECTION 1: DATA PART & KEDATANGAN -->
                    <div id="oqc-section-part" class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Tanggal &amp; Waktu (Otomatis)</label>
                                <input id="form-oqc-dt" type="datetime-local" value="${curDate}" readonly tabindex="-1"
                                       class="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs mt-1 bg-slate-100 text-slate-600 cursor-not-allowed pointer-events-none select-none font-mono">
                            </div>
                            <div class="relative">
                                <label class="text-xs font-bold text-slate-600 uppercase">Kode Part / Nama Part <span class="text-red-500">*</span></label>
                                <input id="form-oqc-part-search" type="text" autocomplete="off"
                                       value="${esc(partDisplay)}"
                                       placeholder="Ketik kode part, nama part, nomor part, atau customer..."
                                       onfocus="Views.Outgoing.showPartSuggestions(this.value)"
                                       oninput="Views.Outgoing.onPartSearchInput(this.value)"
                                       onblur="setTimeout(() => document.getElementById('oqc-part-suggest')?.classList.add('hidden'), 150)"
                                       class="w-full px-3 py-2 border rounded-lg text-xs mt-1 focus:ring-2 focus:ring-blue-500 outline-none">
                                <div id="oqc-part-suggest"
                                     class="hidden absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                                </div>
                            </div>
                        </div>

                        <div class="grid grid-cols-3 gap-2 bg-blue-50/50 border border-blue-100 rounded-xl p-2.5 text-xs">
                            <div>
                                <span class="text-[10px] text-slate-500 block">Nomor Part:</span>
                                <b id="oqc-auto-nomor" class="text-slate-800">${matchedPart ? esc(matchedPart.nomor_part || '-') : '-'}</b>
                            </div>
                            <div>
                                <span class="text-[10px] text-slate-500 block">Type:</span>
                                <b id="oqc-auto-type" class="text-blue-700">${matchedPart ? esc(matchedPart.type || '-') : '-'}</b>
                            </div>
                            <div>
                                <span class="text-[10px] text-slate-500 block">Customer:</span>
                                <b id="oqc-auto-cust" class="text-slate-800">${matchedPart ? esc(matchedPart.nama_customer || '-') : '-'}</b>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <input type="hidden" id="form-oqc-cust" value="${rec ? esc(rec.customer_id || '') : (matchedPart?.customer_id || '')}">
                            <div class="relative">
                                <label class="text-xs font-bold text-slate-600 uppercase">Nama Operator</label>
                                <input id="form-oqc-operator" type="text" autocomplete="off"
                                       value="${rec ? esc(rec.operator_name || '') : ''}"
                                       placeholder="Ketik / pilih nama atau kode operator..."
                                       onfocus="Views.Outgoing.showOperatorSuggestions(this.value)"
                                       oninput="Views.Outgoing.showOperatorSuggestions(this.value)"
                                       onblur="setTimeout(() => document.getElementById('oqc-operator-suggest')?.classList.add('hidden'), 150)"
                                       class="w-full px-3 py-2 border rounded-lg text-xs mt-1 bg-white focus:ring-2 focus:ring-blue-500 outline-none">
                                <div id="oqc-operator-suggest"
                                     class="hidden absolute z-50 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                                </div>
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">No. Lot</label>
                                <input id="form-oqc-lot" type="text" value="${rec ? esc(rec.no_lot || '') : ''}" placeholder="Contoh: LOT-01-A" class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Manpower QC (Otomatis)</label>
                                <input type="text" value="${esc(App.user?.nama_mp || '-')}" readonly tabindex="-1" class="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs mt-1 bg-slate-100 text-slate-600 cursor-not-allowed">
                            </div>
                        </div>

                        <!-- KEDATANGAN PART KE AREA OUTGOING (DINAMIS) -->
                        <div class="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2.5">
                            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <span class="text-xs font-bold text-slate-700 uppercase block">Check Kedatangan Part ke Area Outgoing</span>
                                    <span class="text-[11px] text-slate-500">Isi Qty Box, Qty Part/Box, dan Qty Sampling. Stamp waktu otomatis terisi.</span>
                                </div>
                                <button type="button" onclick="Views.Outgoing.addArrival()"
                                        class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 self-start sm:self-auto shadow-xs">
                                    <i class="fa-solid fa-plus"></i> Tambah Kedatangan
                                </button>
                            </div>
                            <div id="oqc-arrivals-container" class="grid grid-cols-1 md:grid-cols-2 gap-2.5"></div>
                            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                                <span class="text-slate-600 font-semibold">Total Akumulasi Kedatangan:</span>
                                <div class="flex items-center gap-4">
                                    <span>Total Qty Output: <b id="oqc-total-delivery" class="text-blue-700 font-mono">0</b> pcs</span>
                                    <span>Total Qty Sampling: <b id="oqc-total-sampling" class="text-emerald-700 font-mono">0</b> pcs</span>
                                </div>
                            </div>
                        </div>

                        ${type === 'export' ? `
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 bg-indigo-50/50 border border-indigo-200 rounded-xl p-3">
                                <div>
                                    <label class="text-xs font-bold text-indigo-900 uppercase">Qty WIP <span class="text-[10px] font-normal text-slate-500">(Informasi)</span></label>
                                    <input id="form-oqc-qty-wip" type="number" step="any" value="${rec ? esc(rec.qty_wip ?? '') : ''}" placeholder="0" class="w-full px-3 py-2 border rounded-lg text-xs mt-1 bg-white">
                                </div>
                                <div>
                                    <label class="text-xs font-bold text-indigo-900 uppercase">Qty Schedule Delivery <span class="text-[10px] font-normal text-slate-500">(Informasi)</span></label>
                                    <input id="form-oqc-qty-schedule" type="number" step="any" value="${rec ? esc(rec.qty_schedule_delivery ?? '') : ''}" placeholder="0" class="w-full px-3 py-2 border rounded-lg text-xs mt-1 bg-white">
                                </div>
                            </div>
                        ` : ''}

                        <!-- TEMUAN NG -->
                        <div class="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold text-slate-700 uppercase">Temuan QC (Defect &amp; Qty)</span>
                                <button type="button" onclick="Views.Outgoing.addNgRow()" class="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold">
                                    + Tambah NG
                                </button>
                            </div>
                            <div id="oqc-ng-container" class="space-y-2"></div>
                        </div>

                        <div class="space-y-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Informasi Problem</label>
                                <textarea id="form-oqc-problem" rows="2" placeholder="Jelaskan masalah / temuan jika ada..." class="w-full px-3 py-2 border rounded-lg text-xs mt-1">${rec ? esc(rec.informasi_problem || rec.catatan || '') : ''}</textarea>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label class="text-xs font-bold text-slate-600 uppercase">Tindakan</label>
                                    <input id="form-oqc-tindakan" type="text" value="${rec ? esc(rec.tindakan || '') : ''}" placeholder="Contoh: Sortir / Hold / Rework..." class="w-full px-3 py-2 border rounded-lg text-xs mt-1">
                                </div>
                                <div>
                                    <label class="text-xs font-bold text-slate-600 uppercase">Status</label>
                                    <select id="form-oqc-status" class="w-full px-3 py-2 border rounded-lg text-xs mt-1 font-bold">
                                        <option value="Close" ${!rec || rec.status === 'Close' ? 'selected' : ''}>Close</option>
                                        <option value="Open" ${rec && rec.status === 'Open' ? 'selected' : ''}>Open</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 2: PEMERIKSAAN STANDAR IRD FINAL (FORM-QC-03) -->
                    <div id="oqc-section-ird" class="hidden space-y-3">
                        <div class="border border-indigo-200 rounded-xl p-4 bg-white shadow-xs space-y-3" id="oqc-ird-panel">
                            <div class="flex items-center justify-between border-b pb-2">
                                <div>
                                    <span class="text-xs font-extrabold uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                                        <i class="fa-solid fa-file-shield text-indigo-600"></i> Pemeriksaan Standar IRD Final (Form-QC-03)
                                    </span>
                                    <p class="text-[11px] text-slate-500">Pengecekan 5 sample produk akhir &amp; konfirmasi label tag.</p>
                                </div>
                                <button type="button" onclick="Views.Outgoing.previewIrdOqcSheet()" class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all">
                                    <i class="fa-solid fa-file-lines text-indigo-600"></i> Lembar IRD
                                </button>
                            </div>

                            <input type="hidden" id="form-oqc-ird-id" value="${rec?.ird_id || ''}">
                            
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100 text-xs">
                                <div>
                                    <label class="font-bold text-slate-700 block uppercase text-[11px]">Label Tag conform to actual product?</label>
                                    <select id="form-oqc-tag-conform" class="w-full px-2 py-1.5 border rounded-lg text-xs mt-1 font-bold bg-white">
                                        <option value="Yes" ${!rec || rec.label_tag_conform !== 'No' ? 'selected' : ''}>Yes (Sesuai / Terpasang)</option>
                                        <option value="No" ${rec && rec.label_tag_conform === 'No' ? 'selected' : ''}>No (Tidak Sesuai / Tidak Terpasang)</option>
                                    </select>
                                </div>
                                <div class="flex items-end justify-end">
                                    <button type="button" onclick="Views.Outgoing.setAllIrdOqcOk()" class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                                        <i class="fa-solid fa-check-double"></i> Set Semua Sample OK
                                    </button>
                                </div>
                            </div>

                            <div id="oqc-ird-table-container">
                                <div class="p-3 text-center text-slate-400 text-xs">Pilih Kode Part untuk memuat standar poin pemeriksaan Form-QC-03...</div>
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
                this.renderArrivals();
                if (rec && Array.isArray(rec.temuan_ng) && rec.temuan_ng.length > 0) {
                    rec.temuan_ng.forEach(ng => this.addNgRow(ng.jenis_ng, ng.qty));
                }
                if (rec) {
                    this.loadIrdPoints(matchedPart ? matchedPart.id : rec.kode_part_id, rec.kode_part, rec.ird_results || null);
                }
                const secIrdEl = document.getElementById('oqc-section-ird');
                if (secIrdEl) {
                    secIrdEl.addEventListener('input', () => { this._irdInteracted = true; });
                    secIrdEl.addEventListener('change', () => { this._irdInteracted = true; });
                    secIrdEl.addEventListener('click', (e) => {
                        if (e.target.closest('button[onclick*="setAllIrdOqcOk"]')) {
                            this._irdInteracted = true;
                        }
                    });
                }
            },
            preConfirm: () => {
                const kode_part = document.getElementById('form-oqc-part')?.value.trim() || '';
                const kode_part_id = document.getElementById('form-oqc-part-id')?.value || null;
                const customer_id = document.getElementById('form-oqc-cust')?.value || '';
                const operator_name = document.getElementById('form-oqc-operator')?.value.trim() || '';
                const no_lot = document.getElementById('form-oqc-lot')?.value.trim() || '';
                const status = document.getElementById('form-oqc-status')?.value || 'Close';
                const informasi_problem = document.getElementById('form-oqc-problem')?.value.trim() || '';
                const tindakan = document.getElementById('form-oqc-tindakan')?.value.trim() || '';
                const qty_wip = document.getElementById('form-oqc-qty-wip')?.value.trim() || '';
                const qty_schedule_delivery = document.getElementById('form-oqc-qty-schedule')?.value.trim() || '';
                const catatan = informasi_problem;
                const tanggal_waktu = document.getElementById('form-oqc-dt')?.value || '';

                if (!kode_part) {
                    this.switchSection('part');
                    Swal.showValidationMessage('Kode Part wajib dipilih!');
                    return false;
                }

                const kedatangan_data = this.collectArrivals();
                let qty_delivery = 0;
                let sampling_qty = 0;
                kedatangan_data.forEach(a => {
                    qty_delivery += (parseFloat(a.qty_box) || 0) * (parseFloat(a.qty_per_box) || 0);
                    sampling_qty += parseFloat(a.qty_sampling) || 0;
                });

                const temuan_ng = [];
                document.querySelectorAll('.oqc-ng-row').forEach(row => {
                    const ng = row.querySelector('.oqc-ng-sel')?.value.trim() || '';
                    const q = parseFloat(row.querySelector('.oqc-ng-qty')?.value) || 0;
                    if (ng && q > 0) temuan_ng.push({ jenis_ng: ng, qty: q });
                });

                const ird_id = document.getElementById('form-oqc-ird-id')?.value ? parseInt(document.getElementById('form-oqc-ird-id').value) : null;
                const shouldSaveIrd = Boolean(this._irdInteracted || this._activeSection === 'ird');
                const ird_results = [];
                let anyNg = false;
                if (shouldSaveIrd) {
                    document.querySelectorAll('.oqc-ird-row').forEach(row => {
                        const no = parseInt(row.dataset.no) || 1;
                        const item = row.dataset.item;
                        const methode = row.dataset.methode;
                        const standard = row.dataset.standard;
                        const s1 = row.querySelector('.oqc-s1')?.value || '';
                        const s2 = row.querySelector('.oqc-s2')?.value || '';
                        const s3 = row.querySelector('.oqc-s3')?.value || '';
                        const s4 = row.querySelector('.oqc-s4')?.value || '';
                        const s5 = row.querySelector('.oqc-s5')?.value || '';
                        const jud = row.querySelector('.oqc-jud')?.value || 'O';
                        if (jud === 'X') anyNg = true;
                        ird_results.push({
                            no,
                            item_checked: item,
                            methode,
                            standard,
                            samples: { s1, s2, s3, s4, s5 },
                            judgment: jud
                        });
                    });
                }
                const ird_overall_judgment = anyNg ? 'NG' : 'OK';
                const label_tag_conform = document.getElementById('form-oqc-tag-conform')?.value || 'Yes';

                return {
                    id: rec ? rec.id : '',
                    tanggal_waktu,
                    type_outgoing: type,
                    kode_part_id,
                    kode_part,
                    customer_id,
                    operator_name,
                    no_lot,
                    kedatangan_data,
                    qty_delivery,
                    sampling_qty,
                    qty_wip,
                    qty_schedule_delivery,
                    temuan_ng,
                    keputusan: ird_overall_judgment === 'NG' ? 'Reject' : 'OK',
                    status,
                    informasi_problem,
                    tindakan,
                    catatan,
                    ird_id,
                    ird_results,
                    ird_overall_judgment,
                    label_tag_conform
                };
            }
        }).then(async (res) => {
            if (res.isConfirmed) {
                const submitBtn = Swal.getConfirmButton();
                await App.safeSubmit(submitBtn, async () => {
                    const r = await fetch('api/outgoing.php?action=save', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(res.value)
                    });
                    const d = await r.json();
                    if (d.success) {
                        Swal.fire('Tersimpan', d.message, 'success');
                        await Views.Outgoing.loadTable(type, title);
                    } else {
                        Swal.fire('Gagal', d.message || 'Gagal menyimpan laporan.', 'error');
                    }
                });
            }
        });
    },

    switchSection(sec) {
        this._activeSection = sec;
        const secPart = document.getElementById('oqc-section-part');
        const secIrd = document.getElementById('oqc-section-ird');
        const btnPart = document.getElementById('oqc-tab-sec-part');
        const btnIrd = document.getElementById('oqc-tab-sec-ird');
        if (!secPart || !secIrd || !btnPart || !btnIrd) return;

        if (sec === 'ird') {
            secPart.classList.add('hidden');
            secIrd.classList.remove('hidden');
            btnIrd.className = 'flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all bg-white text-blue-700 shadow-xs';
            btnPart.className = 'flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900';
        } else {
            secIrd.classList.add('hidden');
            secPart.classList.remove('hidden');
            btnPart.className = 'flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all bg-white text-blue-700 shadow-xs';
            btnIrd.className = 'flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all text-slate-600 hover:text-slate-900';
        }
    },

    onPartSearchInput(value) {
        const hidKode = document.getElementById('form-oqc-part');
        const hidId = document.getElementById('form-oqc-part-id');
        if (hidKode) hidKode.value = '';
        if (hidId) hidId.value = '';
        this.showPartSuggestions(value);
    },

    showPartSuggestions(query = '') {
        const dropdown = document.getElementById('oqc-part-suggest');
        if (!dropdown) return;
        const q = String(query || '').trim().toLowerCase();
        const parts = this._currentPartsPool || App.cache.partsReguler || [];

        const matched = parts.filter(p => {
            if (!q) return true;
            const hay = `${p.kode_part || ''} ${p.nama_part || ''} ${p.nomor_part || ''} ${p.type || ''} ${p.nama_customer || ''}`.toLowerCase();
            return hay.includes(q);
        }).slice(0, 30);

        if (matched.length === 0) {
            dropdown.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400 italic">Part tidak ditemukan di Database Part.</div>`;
        } else {
            dropdown.innerHTML = matched.map(p => `
                <button type="button"
                        onmousedown="event.preventDefault(); Views.Outgoing.selectPart(${p.id})"
                        class="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-slate-800 truncate">${esc(p.nama_part || p.kode_part)}</div>
                        <div class="text-[10px] text-slate-500 truncate">${esc(p.kode_part || '-')} • ${esc(p.nomor_part || '-')} • ${esc(p.nama_customer || '-')}</div>
                    </div>
                    <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold shrink-0">${esc(p.type || 'Part')}</span>
                </button>
            `).join('');
        }
        dropdown.classList.remove('hidden');
    },

    selectPart(partId) {
        const parts = this._currentPartsPool || App.cache.partsReguler || [];
        const p = parts.find(it => String(it.id) === String(partId));
        const dropdown = document.getElementById('oqc-part-suggest');
        if (dropdown) dropdown.classList.add('hidden');
        if (!p) return;

        const searchInp = document.getElementById('form-oqc-part-search');
        const hidKode = document.getElementById('form-oqc-part');
        const hidId = document.getElementById('form-oqc-part-id');
        if (searchInp) searchInp.value = `${p.kode_part || p.nama_part} | ${p.nama_part}`;
        if (hidKode) hidKode.value = p.kode_part || p.nama_part;
        if (hidId) hidId.value = p.id;

        const nomorEl = document.getElementById('oqc-auto-nomor');
        const typeEl = document.getElementById('oqc-auto-type');
        const custEl = document.getElementById('oqc-auto-cust');
        if (nomorEl) nomorEl.innerText = p.nomor_part || '-';
        if (typeEl) typeEl.innerText = p.type || '-';
        if (custEl) custEl.innerText = p.nama_customer || '-';

        const custSel = document.getElementById('form-oqc-cust');
        if (custSel) custSel.value = p.customer_id || '';

        this.loadIrdPoints(p.id, p.kode_part || p.nama_part);
    },

    showOperatorSuggestions(query = '') {
        const dropdown = document.getElementById('oqc-operator-suggest');
        if (!dropdown) return;
        const q = String(query || '').trim().toLowerCase();
        const mpList = App.cache.mpProd || [];
        const matched = mpList.filter(m => {
            if (!q) return true;
            return `${m.nama_mp || ''} ${m.kode_operator || ''}`.toLowerCase().includes(q);
        }).slice(0, 25);

        if (matched.length === 0) {
            dropdown.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400 italic">Tidak ada di database — nama yang diketik tetap bisa digunakan.</div>`;
        } else {
            dropdown.innerHTML = matched.map(m => {
                const displayVal = m.kode_operator ? `${m.nama_mp} (${m.kode_operator})` : (m.nama_mp || '');
                return `
                <button type="button"
                        onmousedown="event.preventDefault(); Views.Outgoing.selectOperator(${JSON.stringify(displayVal).replace(/"/g, '&quot;')})"
                        class="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-slate-800 truncate">${esc(m.nama_mp || '-')}</span>
                    ${m.kode_operator ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-mono text-[10px] shrink-0">${esc(m.kode_operator)}</span>` : ''}
                </button>
            `;
            }).join('');
        }
        dropdown.classList.remove('hidden');
    },

    selectOperator(nama) {
        const inp = document.getElementById('form-oqc-operator');
        const dropdown = document.getElementById('oqc-operator-suggest');
        if (inp) inp.value = nama || '';
        if (dropdown) dropdown.classList.add('hidden');
    },

    renderArrivals() {
        const cont = document.getElementById('oqc-arrivals-container');
        if (!cont) return;
        cont.innerHTML = this._arrivals.map((a, idx) => {
            const rowOut = (parseFloat(a.qty_box) || 0) * (parseFloat(a.qty_per_box) || 0);
            return `
            <div class="oqc-arrival-card border border-slate-200 rounded-xl p-2.5 bg-white space-y-2" data-idx="${idx}">
                <div class="flex items-center justify-between">
                    <span class="text-[11px] font-extrabold text-blue-700 uppercase">Kedatangan #${idx + 1}</span>
                    <div class="flex items-center gap-1.5">
                        <span class="oqc-arr-stamp text-[10px] font-mono font-bold text-slate-500">${esc(a.timestamp || '-')}</span>
                        ${this._arrivals.length > 1 ? `
                            <button type="button" onclick="Views.Outgoing.removeArrival(${idx})" class="text-red-400 hover:text-red-600 text-xs" title="Hapus Kedatangan">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        ` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-1.5">
                    <div>
                        <label class="text-[10px] font-bold text-slate-500 block">Qty Box</label>
                        <input type="number" step="any" class="oqc-arr-box w-full px-2 py-1 border rounded text-xs"
                               value="${esc(a.qty_box ?? '')}" placeholder="Box"
                               oninput="Views.Outgoing.onArrivalInput(${idx})">
                    </div>
                    <div>
                        <label class="text-[10px] font-bold text-slate-500 block">Part / Box</label>
                        <input type="number" step="any" class="oqc-arr-perbox w-full px-2 py-1 border rounded text-xs"
                               value="${esc(a.qty_per_box ?? '')}" placeholder="Pcs"
                               oninput="Views.Outgoing.onArrivalInput(${idx})">
                    </div>
                    <div>
                        <label class="text-[10px] font-bold text-slate-500 block">Sampling</label>
                        <input type="number" step="any" class="oqc-arr-smp w-full px-2 py-1 border rounded text-xs"
                               value="${esc(a.qty_sampling ?? '')}" placeholder="Sample"
                               oninput="Views.Outgoing.onArrivalInput(${idx})">
                    </div>
                </div>
                <div class="text-[10px] text-slate-500 flex justify-between border-t border-slate-100 pt-1">
                    <span>Output Kedatangan:</span>
                    <b class="oqc-arr-out text-blue-700 font-mono">${rowOut} pcs</b>
                </div>
            </div>
        `;}).join('');
        this.recalcArrivals();
    },

    addArrival() {
        this._arrivals = this.collectArrivals();
        this._arrivals.push({ qty_box: '', qty_per_box: '', qty_sampling: '', timestamp: '' });
        this.renderArrivals();
    },

    removeArrival(idx) {
        if (this._arrivals.length <= 1) return;
        this._arrivals = this.collectArrivals();
        this._arrivals.splice(idx, 1);
        this.renderArrivals();
    },

    onArrivalInput(idx) {
        const card = document.querySelector(`.oqc-arrival-card[data-idx="${idx}"]`);
        if (!card) return;
        const box = card.querySelector('.oqc-arr-box')?.value.trim() || '';
        const perBox = card.querySelector('.oqc-arr-perbox')?.value.trim() || '';
        const smp = card.querySelector('.oqc-arr-smp')?.value.trim() || '';
        const stampEl = card.querySelector('.oqc-arr-stamp');
        const outEl = card.querySelector('.oqc-arr-out');

        const rowOut = (parseFloat(box) || 0) * (parseFloat(perBox) || 0);
        if (outEl) outEl.innerText = `${rowOut} pcs`;

        if (!box && !perBox && !smp) {
            if (this._arrivals[idx]) this._arrivals[idx].timestamp = '';
            if (stampEl) stampEl.innerText = '-';
        } else if (stampEl && (!stampEl.innerText || stampEl.innerText === '-')) {
            const nowStr = new Date().toLocaleTimeString('id-ID');
            if (this._arrivals[idx]) this._arrivals[idx].timestamp = nowStr;
            stampEl.innerText = nowStr;
        }
        this.recalcArrivals();
    },

    collectArrivals() {
        const list = [];
        document.querySelectorAll('.oqc-arrival-card').forEach(card => {
            const box = card.querySelector('.oqc-arr-box')?.value.trim() || '';
            const perBox = card.querySelector('.oqc-arr-perbox')?.value.trim() || '';
            const smp = card.querySelector('.oqc-arr-smp')?.value.trim() || '';
            const ts = card.querySelector('.oqc-arr-stamp')?.innerText.trim() || '';
            list.push({
                qty_box: box === '' ? '' : parseFloat(box) || 0,
                qty_per_box: perBox === '' ? '' : parseFloat(perBox) || 0,
                qty_sampling: smp === '' ? '' : parseFloat(smp) || 0,
                timestamp: ts && ts !== '-' ? ts : ''
            });
        });
        return list.length > 0 ? list : this._arrivals;
    },

    recalcArrivals() {
        let totOut = 0;
        let totSmp = 0;
        document.querySelectorAll('.oqc-arrival-card').forEach(card => {
            const b = parseFloat(card.querySelector('.oqc-arr-box')?.value) || 0;
            const pb = parseFloat(card.querySelector('.oqc-arr-perbox')?.value) || 0;
            totOut += b * pb;
            totSmp += parseFloat(card.querySelector('.oqc-arr-smp')?.value) || 0;
        });
        const delivEl = document.getElementById('oqc-total-delivery');
        const smpEl = document.getElementById('oqc-total-sampling');
        if (delivEl) delivEl.innerText = totOut;
        if (smpEl) smpEl.innerText = totSmp;
    },

    addNgRow(jenisNg = '', qty = '') {
        const cont = document.getElementById('oqc-ng-container');
        if (!cont) return;
        const ngList = App.cache.jenisNg || [];
        const row = document.createElement('div');
        row.className = 'oqc-ng-row flex items-center gap-2';
        row.innerHTML = `
            <input type="text" list="oqc-ng-datalist" class="oqc-ng-sel flex-1 px-2.5 py-1.5 border rounded-lg text-xs"
                   value="${esc(jenisNg)}" placeholder="Ketik / pilih jenis NG...">
            <datalist id="oqc-ng-datalist">
                ${ngList.map(n => `<option value="${esc(n.nama_ng)}"></option>`).join('')}
            </datalist>
            <input type="number" step="any" class="oqc-ng-qty w-24 px-2.5 py-1.5 border rounded-lg text-xs text-center"
                   value="${esc(qty)}" placeholder="Qty">
            <button type="button" onclick="this.closest('.oqc-ng-row').remove()" class="text-red-500 hover:text-red-700 p-1">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        `;
        cont.appendChild(row);
    },

    async onPartSelected(partKode) {
        if (!partKode) {
            const cont = document.getElementById('oqc-ird-table-container');
            if (cont) cont.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Pilih Kode Part untuk memuat standar poin pemeriksaan Form-QC-03...</div>';
            return;
        }
        const pr = (App.cache.partsReguler || []).find(p => p.kode_part === partKode);
        const pe = (App.cache.partsExport || []).find(p => p.kode_part === partKode);
        const part = pr || pe;
        if (part) {
            const custSel = document.getElementById('form-oqc-cust');
            if (custSel && part.customer_id) custSel.value = part.customer_id;
        }
        await this.loadIrdPoints(part ? part.id : null, partKode);
    },

    async loadIrdPoints(partId, partKode, existingResults = null) {
        const container = document.getElementById('oqc-ird-table-container');
        const irdIdInput = document.getElementById('form-oqc-ird-id');
        if (!container) return;

        container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Memuat poin standar Form-QC-03...</div>';

        try {
            const oqcType = document.getElementById('form-oqc-type')?.value || 'reguler';
            const targetTipe = oqcType === 'export' ? 'Export' : 'Final';
            const res = await fetch(`api/ird.php?action=list&tipe_ird=${targetTipe}`);
            const json = await res.json();
            const items = json.data || [];

            let matched = null;
            if (partId) {
                matched = items.find(it => it.item_id == partId);
            }
            if (!matched && partKode) {
                matched = items.find(it => (it.reguler_kode_part && it.reguler_kode_part === partKode) || (it.kode_item && it.kode_item.includes(partKode)));
            }
            if (!matched && items.length > 0) {
                matched = items.find(it => it.product_name && it.product_name.toLowerCase().includes('fuel tank')) || items[0];
            }

            if (!matched) {
                container.innerHTML = '<div class="p-3 text-center text-slate-400 text-xs">Belum ada Master IRD Final yang terdaftar untuk part ini.</div>';
                if (irdIdInput) irdIdInput.value = '';
                return;
            }

            if (irdIdInput) irdIdInput.value = matched.id;
            const pts = matched.point_checks || [];
            const resultsMap = {};
            const isEditing = Array.isArray(existingResults) && existingResults.length > 0;
            if (isEditing) {
                existingResults.forEach(r => {
                    resultsMap[r.no + '_' + (r.item_checked || '') + '_' + (r.sub_idx !== undefined ? r.sub_idx : '0')] = r;
                    resultsMap[r.no + '_' + (r.item_checked || '')] = r;
                });
            }

            let rowsHtml = '';
            pts.forEach(p => {
                let subList = [];
                if (Array.isArray(p.standards) && p.standards.length > 0) {
                    subList = p.standards.map(s => typeof s === 'string' ? { standard: s } : s);
                } else if (p.standard) {
                    const lines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                    subList = lines.map(l => ({ standard: l }));
                }
                if (subList.length === 0) subList = [{ standard: '-' }];

                const rowSpan = subList.length;

                subList.forEach((stdObj, sIdx) => {
                    const stdText = stdObj.standard || '';
                    const rule = (typeof parseStandardRule === 'function') ? parseStandardRule(stdText) : { min: null, max: null, type: 'visual', badge: '' };
                    const minVal = stdObj.min !== undefined && stdObj.min !== null ? stdObj.min : rule.min;
                    const maxVal = stdObj.max !== undefined && stdObj.max !== null ? stdObj.max : rule.max;
                    const stdType = stdObj.type || rule.type || 'visual';

                    const existing = (resultsMap[p.no + '_' + (p.item_checked || '') + '_' + sIdx] ||
                                      resultsMap[p.no + '_' + (p.item_checked || '')] || {});
                    const smp = existing.samples || {};
                    const s1 = isEditing ? (smp.s1 ?? (Array.isArray(smp) ? smp[0] : '')) : '';
                    const s2 = isEditing ? (smp.s2 ?? (Array.isArray(smp) ? smp[1] : '')) : '';
                    const s3 = isEditing ? (smp.s3 ?? (Array.isArray(smp) ? smp[2] : '')) : '';
                    const s4 = isEditing ? (smp.s4 ?? (Array.isArray(smp) ? smp[3] : '')) : '';
                    const s5 = isEditing ? (smp.s5 ?? (Array.isArray(smp) ? smp[4] : '')) : '';
                    const jud = existing.judgment || 'O';

                    if (sIdx === 0) {
                        rowsHtml += `
                            <tr class="oqc-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode || '-')}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-target="${rule.target !== null && rule.target !== undefined ? rule.target : ''}"
                                data-stdtype="${stdType}">
                                <td rowspan="${rowSpan}" class="p-1.5 text-center font-bold text-slate-600 w-8 align-middle bg-white border-r border-slate-100">${p.no}</td>
                                <td rowspan="${rowSpan}" class="p-1.5 font-semibold text-slate-800 w-36 align-middle bg-white border-r border-slate-100">${esc(p.item_checked)}</td>
                                <td rowspan="${rowSpan}" class="p-1.5 text-slate-600 w-24 align-middle bg-white border-r border-slate-100">${esc(p.methode || '-')}</td>
                                <td class="p-1.5 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-blue-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s1 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s1)}" placeholder="S1" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s2 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s2)}" placeholder="S2" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s3 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s3)}" placeholder="S3" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s4 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s4)}" placeholder="S4" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s5 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s5)}" placeholder="S5" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-14 text-center">
                                    <select class="oqc-jud w-full px-1 py-1 border rounded text-xs font-black ${jud === 'X' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}">
                                        <option value="O" ${jud !== 'X' ? 'selected' : ''}>O</option>
                                        <option value="X" ${jud === 'X' ? 'selected' : ''}>X</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    } else {
                        rowsHtml += `
                            <tr class="oqc-ird-row border-b hover:bg-slate-50 text-xs"
                                data-no="${p.no}"
                                data-subidx="${sIdx}"
                                data-item="${esc(p.item_checked)}"
                                data-methode="${esc(p.methode || '-')}"
                                data-standard="${esc(stdText)}"
                                data-min="${minVal !== null && minVal !== undefined ? minVal : ''}"
                                data-max="${maxVal !== null && maxVal !== undefined ? maxVal : ''}"
                                data-target="${rule.target !== null && rule.target !== undefined ? rule.target : ''}"
                                data-stdtype="${stdType}">
                                <td class="p-1.5 text-slate-700 font-mono">
                                    <div>${esc(stdText)}</div>
                                    ${rule.badge && rule.type !== 'visual' ? `<span class="text-[10px] font-mono text-blue-600 font-bold">${rule.badge}</span>` : ''}
                                </td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s1 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s1)}" placeholder="S1" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s2 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s2)}" placeholder="S2" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s3 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s3)}" placeholder="S3" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s4 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s4)}" placeholder="S4" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-12"><input type="text" class="oqc-s5 w-full px-1 py-1 border rounded text-xs text-center font-mono" value="${esc(s5)}" placeholder="S5" oninput="Views.Outgoing.validateSampleInput(this)"></td>
                                <td class="p-1 w-14 text-center">
                                    <select class="oqc-jud w-full px-1 py-1 border rounded text-xs font-black ${jud === 'X' ? 'text-red-600 bg-red-50 border-red-300' : 'text-emerald-700 bg-emerald-50 border-emerald-300'}">
                                        <option value="O" ${jud !== 'X' ? 'selected' : ''}>O</option>
                                        <option value="X" ${jud === 'X' ? 'selected' : ''}>X</option>
                                    </select>
                                </td>
                            </tr>
                        `;
                    }
                });
            });

            container.innerHTML = `
                <div class="space-y-2">
                    <div class="flex items-center justify-between text-xs pb-1">
                        <span class="text-slate-600 font-semibold">Standard IRD: <b class="text-indigo-900">${esc(matched.product_name)}</b> (${esc(matched.form_code || 'Form-QC-03')})</span>
                    </div>
                    <div class="overflow-x-auto max-h-64 border rounded-lg">
                        <table class="w-full text-left text-xs">
                            <thead class="bg-slate-100 text-slate-700 font-bold border-b sticky top-0 bg-white">
                                <tr>
                                    <th class="p-1.5 text-center w-8">No</th>
                                    <th class="p-1.5 w-36">Inspection Item</th>
                                    <th class="p-1.5 w-24">Insp Equip</th>
                                    <th class="p-1.5">Standard</th>
                                    <th class="p-1 text-center w-12">1</th>
                                    <th class="p-1 text-center w-12">2</th>
                                    <th class="p-1 text-center w-12">3</th>
                                    <th class="p-1 text-center w-12">4</th>
                                    <th class="p-1 text-center w-12">5</th>
                                    <th class="p-1 text-center w-14">Judg</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100">
                                ${rowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

            if (isEditing) {
                document.querySelectorAll('.oqc-ird-row').forEach(row => {
                    const inp = row.querySelector('.oqc-s1');
                    if (inp && inp.value) Views.Outgoing.validateSampleInput(inp);
                });
            }
        } catch (e) {
            container.innerHTML = `<div class="p-3 text-center text-red-500 text-xs">Gagal memuat standar Form-QC-03: ${e.message}</div>`;
        }
    },

    validateSampleInput(input) {
        const row = input.closest('.oqc-ird-row');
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

        const samples = [
            row.querySelector('.oqc-s1')?.value.trim() || '',
            row.querySelector('.oqc-s2')?.value.trim() || '',
            row.querySelector('.oqc-s3')?.value.trim() || '',
            row.querySelector('.oqc-s4')?.value.trim() || '',
            row.querySelector('.oqc-s5')?.value.trim() || ''
        ];

        let rowHasNg = false;
        let anyFilled = false;
        samples.forEach(s => {
            if (s && s !== '-') {
                anyFilled = true;
                if (typeof evaluateMeasurement === 'function' && evaluateMeasurement(s, minVal, maxVal, stdType) === 'NG') {
                    rowHasNg = true;
                }
            }
        });

        const selJud = row.querySelector('.oqc-jud');
        if (selJud) {
            if (rowHasNg) {
                selJud.value = 'X';
                selJud.className = 'oqc-jud w-full px-1 py-1 border rounded text-xs font-black text-red-600 bg-red-50 border-red-300';
            } else if (anyFilled) {
                selJud.value = 'O';
                selJud.className = 'oqc-jud w-full px-1 py-1 border rounded text-xs font-black text-emerald-700 bg-emerald-50 border-emerald-300';
            }
        }

        let anyRowNg = false;
        document.querySelectorAll('.oqc-ird-row .oqc-jud').forEach(s => {
            if (s.value === 'X') anyRowNg = true;
        });
        const kepSel = document.getElementById('form-oqc-keputusan');
        if (kepSel) {
            kepSel.value = anyRowNg ? 'Reject' : 'OK';
            kepSel.className = anyRowNg
                ? 'w-full px-3 py-2 border border-red-500 rounded-lg text-sm mt-1 font-bold text-red-600 bg-red-50'
                : 'w-full px-3 py-2 border border-emerald-500 rounded-lg text-sm mt-1 font-bold text-emerald-700 bg-emerald-50';
        }
    },

    setAllIrdOqcOk() {
        document.querySelectorAll('.oqc-ird-row').forEach(row => {
            const minStr = row.dataset.min;
            const maxStr = row.dataset.max;
            const stdType = row.dataset.stdtype || 'visual';
            const target = row.dataset.target || '';
            const minVal = minStr !== '' && minStr !== undefined ? parseFloat(minStr) : null;
            const maxVal = maxStr !== '' && maxStr !== undefined ? parseFloat(maxStr) : null;

            ['.oqc-s1', '.oqc-s2', '.oqc-s3', '.oqc-s4', '.oqc-s5'].forEach(cls => {
                const inp = row.querySelector(cls);
                if (inp && (!inp.value || inp.value === '-')) {
                    if (stdType !== 'visual' && target) {
                        inp.value = target;
                    } else if (stdType !== 'visual' && minVal !== null && maxVal !== null) {
                        inp.value = String(Math.round(((minVal + maxVal) / 2) * 100) / 100);
                    } else {
                        inp.value = 'OK';
                    }
                    Views.Outgoing.validateSampleInput(inp);
                }
            });
            const jud = row.querySelector('.oqc-jud');
            if (jud) {
                jud.value = 'O';
                jud.className = 'oqc-jud w-full px-1 py-1 border rounded text-xs font-black text-emerald-700 bg-emerald-50 border-emerald-300';
            }
        });
    },

    previewIrdOqcSheet() {
        const irdId = document.getElementById('form-oqc-ird-id')?.value;
        const partKode = document.getElementById('form-oqc-part')?.value;
        if (irdId) {
            Views.IRD.openSheetModal(irdId);
        } else if (partKode) {
            Swal.fire('Info', 'Master IRD Final belum terdaftar untuk part ini.', 'info');
        } else {
            Swal.fire('Info', 'Pilih kode part terlebih dahulu untuk melihat lembar IRD.', 'info');
        }
    }
};

// =========================================================================
// 14. DAFTAR REJECT HARIAN VIEW
// =========================================================================
Views.RejectHarian = {
    async render(container) {
        const canEdit = App.canEdit() || App.user.role.toLowerCase().includes('qc');
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-ban text-red-600"></i> Daftar Reject Harian
                        </h1>
                        <p class="text-sm text-slate-500">Catatan part reject harian, penyebab, disposisi / penanganan, dan PIC terkait.</p>
                    </div>
                    ${canEdit ? `
                        <button onclick="Views.RejectHarian.openModal()" class="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                            <i class="fa-solid fa-plus"></i> Input Reject Harian
                        </button>
                    ` : ''}
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5">Tanggal</th>
                                    <th class="px-4 py-3.5">Customer</th>
                                    <th class="px-4 py-3.5">Kode Part</th>
                                    <th class="px-4 py-3.5">Qty Reject</th>
                                    <th class="px-4 py-3.5">Jenis NG</th>
                                    <th class="px-4 py-3.5">Penyebab</th>
                                    <th class="px-4 py-3.5">Penanganan</th>
                                    <th class="px-4 py-3.5">Status</th>
                                </tr>
                            </thead>
                            <tbody id="rej-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat reject harian...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const res = await fetch('api/reject_harian.php?action=list');
        const data = await res.json();
        const tbody = document.getElementById('rej-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-6 text-slate-400">Belum ada catatan reject harian.</td></tr>`;
            return;
        }

        tbody.innerHTML = data.data.map(r => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 text-xs text-slate-600 font-semibold">${formatDate(r.tanggal)}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800">${esc(r.nama_customer || '-')}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-700">${esc(r.kode_part)}</td>
                <td class="px-4 py-3.5 font-extrabold text-red-600">${r.qty_reject} pcs</td>
                <td class="px-4 py-3.5"><span class="px-2 py-0.5 rounded text-xs font-semibold bg-red-50 text-red-700">${esc(r.jenis_ng)}</span></td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(r.penyebab || '-')}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(r.penanganan || '-')}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${r.status === 'Open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${esc(r.status)}</span>
                </td>
            </tr>
        `).join('');
    },

    openModal() {
        const customers = App.cache.customers;
        const parts = App.cache.partsReguler;
        const jenisNg = App.cache.jenisNg;

        Swal.fire({
            title: 'Input Reject Harian',
            width: '650px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Customer <span class="text-red-500">*</span></label>
                            <select id="form-rej-cust" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all">
                                <option value="">-- Pilih Customer --</option>
                                ${customers.map(c => `<option value="${c.id}">${esc(c.nama_customer)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kode Part <span class="text-red-500">*</span></label>
                            <select id="form-rej-part" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all">
                                <option value="">-- Pilih Part --</option>
                                ${parts.map(p => `<option value="${esc(p.kode_part)}">${esc(p.kode_part)}</option>`).join('')}
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Qty Reject (pcs)</label>
                            <input id="form-rej-qty" type="number" step="any" placeholder="0" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Jenis NG</label>
                            <select id="form-rej-ng" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all">
                                ${jenisNg.map(n => `<option value="${esc(n.nama_ng)}">${esc(n.nama_ng)}</option>`).join('')}
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Penyebab</label>
                            <input id="form-rej-sebab" type="text" placeholder="Akar masalah defect" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Penanganan / Disposisi</label>
                            <input id="form-rej-tangan" type="text" placeholder="Scrap / rework" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Reject',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#dc2626',
            willClose: () => {
                if (typeof Views.IPQCProses._saveDraft === 'function') {
                    Views.IPQCProses._saveDraft();
                }
            },
            preConfirm: () => {
                const customer_id = document.getElementById('form-rej-cust').value;
                const kode_part = document.getElementById('form-rej-part').value;
                const qty_reject = parseFloat(document.getElementById('form-rej-qty').value) || 0;
                const jenis_ng = document.getElementById('form-rej-ng').value;
                const penyebab = document.getElementById('form-rej-sebab').value.trim();
                const penanganan = document.getElementById('form-rej-tangan').value.trim();

                if (!customer_id || !kode_part) {
                    Swal.showValidationMessage('Customer dan Kode Part wajib dipilih!');
                    return false;
                }
                return { customer_id, kode_part, qty_reject, jenis_ng, penyebab, penanganan, status: 'Open' };
            }
        }).then(async (res) => {
            if (res.isConfirmed) {
                const submitBtn = Swal.getConfirmButton();
                await App.safeSubmit(submitBtn, async () => {
                    const r = await fetch('api/reject_harian.php?action=save', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(res.value)
                    });
                    const d = await r.json();
                    if (d.success) {
                        Swal.fire('Tersimpan', d.message, 'success');
                        await Views.RejectHarian.loadTable();
                    }
                });
            }
        });
    }
};

// =========================================================================
// 15. DAFTAR KELUHAN PELANGGAN VIEW
// =========================================================================
Views.KeluhanPelanggan = {
    async render(container) {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-headset text-purple-600"></i> Daftar Keluhan Pelanggan
                        </h1>
                        <p class="text-sm text-slate-500">Pencatatan komplain customer, investigasi QC, penanganan containment, dan tindak lanjut.</p>
                    </div>
                    ${canEdit ? `
                        <button onclick="Views.KeluhanPelanggan.openModal()" class="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                            <i class="fa-solid fa-plus"></i> Input Keluhan Pelanggan
                        </button>
                    ` : ''}
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5">Tanggal</th>
                                <th class="px-4 py-3.5">Customer</th>
                                <th class="px-4 py-3.5">Kode Part</th>
                                <th class="px-4 py-3.5">Uraian Keluhan</th>
                                <th class="px-4 py-3.5">Qty Komplain</th>
                                <th class="px-4 py-3.5">Status</th>
                            </tr>
                        </thead>
                        <tbody id="kp-table-body" class="divide-y divide-slate-100 text-slate-700">
                            <tr><td colspan="6" class="text-center p-6 text-slate-400">Memuat data keluhan...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const res = await fetch('api/keluhan_pelanggan.php?action=list');
        const data = await res.json();
        const tbody = document.getElementById('kp-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center p-6 text-slate-400">Belum ada keluhan pelanggan.</td></tr>`;
            return;
        }

        tbody.innerHTML = data.data.map(k => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 text-xs text-slate-600 font-semibold">${formatDate(k.tanggal)}</td>
                <td class="px-4 py-3.5 font-bold text-slate-800">${esc(k.nama_customer || '-')}</td>
                <td class="px-4 py-3.5 font-mono text-xs text-slate-700">${esc(k.kode_part)}</td>
                <td class="px-4 py-3.5 font-medium text-slate-800">${esc(k.uraian)}</td>
                <td class="px-4 py-3.5 font-bold text-red-600">${k.qty_komplain} pcs</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${k.status === 'Open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${esc(k.status)}</span>
                </td>
            </tr>
        `).join('');
    },

    openModal() {
        const customers = App.cache.customers;
        const parts = App.cache.partsReguler;

        Swal.fire({
            title: 'Input Keluhan Pelanggan',
            width: '650px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Customer <span class="text-red-500">*</span></label>
                            <select id="form-kp-cust" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all">
                                <option value="">-- Pilih Customer --</option>
                                ${customers.map(c => `<option value="${c.id}">${esc(c.nama_customer)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Kode Part <span class="text-red-500">*</span></label>
                            <select id="form-kp-part" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all">
                                <option value="">-- Pilih Part --</option>
                                ${parts.map(p => `<option value="${esc(p.kode_part)}">${esc(p.kode_part)}</option>`).join('')}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Uraian Keluhan <span class="text-red-500">*</span></label>
                        <textarea id="form-kp-uraian" rows="2" placeholder="Uraian masalah yang dilaporkan customer..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all bg-white placeholder:text-slate-400"></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Qty Komplain</label>
                            <input id="form-kp-qty" type="number" step="any" placeholder="0" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">PIC</label>
                            <input id="form-kp-pic" type="text" value="${App.user.nama_mp}" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Keluhan',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#9333ea',
            willClose: () => {
                if (typeof Views.IPQCProses._saveDraft === 'function') {
                    Views.IPQCProses._saveDraft();
                }
            },
            preConfirm: () => {
                const customer_id = document.getElementById('form-kp-cust').value;
                const kode_part = document.getElementById('form-kp-part').value;
                const uraian = document.getElementById('form-kp-uraian').value.trim();
                const qty_komplain = parseFloat(document.getElementById('form-kp-qty').value) || 0;
                const pic = document.getElementById('form-kp-pic').value.trim();

                if (!customer_id || !kode_part || !uraian) {
                    Swal.showValidationMessage('Customer, Part, dan Uraian wajib diisi!');
                    return false;
                }
                return { customer_id, kode_part, uraian, qty_komplain, pic, status: 'Open' };
            }
        }).then(async (res) => {
            if (res.isConfirmed) {
                const submitBtn = Swal.getConfirmButton();
                await App.safeSubmit(submitBtn, async () => {
                    const r = await fetch('api/keluhan_pelanggan.php?action=save', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(res.value)
                    });
                    const d = await r.json();
                    if (d.success) {
                        Swal.fire('Tersimpan', d.message, 'success');
                        await Views.KeluhanPelanggan.loadTable();
                    }
                });
            }
        });
    }
};

// =========================================================================
// 16. CORRECTIVE & PREVENTIVE ACTION (CAPA) VIEW
// =========================================================================
Views.CAPA = {
    async render(container, modeTitle = 'Corrective Action') {
        const canEdit = App.canEdit();
        container.innerHTML = `
            <div class="space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-shield-halved text-blue-600"></i> ${modeTitle} (CAPA)
                        </h1>
                        <p class="text-sm text-slate-500">Dokumentasi analisis akar masalah (5 Why), tindakan korektif, dan tindakan pencegahan.</p>
                    </div>
                    ${canEdit ? `
                        <button onclick="Views.CAPA.openModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2">
                            <i class="fa-solid fa-plus"></i> Buat CAPA Baru
                        </button>
                    ` : ''}
                </div>

                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5">No. CAPA</th>
                                <th class="px-4 py-3.5">Tanggal</th>
                                <th class="px-4 py-3.5">Sumber</th>
                                <th class="px-4 py-3.5">Deskripsi Masalah</th>
                                <th class="px-4 py-3.5">Corrective Action</th>
                                <th class="px-4 py-3.5">Preventive Action</th>
                                <th class="px-4 py-3.5">PIC</th>
                                <th class="px-4 py-3.5">Status</th>
                            </tr>
                        </thead>
                        <tbody id="capa-table-body" class="divide-y divide-slate-100 text-slate-700">
                            <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat data CAPA...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        await this.loadTable();
    },

    async loadTable() {
        const res = await fetch('api/capa.php?action=list');
        const data = await res.json();
        const tbody = document.getElementById('capa-table-body');
        if (!tbody) return;

        if (!data.success || !data.data.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-6 text-slate-400">Belum ada data CAPA.</td></tr>`;
            return;
        }

        tbody.innerHTML = data.data.map(c => `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3.5 font-mono text-xs font-bold text-blue-700">${esc(c.no_capa)}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${formatDate(c.tanggal)}</td>
                <td class="px-4 py-3.5 text-xs font-semibold text-slate-700"><span class="px-2 py-0.5 rounded bg-slate-100">${esc(c.sumber)}</span></td>
                <td class="px-4 py-3.5 font-semibold text-slate-800">${esc(c.deskripsi)}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(c.corrective_action || '-')}</td>
                <td class="px-4 py-3.5 text-xs text-slate-600">${esc(c.preventive_action || '-')}</td>
                <td class="px-4 py-3.5 text-xs font-medium text-slate-700">${esc(c.pic)}</td>
                <td class="px-4 py-3.5">
                    <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${c.status === 'Open' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${esc(c.status)}</span>
                </td>
            </tr>
        `).join('');
    },

    async openModal() {
        const nextRes = await fetch('api/capa.php?action=get_next_no').then(r => r.json());
        const nextNo = nextRes.no_capa || 'CAPA-2026-001';

        Swal.fire({
            title: 'Buat CAPA Baru',
            width: '700px',
            html: `
                <div class="text-left space-y-3.5">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">No. CAPA (Otomatis)</label>
                            <input id="form-capa-no" type="text" readonly value="${nextNo}" class="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-300 rounded-xl text-sm font-mono font-bold text-blue-700">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Sumber Masalah</label>
                            <select id="form-capa-sumber" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all">
                                <option value="IPQC">IPQC Proses / Assy</option>
                                <option value="Incoming">Incoming QC</option>
                                <option value="Outgoing">Outgoing (OQC)</option>
                                <option value="Customer Claim">Customer Claim</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Deskripsi Masalah <span class="text-red-500">*</span></label>
                        <textarea id="form-capa-desk" rows="2" placeholder="Uraikan problem yang terjadi..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400"></textarea>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Root Cause Analysis (5 Why / Akar Masalah)</label>
                        <textarea id="form-capa-root" rows="2" placeholder="Analisis kenapa masalah terjadi..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400"></textarea>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Corrective Action (Tindakan Perbaikan) <span class="text-red-500">*</span></label>
                        <textarea id="form-capa-corr" rows="2" placeholder="Tindakan koreksi langsung..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400"></textarea>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Preventive Action (Tindakan Pencegahan) <span class="text-red-500">*</span></label>
                        <textarea id="form-capa-prev" rows="2" placeholder="Pencegahan agar masalah tidak terulang..." class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400"></textarea>
                    </div>

                    <div class="grid grid-cols-2 gap-3.5">
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">PIC</label>
                            <input id="form-capa-pic" type="text" value="${App.user.nama_mp}" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Target Selesai</label>
                            <input id="form-capa-target" type="date" class="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white">
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan CAPA',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            willClose: () => {
                if (typeof Views.IPQCProses._saveDraft === 'function') {
                    Views.IPQCProses._saveDraft();
                }
            },
            preConfirm: () => {
                const no_capa = document.getElementById('form-capa-no').value;
                const sumber = document.getElementById('form-capa-sumber').value;
                const deskripsi = document.getElementById('form-capa-desk').value.trim();
                const root_cause = document.getElementById('form-capa-root').value.trim();
                const corrective_action = document.getElementById('form-capa-corr').value.trim();
                const preventive_action = document.getElementById('form-capa-prev').value.trim();
                const pic = document.getElementById('form-capa-pic').value.trim();
                const target_selesai = document.getElementById('form-capa-target').value;

                if (!deskripsi) {
                    Swal.showValidationMessage('Deskripsi masalah wajib diisi!');
                    return false;
                }
                return { no_capa, sumber, deskripsi, root_cause, corrective_action, preventive_action, pic, target_selesai, status: 'Open' };
            }
        }).then(async (res) => {
            if (res.isConfirmed) {
                const submitBtn = Swal.getConfirmButton();
                await App.safeSubmit(submitBtn, async () => {
                    const r = await fetch('api/capa.php?action=save', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(res.value)
                    });
                    const d = await r.json();
                    if (d.success) {
                        Swal.fire('Tersimpan', d.message, 'success');
                        await Views.CAPA.loadTable();
                    }
                });
            }
        });
    }
};

