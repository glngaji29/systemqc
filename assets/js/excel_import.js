/**
 * assets/js/excel_import.js - Universal Mass Upload (Excel/CSV) & Export Manager for QC Databases
 */

const ExcelManager = {
    // Schema definitions for each database
    schemas: {
        db_consumable: {
            title: 'Database Consumable',
            apiEndpoint: 'api/consumable.php?action=import_batch',
            exportEndpoint: 'api/consumable.php?action=list',
            filename: 'template_consumable',
            headers: ['Item', 'Merk', 'Type', 'UoM', 'Harga'],
            samples: [
                ['Sarung Tangan', 'Ansell', 'Consumable', 'Pcs', 25000],
                ['Kertas A4', 'Sinar Dunia', 'ATK', 'Rim', 55000],
                ['Digital Caliper', 'Mitutoyo', 'Alat Ukur', 'Unit', 1500000]
            ],
            refreshCallback: async () => {
                await Views.Consumable.loadTable();
                await App.loadReferenceData();
            }
        },
        db_customer: {
            title: 'Database Customer',
            apiEndpoint: 'api/customer.php?action=import_batch',
            exportEndpoint: 'api/customer.php?action=list',
            filename: 'template_customer',
            headers: ['Nama Customer'],
            samples: [
                ['PT Astra Honda Motor'],
                ['PT Yamaha Indonesia Motor Mfg'],
                ['PT Suzuki Indomobil Motor']
            ],
            refreshCallback: async () => {
                await Views.Customer.loadTable();
                await App.loadReferenceData();
            }
        },
        db_supplier: {
            title: 'Database Supplier',
            apiEndpoint: 'api/supplier.php?action=import_batch',
            exportEndpoint: 'api/supplier.php?action=list',
            filename: 'template_supplier',
            headers: ['Nama Supplier', 'Kategori'],
            samples: [
                ['PT Toray Plastics Indonesia', 'Material'],
                ['PT Asahi Denso Indonesia', 'Subpart'],
                ['PT Sumitomo Wiring Systems', 'Part']
            ],
            refreshCallback: async () => {
                await Views.Supplier.loadTable();
                await App.loadReferenceData();
            }
        },
        db_jenis_ng: {
            title: 'Database Jenis NG (Defect)',
            apiEndpoint: 'api/jenis_ng.php?action=import_batch',
            exportEndpoint: 'api/jenis_ng.php?action=list',
            filename: 'template_jenis_ng',
            headers: ['Nama Jenis NG'],
            samples: [
                ['Short mold'],
                ['Sink mark'],
                ['Silver'],
                ['Flashing / burry'],
                ['Bending / deformasi']
            ],
            refreshCallback: async () => {
                await Views.JenisNG.loadTable();
                await App.loadReferenceData();
            }
        },
        db_mp_prod: {
            title: 'Database Manpower Produksi',
            apiEndpoint: 'api/manpower_prod.php?action=import_batch',
            exportEndpoint: 'api/manpower_prod.php?action=list',
            filename: 'template_manpower_produksi',
            headers: ['Nama MP', 'Kode Operator', 'Role'],
            samples: [
                ['Budi Santoso', 'OP-INJ-01', 'injection'],
                ['Siti Aminah', 'OP-INJ-02', 'injection'],
                ['Agus Sutrisno', 'OP-ASY-01', 'assy']
            ],
            refreshCallback: async () => {
                await Views.ManpowerProd.loadTable();
                await App.loadReferenceData();
            }
        },
        db_incoming: {
            title: 'Database Item Incoming',
            apiEndpoint: 'api/incoming.php?action=items_import_batch',
            exportEndpoint: 'api/incoming.php?action=items_list',
            filename: 'template_item_incoming',
            headers: ['Nama Item', 'Nomor Item', 'Type Item', 'Kategori', 'Supplier'],
            samples: [
                ['Resin PP Impact Block', 'RM-PP-7032', 'Pellet Plastic', 'Material', 'PT Toray Plastics Indonesia'],
                ['Collar Bushing Steel', 'SP-BSH-12', 'Hardware', 'Subpart', 'PT Asahi Denso Indonesia'],
                ['Wiring Harness Cable', 'PT-WH-AHM01', 'Finished Part', 'Part', 'PT Sumitomo Wiring Systems']
            ],
            refreshCallback: async () => {
                await Views.IncomingItems.loadItemsTable();
                await App.loadReferenceData();
            }
        },
        db_part_reguler: {
            title: 'Database Part Reguler',
            apiEndpoint: 'api/part_reguler.php?action=import_batch',
            exportEndpoint: 'api/part_reguler.php?action=list',
            filename: 'template_part_reguler',
            headers: ['Nama Part', 'Nomor Part', 'Kode Mold', 'Type', 'Customer', 'Status Pengecekan'],
            samples: [
                ['COVER HANDLE UPPER', '53205-K59-A100', 'MLD-CH-01', 'PLASTIC INJECTION', 'PT Astra Honda Motor', 'Aktif'],
                ['COVER HANDLE LOWER', '53206-K59-A100', 'MLD-CH-02', 'PLASTIC INJECTION', 'PT Astra Honda Motor', 'Aktif'],
                ['BODY SIDE COVER LH', '83550-B63-000', 'MLD-BSC-01', 'PLASTIC INJECTION', 'PT Yamaha Indonesia Motor Mfg', 'Aktif']
            ],
            refreshCallback: async () => {
                await Views.PartReguler.loadTable();
                await App.loadReferenceData();
            }
        },
        db_part_export: {
            title: 'Database Part Export',
            apiEndpoint: 'api/part_export.php?action=import_batch',
            exportEndpoint: 'api/part_export.php?action=list',
            filename: 'template_part_export',
            headers: ['Nama Part', 'Nomor Part', 'Type', 'Kategori', 'Status Pengecekan'],
            samples: [
                ['FRONT FENDER EXPORT EDITION', '61100-K81-N00ZA', 'INJECTION', 'BODY PARTS', 'Aktif'],
                ['TAIL LIGHT LENS EXPORT', '33702-K59-EXP1', 'OPTICAL ACRYLIC', 'LIGHTING', 'Aktif']
            ],
            refreshCallback: async () => {
                await Views.PartExport.loadTable();
                await App.loadReferenceData();
            }
        },
        db_mp_qc: {
            title: 'Database Manpower QC',
            apiEndpoint: 'api/manpower_qc.php?action=import_batch',
            exportEndpoint: 'api/manpower_qc.php?action=list',
            filename: 'template_manpower_qc',
            headers: ['Nama MP', 'Username', 'Password', 'Role', 'Stamp', 'Line MC', 'Line Assy'],
            samples: [
                ['Budi Santoso', 'budi_qc', 'qc123', 'IPQC', 'QC-02', 'MC 01, MC 02, MC 03, MC 04', 'Meja Assy 01, Meja Assy 02'],
                ['Siti Rahma', 'siti_qc', 'qc123', 'Incoming QC', 'INC-02', '', ''],
                ['Hendra Kusuma', 'hendra_ldr', 'leader123', 'Leader QC', 'LDR-02', 'ALL', 'ALL']
            ],
            refreshCallback: async () => {
                await Views.ManpowerQC.loadTable();
                await App.loadReferenceData();
            }
        }
    },

    // Download formatted Excel Template (.xlsx or .csv)
    downloadTemplate(dbKey) {
        const schema = this.schemas[dbKey];
        if (!schema) return;

        const data = [schema.headers, ...schema.samples];

        if (window.XLSX) {
            // Generate real XLSX with SheetJS
            const ws = XLSX.utils.aoa_to_sheet(data);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Template");
            XLSX.writeFile(wb, `${schema.filename}.xlsx`);
        } else {
            // Fallback CSV download
            const csvContent = "data:text/csv;charset=utf-8," + data.map(e => e.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `${schema.filename}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    },

    // Export current database to Excel (.xlsx or .csv)
    async exportData(dbKey) {
        const schema = this.schemas[dbKey];
        if (!schema) return;

        Swal.fire({
            title: 'Mengekspor Data...',
            text: 'Sedang menyiapkan data Excel',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        try {
            const res = await fetch(schema.exportEndpoint);
            const json = await res.json();
            const rows = json.data || [];

            if (rows.length === 0) {
                Swal.fire('Info', 'Tidak ada data untuk diekspor.', 'info');
                return;
            }

            // Map data into schema format
            const exportRows = rows.map(r => {
                const rowObj = {};
                schema.headers.forEach(h => {
                    const hKey = h.toLowerCase().replace(/ /g, '_');
                    rowObj[h] = r[hKey] || r[h] || r.nama || r.kode || '';
                    if (h === 'Line MC' && Array.isArray(r.line_mc)) rowObj[h] = r.line_mc.join(', ');
                    if (h === 'Line Assy' && Array.isArray(r.line_assy)) rowObj[h] = r.line_assy.join(', ');
                });
                return rowObj;
            });

            if (window.XLSX) {
                const ws = XLSX.utils.json_to_sheet(exportRows);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, "Data");
                XLSX.writeFile(wb, `export_${schema.filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
                Swal.fire('Berhasil', 'File Excel berhasil diekspor!', 'success');
            } else {
                // CSV export
                const csvHeader = schema.headers.join(',');
                const csvBody = exportRows.map(r => schema.headers.map(h => `"${String(r[h] || '').replace(/"/g, '""')}"`).join(',')).join('\n');
                const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(csvHeader + '\n' + csvBody);
                const link = document.createElement("a");
                link.setAttribute("href", csvContent);
                link.setAttribute("download", `export_${schema.filename}_${new Date().toISOString().slice(0, 10)}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                Swal.fire('Berhasil', 'File CSV berhasil diekspor!', 'success');
            }
        } catch (e) {
            Swal.fire('Gagal', 'Terjadi kesalahan saat mengekspor: ' + e.message, 'error');
        }
    },

    // Open Mass Upload Modal
    openImportModal(dbKey) {
        const schema = this.schemas[dbKey];
        if (!schema) return;

        Swal.fire({
            title: `Mass Upload Excel: ${schema.title}`,
            width: '780px',
            html: `
                <div class="text-left space-y-4 max-h-[75vh] overflow-y-auto px-1">
                    <!-- Instruction Box -->
                    <div class="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-900 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="font-extrabold text-sm flex items-center gap-1.5">
                                <i class="fa-solid fa-file-excel text-emerald-600 text-base"></i> Petunjuk Import Excel / CSV
                            </span>
                            <button type="button" onclick="ExcelManager.downloadTemplate('${dbKey}')" 
                                    class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow-xs flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-download"></i> Download Template Excel
                            </button>
                        </div>
                        <p class="leading-relaxed text-slate-600">
                            Gunakan file Excel (.xlsx / .xls) atau CSV (.csv). Pastikan baris pertama berisi nama kolom berikut:
                        </p>
                        <div class="flex flex-wrap gap-1.5">
                            ${schema.headers.map(h => `<span class="px-2 py-0.5 bg-white border border-blue-300 rounded font-mono font-bold text-[11px] text-blue-800">${h}</span>`).join('')}
                        </div>
                    </div>

                    <!-- File Picker Area -->
                    <div class="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50 hover:bg-blue-50/50 transition-all"
                         onclick="document.getElementById('excel-file-input').click()">
                        <i class="fa-solid fa-cloud-arrow-up text-4xl text-blue-500 mb-2"></i>
                        <h4 class="font-bold text-sm text-slate-800">Klik di sini atau Drag & Drop file Excel/CSV</h4>
                        <p class="text-xs text-slate-500 mt-1">Mendukung format .xlsx, .xls, .csv (Maksimal 5.000 baris)</p>
                        <input type="file" id="excel-file-input" accept=".xlsx, .xls, .csv" class="hidden" onchange="ExcelManager.handleFileSelect(event, '${dbKey}')">
                    </div>

                    <!-- Preview Container -->
                    <div id="excel-preview-container" class="hidden space-y-2">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center gap-2">
                                <span class="font-bold text-xs uppercase text-slate-700">Pratinjau Data:</span>
                                <span id="excel-row-count-badge" class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">0 Baris Terbaca</span>
                            </div>
                            <span class="text-[11px] text-slate-400">Menampilkan maksimal 10 baris pertama</span>
                        </div>
                        <div class="border rounded-xl overflow-x-auto max-h-48 bg-white shadow-xs">
                            <table class="w-full text-left text-xs">
                                <thead id="excel-preview-head" class="bg-slate-100 text-slate-600 font-bold border-b sticky top-0"></thead>
                                <tbody id="excel-preview-body" class="divide-y text-slate-700"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-upload mr-1"></i> Mulai Import Data',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                ExcelManager.parsedRows = null;
            },

            preConfirm: () => {
                if (!ExcelManager.parsedRows || ExcelManager.parsedRows.length === 0) {
                    Swal.showValidationMessage(
                        'Silakan pilih file Excel/CSV yang memiliki data!'
                    );
                    return false;
                }

                const rows = ExcelManager.parsedRows;

                // Batas maksimal import
                if (rows.length > 5000) {
                    Swal.showValidationMessage(
                        'Maksimal 5.000 baris dalam satu kali import!'
                    );
                    return false;
                }

                // Validasi nama kolom Excel
                const expected = schema.headers.map(h =>
                    h.trim().toLowerCase()
                );

                const actual = Object.keys(rows[0]).map(h =>
                    h.trim().toLowerCase()
                );

                const missing = expected.filter(h =>
                    !actual.includes(h)
                );

                const extra = actual.filter(h =>
                    !expected.includes(h)
                );

                if (missing.length > 0 || extra.length > 0) {
                    let message = 'Format Excel tidak sesuai template.';

                    if (missing.length > 0) {
                        message += '\nKolom kurang: ' + missing.join(', ');
                    }

                    if (extra.length > 0) {
                        message += '\nKolom tidak dikenal: ' + extra.join(', ');
                    }

                    Swal.showValidationMessage(message);
                    return false;
                }

                // Validasi semua baris memiliki struktur kolom yang sama
                for (let i = 0; i < rows.length; i++) {
                    const rowHeaders = Object.keys(rows[i]).map(h =>
                        h.trim().toLowerCase()
                    );

                    const invalid = expected.some(h =>
                        !rowHeaders.includes(h)
                    );

                    if (invalid) {
                        Swal.showValidationMessage(
                            `Struktur kolom tidak sesuai pada baris Excel ${i + 2}.`
                        );
                        return false;
                    }
                }

                return rows;
            }
        })
            .then(async (result) => {
                if (!result.isConfirmed) return;

                // Tampilkan indikator proses import
                Swal.fire({
                    title: 'Sedang Mengimpor Data...',
                    text: 'Mohon tunggu, data sedang disimpan ke database.',
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    didOpen: () => Swal.showLoading()
                });

                try {
                    const res = await fetch(schema.apiEndpoint, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            rows: result.value
                        })
                    });

                    const data = await res.json();

                    if (!res.ok || !data.success) {
                        throw new Error(data.message || 'Import gagal diproses.');
                    }

                    // Refresh tabel setelah import berhasil
                    if (schema.refreshCallback) {
                        await schema.refreshCallback();
                    }

                    // Notifikasi berhasil
                    await Swal.fire({
                        icon: 'success',
                        title: 'Import Berhasil!',
                        text: data.message,
                        confirmButtonColor: '#2563eb'
                    });

                } catch (err) {
                    console.error('Import Error:', err);

                    // Notifikasi gagal
                    Swal.fire({
                        icon: 'error',
                        title: 'Gagal Import',
                        text: err.message || 'Terjadi kesalahan saat mengimpor data.',
                        confirmButtonColor: '#ef4444'
                    });
                }
            });

    },

    // Handle File Select & Client-side Parse
    handleFileSelect(event, dbKey) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        const ext = file.name.split('.').pop().toLowerCase();

        if (ext === 'csv') {
            reader.onload = (e) => {
                const text = e.target.result;
                const rows = this.parseCSV(text);
                this.displayPreview(rows);
            };
            reader.readAsText(file);
        } else {
            // Excel (.xlsx, .xls)
            if (!window.XLSX) {
                Swal.fire('Pustaka Excel Sedang Dimuat', 'Jika membuka tanpa koneksi internet, Anda dapat mengupload file berformat .csv', 'warning');
                return;
            }
            reader.onload = (e) => {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const jsonRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
                this.displayPreview(jsonRows);
            };
            reader.readAsArrayBuffer(file);
        }
    },

    // Native CSV Parser fallback
    parseCSV(text) {
        const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
        if (lines.length < 2) return [];

        const headers = this.parseCSVLine(lines[0]);
        const result = [];

        for (let i = 1; i < lines.length; i++) {
            const values = this.parseCSVLine(lines[i]);
            if (values.length === 0) continue;
            const obj = {};
            headers.forEach((h, idx) => {
                obj[h.trim()] = values[idx] ? values[idx].trim() : '';
            });
            result.push(obj);
        }
        return result;
    },

    parseCSVLine(line) {
        const result = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                result.push(cur);
                cur = '';
            } else {
                cur += char;
            }
        }
        result.push(cur);
        return result;
    },

    // Display Preview Table in Modal
    displayPreview(rows) {
        if (!rows || rows.length === 0) {
            Swal.showValidationMessage('File tidak memiliki baris data!');
            return;
        }

        this.parsedRows = rows;
        const container = document.getElementById('excel-preview-container');
        const badge = document.getElementById('excel-row-count-badge');
        const thead = document.getElementById('excel-preview-head');
        const tbody = document.getElementById('excel-preview-body');

        if (!container || !thead || !tbody) return;

        badge.innerText = `${rows.length} Baris Terbaca`;
        container.classList.remove('hidden');

        // Headers from first row
        const headers = Object.keys(rows[0]);
        thead.innerHTML = `<tr>${headers.map(h => `<th class="px-3 py-2 whitespace-nowrap">${esc(h)}</th>`).join('')}</tr>`;

        // Render first 10 preview rows
        const previewLimit = rows.slice(0, 10);
        tbody.innerHTML = previewLimit.map(r => `
            <tr class="hover:bg-slate-50">
                ${headers.map(h => `<td class="px-3 py-1.5 whitespace-nowrap text-slate-600">${esc(r[h] || '-')}</td>`).join('')}
            </tr>
        `).join('');
    }
};

