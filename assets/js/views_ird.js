/**
 * assets/js/views_ird.js - Inspection Result Data (IRD) Master Database & Official Sheets
 * Covers:
 * - FORM-QC-01 REV.03 (Incoming Inspection)
 * - FORM-QC-02 REV: 03 (Process Inspection / IPQC)
 * - FORM-QC-03 REVISION: 02 (Final Inspection / OQC)
 */

if (typeof window.isEditorRole !== 'function') {
    window.isEditorRole = function(role) {
        return ['Admin', 'Leader QC', 'QA', 'QT', 'Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac', 'OQC Export'].includes(role);
    };
}

function canEditIrd() {
    if (typeof App !== 'undefined' && typeof App.canEdit === 'function') {
        return App.canEdit() || ['Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac', 'OQC Export'].includes(App.user?.role);
    }
    return true;
}


// =========================================================================
// STANDARD RULE PARSER & MEASUREMENT EVALUATOR
// =========================================================================
function parseStandardRule(str) {
    if (!str || typeof str !== 'string') {
        return { type: 'visual', min: null, max: null, target: null, badge: 'Visual / Teks' };
    }
    let clean = str.trim();
    // Strip optional label/slot prefix like "A : ", "Slot B : ", "Cav. 1 : "
    const labelMatch = clean.match(/^([A-Za-z0-9\.\s]+)\s*[:=]\s*(.+)$/);
    if (labelMatch) {
        clean = labelMatch[2].trim();
    }

    // 1. Symmetric tolerance: Target ± Tol (e.g. "336,4 ± 2", "6,5 ± 0,2", "179 ± 2 gram")
    const tolMatch = clean.match(/^([øØ]?\s*[\d\.,]+)\s*(?:±|\+\/-|\+-)\s*([\d\.,]+)/i);
    if (tolMatch) {
        const targetVal = parseFloat(tolMatch[1].replace(/[øØ\s]/g, '').replace(',', '.'));
        const tolVal = parseFloat(tolMatch[2].replace(',', '.'));
        if (!isNaN(targetVal) && !isNaN(tolVal)) {
            const min = Math.round((targetVal - tolVal) * 1000) / 1000;
            const max = Math.round((targetVal + tolVal) * 1000) / 1000;
            return {
                type: 'tolerance',
                target: targetVal,
                tol_plus: tolVal,
                tol_minus: tolVal,
                min: min,
                max: max,
                badge: 'Range: [' + min + ' ~ ' + max + ']'
            };
        }
    }

    // 2. Asymmetric tolerance: Target +TolPlus / -TolMinus (e.g. "ø5 +0/-0.2", "ø5 0/-0.2", "10 +0.5/-0.2")
    const asymMatch = clean.match(/^([øØ]?\s*[\d\.,]+)\s*\+?([\d\.,]+)\s*\/\s*-([\d\.,]+)/i);
    if (asymMatch) {
        const targetVal = parseFloat(asymMatch[1].replace(/[øØ\s]/g, '').replace(',', '.'));
        const plusVal = parseFloat(asymMatch[2].replace(',', '.'));
        const minusVal = parseFloat(asymMatch[3].replace(',', '.'));
        if (!isNaN(targetVal) && !isNaN(plusVal) && !isNaN(minusVal)) {
            const min = Math.round((targetVal - minusVal) * 1000) / 1000;
            const max = Math.round((targetVal + plusVal) * 1000) / 1000;
            return {
                type: 'asym_tolerance',
                target: targetVal,
                tol_plus: plusVal,
                tol_minus: minusVal,
                min: min,
                max: max,
                badge: 'Range: [' + min + ' ~ ' + max + ']'
            };
        }
    }

    // 3. Range: "min - max" or "min ~ max" (e.g. "25.0 - 35.0", "20 ~ 30")
    const rangeMatch = clean.match(/^([\d\.,]+)\s*(?:-|~|sampai|to)\s*([\d\.,]+)/i);
    if (rangeMatch) {
        const minVal = parseFloat(rangeMatch[1].replace(',', '.'));
        const maxVal = parseFloat(rangeMatch[2].replace(',', '.'));
        if (!isNaN(minVal) && !isNaN(maxVal)) {
            const actualMin = Math.min(minVal, maxVal);
            const actualMax = Math.max(minVal, maxVal);
            return {
                type: 'range',
                target: Math.round(((actualMin + actualMax) / 2) * 1000) / 1000,
                min: actualMin,
                max: actualMax,
                badge: 'Range: [' + actualMin + ' ~ ' + actualMax + ']'
            };
        }
    }

    // 4. Min limit: ">= X", "≥ X", "min X"
    const minMatch = clean.match(/^(?:>=?|≥|min\.?)\s*([\d\.,]+)/i);
    if (minMatch) {
        const minVal = parseFloat(minMatch[1].replace(',', '.'));
        if (!isNaN(minVal)) {
            return {
                type: 'min_only',
                target: minVal,
                min: minVal,
                max: null,
                badge: 'Min: ≥ ' + minVal
            };
        }
    }

    // 5. Max limit: "<= X", "≤ X", "max X"
    const maxMatch = clean.match(/^(?:<=?|≤|max\.?)\s*([\d\.,]+)/i);
    if (maxMatch) {
        const maxVal = parseFloat(maxMatch[1].replace(',', '.'));
        if (!isNaN(maxVal)) {
            return {
                type: 'max_only',
                target: maxVal,
                min: null,
                max: maxVal,
                badge: 'Max: ≤ ' + maxVal
            };
        }
    }

    // Default: text/visual
    return {
        type: 'visual',
        target: null,
        min: null,
        max: null,
        badge: 'Visual / Teks'
    };
}

function evaluateMeasurement(valStr, min, max, type) {
    if (valStr === null || valStr === undefined) return null;
    const v = String(valStr).trim();
    if (!v || v === '-') return null;

    const upper = v.toUpperCase();
    if (upper === 'OK' || upper === 'O' || upper === 'SESUAI' || upper === 'ADA' || upper === 'PASS') return 'OK';
    if (upper === 'NG' || upper === 'X' || upper === 'TIDAK SESUAI' || upper === 'TIDAK ADA' || upper === 'REJECT') return 'NG';

    // Parse numeric measurement
    const cleanNumStr = v.replace(/,/g, '.');
    const num = parseFloat(cleanNumStr);
    if (isNaN(num)) {
        return (upper === 'NG' || upper === 'X') ? 'NG' : 'OK';
    }

    if (min !== null && min !== undefined && !isNaN(min) && num < min) {
        return 'NG';
    }
    if (max !== null && max !== undefined && !isNaN(max) && num > max) {
        return 'NG';
    }
    return 'OK';
}

function formatStandardDisplay(str) {
    if (str === null || str === undefined || str === '') return '-';
    const s = String(str).trim();
    if (!s || s === '-') return '-';

    const asym = s.match(/^([øØ]?\s*[\d\.,]+)\s*\+?([\d\.,]+)\s*\/\s*-([\d\.,]+)(.*)$/i);
    if (asym) {
        const target = asym[1].trim();
        const plus = asym[2].trim();
        const minus = asym[3].trim();
        const suffix = (asym[4] || '').trim();
        const pNum = parseFloat(plus.replace(',', '.'));
        const mNum = parseFloat(minus.replace(',', '.'));
        if (!isNaN(pNum) && !isNaN(mNum) && pNum === mNum) {
            return `${esc(target)} ± ${esc(plus)}${suffix ? ' ' + esc(suffix) : ''}`;
        }
        return `<span class="inline-flex items-center justify-center gap-1 font-mono leading-none align-middle"><span>${esc(target)}</span><span class="inline-flex flex-col text-[9px] leading-tight text-left"><span>+${esc(plus)}</span><span>-${esc(minus)}</span></span>${suffix ? `<span>${esc(suffix)}</span>` : ''}</span>`;
    }
    return esc(s);
}

window.parseStandardRule = parseStandardRule;
window.evaluateMeasurement = evaluateMeasurement;
window.formatStandardDisplay = formatStandardDisplay;

// Global document click listener for suggestion dropdown panels
if (!window._irdDocClickListenerAdded) {
    window._irdDocClickListenerAdded = true;
    document.addEventListener('click', function(e) {
        if (!e.target.closest('#incoming-item-search-wrapper')) {
            const p = document.getElementById('incoming-suggestions-panel');
            if (p) p.classList.add('hidden');
        }
        if (!e.target.closest('#proc-part-search-wrapper')) {
            const p = document.getElementById('proc-suggestions-panel');
            if (p) p.classList.add('hidden');
        }
        if (!e.target.closest('#final-part-search-wrapper')) {
            const p = document.getElementById('final-suggestions-panel');
            if (p) p.classList.add('hidden');
        }
    });
}

Views.IRD = {
    activeTab: 'Incoming',
    // -------------------------------------------------------------
    // SEARCHABLE SUGGESTIONS, SUB-STANDARDS & AUTOCOMPLETE HELPERS
    // -------------------------------------------------------------
    switchStdMode(btn, mode) {
        const row = btn.closest('.sub-std-row');
        if (!row) return;

        const btnVis = row.querySelector('.std-btn-mode-vis');
        const btnNum = row.querySelector('.std-btn-mode-num');
        const boxVis = row.querySelector('.std-box-visual');
        const boxNum = row.querySelector('.std-box-numeric');
        const badge = row.querySelector('.std-badge');

        if (mode === 'visual') {
            if (btnVis) btnVis.className = 'std-btn-mode-vis px-2 py-0.5 rounded text-[11px] font-bold transition-all bg-slate-700 text-white shadow-xs';
            if (btnNum) btnNum.className = 'std-btn-mode-num px-2 py-0.5 rounded text-[11px] font-bold transition-all bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200';
            if (boxVis) boxVis.classList.remove('hidden');
            if (boxNum) boxNum.classList.add('hidden');

            row.dataset.stdtype = 'visual';
            row.dataset.min = '';
            row.dataset.max = '';
            row.dataset.target = '';

            const visVal = row.querySelector('.sub-std-val-visual')?.value.trim() || '';
            const hiddenInp = row.querySelector('.sub-std-val');
            if (hiddenInp) hiddenInp.value = visVal;

            if (badge) {
                badge.innerText = 'Visual / Teks';
                badge.className = 'std-badge inline-block text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded';
            }
        } else {
            if (btnVis) btnVis.className = 'std-btn-mode-vis px-2 py-0.5 rounded text-[11px] font-bold transition-all bg-slate-100 text-slate-600 hover:bg-slate-200';
            if (btnNum) btnNum.className = 'std-btn-mode-num px-2 py-0.5 rounded text-[11px] font-bold transition-all bg-blue-600 text-white shadow-xs';
            if (boxVis) boxVis.classList.add('hidden');
            if (boxNum) boxNum.classList.remove('hidden');

            this.syncNumericInputs(row);
        }
    },

    onVisualTextChange(input) {
        const row = input.closest('.sub-std-row');
        if (!row) return;
        const val = input.value.trim();
        const hiddenInp = row.querySelector('.sub-std-val');
        if (hiddenInp) hiddenInp.value = val;
        row.dataset.stdtype = 'visual';
        row.dataset.min = '';
        row.dataset.max = '';
        row.dataset.target = '';
        const badge = row.querySelector('.std-badge');
        if (badge) {
            badge.innerText = 'Visual / Teks';
            badge.className = 'std-badge inline-block text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded';
        }
    },

    onNumericTypeChange(select) {
        const row = select.closest('.sub-std-row');
        if (!row) return;

        const fType = select.value;
        const tolFields = row.querySelector('.std-fields-tolerance');
        const rangeFields = row.querySelector('.std-fields-range');
        const minFields = row.querySelector('.std-fields-min');
        const maxFields = row.querySelector('.std-fields-max');
        const custFields = row.querySelector('.std-fields-custom');

        [tolFields, rangeFields, minFields, maxFields, custFields].forEach(el => {
            if (el) el.classList.add('hidden');
        });

        if (fType === 'tolerance' && tolFields) tolFields.classList.remove('hidden');
        else if (fType === 'range' && rangeFields) rangeFields.classList.remove('hidden');
        else if (fType === 'min' && minFields) minFields.classList.remove('hidden');
        else if (fType === 'max' && maxFields) maxFields.classList.remove('hidden');
        else if (fType === 'custom' && custFields) custFields.classList.remove('hidden');

        this.syncNumericInputs(row);
    },

    syncNumericInputs(targetEl) {
        const row = targetEl.closest('.sub-std-row') || targetEl;
        if (!row) return;

        const fType = row.querySelector('.std-numeric-type')?.value || 'tolerance';
        let stdStr = '';
        let minVal = null;
        let maxVal = null;
        let targetVal = null;
        let rangeText = 'Belum diatur';

        if (fType === 'tolerance') {
            const rawTarget = row.querySelector('.std-inp-target')?.value.trim() || '';
            const rawPlus = row.querySelector('.std-inp-tol-plus')?.value.trim() || '';
            const rawMinus = row.querySelector('.std-inp-tol-minus')?.value.trim() || '';
            if (rawTarget && (rawPlus !== '' || rawMinus !== '')) {
                const tNum = parseFloat(rawTarget.replace(',', '.'));
                const effPlusStr = rawPlus !== '' ? rawPlus : rawMinus;
                const effMinusStr = rawMinus !== '' ? rawMinus : rawPlus;
                const pNum = parseFloat(effPlusStr.replace(',', '.'));
                const mNum = parseFloat(effMinusStr.replace(',', '.'));
                if (!isNaN(tNum) && !isNaN(pNum) && !isNaN(mNum)) {
                    targetVal = tNum;
                    minVal = Math.round((tNum - mNum) * 1000) / 1000;
                    maxVal = Math.round((tNum + pNum) * 1000) / 1000;
                    if (pNum === mNum) {
                        stdStr = `${rawTarget} ± ${effPlusStr}`;
                    } else {
                        stdStr = `${rawTarget} +${effPlusStr}/-${effMinusStr}`;
                    }
                    rangeText = `Range: [${minVal} ~ ${maxVal}]`;
                }
            } else if (rawTarget) {
                targetVal = parseFloat(rawTarget.replace(',', '.'));
                stdStr = rawTarget;
                rangeText = `Target: ${rawTarget}`;
            }
        } else if (fType === 'range') {
            const rawMin = row.querySelector('.std-inp-min')?.value.trim() || '';
            const rawMax = row.querySelector('.std-inp-max')?.value.trim() || '';
            if (rawMin && rawMax) {
                const m1 = parseFloat(rawMin.replace(',', '.'));
                const m2 = parseFloat(rawMax.replace(',', '.'));
                if (!isNaN(m1) && !isNaN(m2)) {
                    minVal = Math.min(m1, m2);
                    maxVal = Math.max(m1, m2);
                    targetVal = Math.round(((minVal + maxVal) / 2) * 1000) / 1000;
                    stdStr = `${rawMin} ~ ${rawMax}`;
                    rangeText = `Range: [${minVal} ~ ${maxVal}]`;
                }
            }
        } else if (fType === 'min') {
            const rawMin = row.querySelector('.std-inp-min-only')?.value.trim() || '';
            if (rawMin) {
                minVal = parseFloat(rawMin.replace(',', '.'));
                if (!isNaN(minVal)) {
                    targetVal = minVal;
                    stdStr = `Min ${rawMin}`;
                    rangeText = `Min: ≥ ${minVal} [${minVal} ~ ∞]`;
                }
            }
        } else if (fType === 'max') {
            const rawMax = row.querySelector('.std-inp-max-only')?.value.trim() || '';
            if (rawMax) {
                maxVal = parseFloat(rawMax.replace(',', '.'));
                if (!isNaN(maxVal)) {
                    targetVal = maxVal;
                    stdStr = `Max ${rawMax}`;
                    rangeText = `Max: ≤ ${maxVal} [-∞ ~ ${maxVal}]`;
                }
            }
        } else if (fType === 'custom') {
            const rawCust = row.querySelector('.std-inp-custom-text')?.value.trim() || '';
            if (rawCust) {
                const rule = parseStandardRule(rawCust);
                stdStr = rawCust;
                minVal = rule.min;
                maxVal = rule.max;
                targetVal = rule.target;
                rangeText = rule.badge;
            }
        }

        row.dataset.min = minVal !== null && minVal !== undefined ? minVal : '';
        row.dataset.max = maxVal !== null && maxVal !== undefined ? maxVal : '';
        row.dataset.target = targetVal !== null && targetVal !== undefined ? targetVal : '';
        row.dataset.stdtype = fType;

        const hiddenInp = row.querySelector('.sub-std-val');
        if (hiddenInp) hiddenInp.value = stdStr;

        const previewDisplay = row.querySelector('.std-preview-display');
        if (previewDisplay) previewDisplay.innerHTML = stdStr ? formatStandardDisplay(stdStr) : '-';

        const previewRange = row.querySelector('.std-preview-range');
        if (previewRange) previewRange.innerText = rangeText;

        const badge = row.querySelector('.std-badge');
        if (badge) {
            badge.innerText = rangeText;
            badge.className = 'std-badge inline-block text-[10px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded';
        }
    },

    onPointMethodeChange(input) {
        const tr = input.closest('tr');
        if (!tr) return;
        const toolVal = (tr.querySelector('.point-methode, .point-tool')?.value || '').toLowerCase();
        const itemVal = (tr.querySelector('.point-item, .point-item-checked')?.value || '').toLowerCase();
        const isNumeric = ['cmm', 'd. caliper', 'caliper', 'micrometer', 'timbangan', 'dial', 'height', 'jangka', 'gauge'].some(m => toolVal.includes(m))
            || ['jarak', 'slot', 'diameter', 'thickness', 'tebal', 'berat', 'panjang', 'lebar', 'tinggi', 'dimensi', 'r ', 'radius'].some(m => itemVal.includes(m));

        tr.querySelectorAll('.sub-std-row').forEach(row => {
            const currentVis = row.dataset.stdtype === 'visual';
            const visText = row.querySelector('.sub-std-val-visual')?.value.trim() || '';
            if (isNumeric && currentVis && !visText) {
                const btnNum = row.querySelector('.std-btn-mode-num');
                if (btnNum) this.switchStdMode(btnNum, 'numeric');
            }
        });
    },

    renderSubStandardHtml(stdVal = '', canDelete = false, defaultMode = null) {
        let stdStr = '';
        let minStr = '';
        let maxStr = '';
        let targetStr = '';
        let tolPlusStr = '';
        let tolMinusStr = '';
        let stdType = 'visual';

        if (stdVal && typeof stdVal === 'object') {
            stdStr = stdVal.standard || '';
            minStr = stdVal.min !== undefined && stdVal.min !== null ? stdVal.min : '';
            maxStr = stdVal.max !== undefined && stdVal.max !== null ? stdVal.max : '';
            targetStr = stdVal.target !== undefined && stdVal.target !== null ? stdVal.target : '';
            stdType = stdVal.type || 'visual';
        } else {
            stdStr = String(stdVal || '').trim();
        }

        const rule = parseStandardRule(stdStr);
        if (!minStr && rule.min !== null && rule.min !== undefined) minStr = rule.min;
        if (!maxStr && rule.max !== null && rule.max !== undefined) maxStr = rule.max;
        if (!targetStr && rule.target !== null && rule.target !== undefined) targetStr = rule.target;
        if (rule.type && rule.type !== 'visual') stdType = rule.type;
        if (rule.tol_plus !== undefined && rule.tol_plus !== null) tolPlusStr = rule.tol_plus;
        else if (targetStr !== '' && maxStr !== '') tolPlusStr = Math.round((parseFloat(maxStr) - parseFloat(targetStr)) * 1000) / 1000;
        if (rule.tol_minus !== undefined && rule.tol_minus !== null) tolMinusStr = rule.tol_minus;
        else if (targetStr !== '' && minStr !== '') tolMinusStr = Math.round((parseFloat(targetStr) - parseFloat(minStr)) * 1000) / 1000;

        let isVisual = stdType === 'visual';
        if (!stdStr && defaultMode) {
            isVisual = (defaultMode === 'visual');
            if (!isVisual) stdType = 'tolerance';
        }

        let numFormat = 'tolerance';
        if (['range', 'min_only', 'max_only', 'custom'].includes(stdType)) {
            numFormat = stdType === 'min_only' ? 'min' : (stdType === 'max_only' ? 'max' : stdType);
        }

        const badgeText = isVisual
            ? 'Visual / Teks'
            : ((rule.type && rule.type !== 'visual' && rule.badge) ? rule.badge : (minStr !== '' || maxStr !== '' ? `Range: [${minStr} ~ ${maxStr}]` : 'Pengukuran'));
        const badgeClass = isVisual ? 'font-semibold text-slate-500 bg-slate-100' : 'font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200';

        return `
            <div class="sub-std-row p-2 border border-slate-200 rounded-lg bg-white shadow-xs space-y-2 relative group/std mb-1.5"
                 data-min="${minStr}"
                 data-max="${maxStr}"
                 data-target="${targetStr}"
                 data-stdtype="${stdType}">

                <!-- Top bar: Mode Switcher [ Teks / Visual ] vs [ Nilai / Pengukuran ] & Delete button -->
                <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                    <div class="flex items-center gap-1">
                        <span class="text-[10px] font-bold text-slate-500 uppercase mr-1">Tipe:</span>
                        <button type="button"
                                onclick="Views.IRD.switchStdMode(this, 'visual')"
                                class="std-btn-mode-vis px-2 py-0.5 rounded text-[11px] font-bold transition-all ${isVisual ? 'bg-slate-700 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">
                            <i class="fa-solid fa-font text-[10px] mr-1"></i> Teks / Visual
                        </button>
                        <button type="button"
                                onclick="Views.IRD.switchStdMode(this, 'numeric')"
                                class="std-btn-mode-num px-2 py-0.5 rounded text-[11px] font-bold transition-all ${!isVisual ? 'bg-blue-600 text-white shadow-xs' : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'}">
                            <i class="fa-solid fa-ruler-combined text-[10px] mr-1"></i> Nilai / Pengukuran
                        </button>
                    </div>

                    <div class="flex items-center gap-1.5">
                        <span class="std-badge inline-block text-[10px] ${badgeClass} px-1.5 py-0.5 rounded">${esc(badgeText)}</span>
                        <button type="button"
                                onclick="Views.IRD.removeSubStandard(this)"
                                class="sub-std-del-btn p-1 text-slate-400 hover:text-red-600 rounded transition-colors ${canDelete ? '' : 'hidden'}"
                                title="Hapus standar ini">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </div>
                </div>

                <!-- 1. TAMPILAN JIKA TEKS / VISUAL -->
                <div class="std-box-visual ${isVisual ? '' : 'hidden'}">
                    <input type="text"
                           value="${esc(stdStr)}"
                           oninput="Views.IRD.onVisualTextChange(this)"
                           placeholder="Ketik kriteria/teks visual (contoh: Tidak cacat, Warna Natural, Grade ABS)..."
                           class="sub-std-val-visual w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-semibold focus:border-blue-500 focus:ring-1 focus:ring-blue-500">
                </div>

                <!-- 2. TAMPILAN JIKA NILAI / PENGUKURAN (LENGKAP: NILAI, TOLERANSI, MIN, MAX, RANGE) -->
                <div class="std-box-numeric ${!isVisual ? '' : 'hidden'} space-y-2 bg-blue-50/40 p-2 rounded-lg border border-blue-100">
                    <div class="grid grid-cols-12 gap-2 items-center text-xs">
                        <div class="col-span-12 sm:col-span-4">
                            <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Format Nilai Ukur</label>
                            <select class="std-numeric-type w-full px-2 py-1 text-xs border rounded bg-white font-semibold text-slate-700" onchange="Views.IRD.onNumericTypeChange(this)">
                                <option value="tolerance" ${numFormat === 'tolerance' ? 'selected' : ''}>Target ± Toleransi</option>
                                <option value="range" ${numFormat === 'range' ? 'selected' : ''}>Range (Min ~ Max)</option>
                                <option value="min" ${numFormat === 'min' ? 'selected' : ''}>Batas Minimal (Min / ≥)</option>
                                <option value="max" ${numFormat === 'max' ? 'selected' : ''}>Batas Maksimal (Max / ≤)</option>
                                <option value="custom" ${numFormat === 'custom' ? 'selected' : ''}>Kustom / Rumus</option>
                            </select>
                        </div>

                        <!-- FIELDS UNTUK TOLERANSI: Nilai +Tol / -Tol -->
                        <div class="col-span-12 sm:col-span-8 std-fields-tolerance ${numFormat !== 'tolerance' ? 'hidden' : ''}">
                            <div class="grid grid-cols-12 gap-1.5 items-center">
                                <div class="col-span-4">
                                    <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Nilai (Std)</label>
                                    <input type="text" 
                                           value="${targetStr}" 
                                           placeholder="80" 
                                           class="std-inp-target w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                                <div class="col-span-4">
                                    <label class="block text-[10px] font-bold text-emerald-700 uppercase mb-0.5">Tol (+)</label>
                                    <input type="text" 
                                           value="${tolPlusStr}" 
                                           placeholder="+5" 
                                           class="std-inp-tol-plus w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                                <div class="col-span-4">
                                    <label class="block text-[10px] font-bold text-red-700 uppercase mb-0.5">Tol (-)</label>
                                    <input type="text" 
                                           value="${tolMinusStr}" 
                                           placeholder="-3" 
                                           class="std-inp-tol-minus w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                            </div>
                        </div>

                        <!-- FIELDS UNTUK RANGE: Min s/d Max -->
                        <div class="col-span-12 sm:col-span-8 std-fields-range ${numFormat !== 'range' ? 'hidden' : ''}">
                            <div class="grid grid-cols-12 gap-1.5 items-center">
                                <div class="col-span-5">
                                    <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Batas Min</label>
                                    <input type="text" 
                                           value="${minStr}" 
                                           placeholder="Contoh: 10" 
                                           class="std-inp-min w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                                <div class="col-span-2 text-center text-[10px] font-semibold text-slate-400 pt-3">s/d</div>
                                <div class="col-span-5">
                                    <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Batas Max</label>
                                    <input type="text" 
                                           value="${maxStr}" 
                                           placeholder="Contoh: 12" 
                                           class="std-inp-max w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                            </div>
                        </div>

                        <!-- FIELDS UNTUK MIN SAJA (LEBIH DARI ATAU SAMA DENGAN) -->
                        <div class="col-span-12 sm:col-span-8 std-fields-min ${numFormat !== 'min' ? 'hidden' : ''}">
                            <div>
                                <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Nilai Minimal (Lebih dari / Sama dengan ≥)</label>
                                <div class="flex items-center gap-1.5">
                                    <span class="text-xs font-mono font-bold text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded border border-blue-200">≥</span>
                                    <input type="text" 
                                           value="${minStr}" 
                                           placeholder="Contoh: 50" 
                                           class="std-inp-min-only w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                            </div>
                        </div>

                        <!-- FIELDS UNTUK MAX SAJA (KURANG DARI ATAU SAMA DENGAN) -->
                        <div class="col-span-12 sm:col-span-8 std-fields-max ${numFormat !== 'max' ? 'hidden' : ''}">
                            <div>
                                <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Nilai Maksimal (Kurang dari / Sama dengan ≤)</label>
                                <div class="flex items-center gap-1.5">
                                    <span class="text-xs font-mono font-bold text-blue-700 bg-blue-100/70 px-2.5 py-1 rounded border border-blue-200">≤</span>
                                    <input type="text" 
                                           value="${maxStr}" 
                                           placeholder="Contoh: 100" 
                                           class="std-inp-max-only w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                           oninput="Views.IRD.syncNumericInputs(this)">
                                </div>
                            </div>
                        </div>

                        <!-- FIELDS UNTUK CUSTOM -->
                        <div class="col-span-12 sm:col-span-8 std-fields-custom ${numFormat !== 'custom' ? 'hidden' : ''}">
                            <div>
                                <label class="block text-[10px] font-bold text-slate-600 uppercase mb-0.5">Rumus / Teks Standar</label>
                                <input type="text" 
                                       value="${esc(stdStr)}" 
                                       placeholder="Contoh: ø5 +0/-0.2 atau 179 ± 2 gram" 
                                       class="std-inp-custom-text w-full px-2 py-1 text-xs font-mono font-bold border rounded bg-white"
                                       oninput="Views.IRD.syncNumericInputs(this)">
                            </div>
                        </div>
                    </div>

                    <!-- Hidden input holding final standard text for backwards compatibility -->
                    <input type="hidden" class="sub-std-val" value="${esc(stdStr)}">

                    <!-- Info Range & Teks Hasil -->
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/60 text-xs">
                        <div class="text-[11px] text-slate-600">
                            Teks di Dokumen IRD: <b class="std-preview-display font-mono text-blue-900">${stdStr ? formatStandardDisplay(stdStr) : '-'}</b>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <span class="text-[10px] font-bold uppercase text-slate-500">Range Nilai:</span>
                            <span class="std-preview-range font-mono font-bold text-xs bg-white text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                                ${minStr !== '' || maxStr !== '' ? `[ ${minStr !== '' ? minStr : '-∞'} ~ ${maxStr !== '' ? maxStr : '+∞'} ]` : 'Belum diisi'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    addSubStandard(btn, stdVal = '') {
        const container = btn.closest('.standards-container');
        if (!container) return;
        const list = container.querySelector('.sub-standards-list');
        if (!list) return;

        const currentRows = list.querySelectorAll('.sub-std-row');
        const lastRowType = currentRows.length > 0 ? (currentRows[currentRows.length - 1].dataset.stdtype || 'visual') : 'visual';
        const defMode = lastRowType !== 'visual' ? 'numeric' : 'visual';

        const div = document.createElement('div');
        div.innerHTML = this.renderSubStandardHtml(stdVal, true, defMode);
        const subRow = div.firstElementChild;
        list.appendChild(subRow);

        const allSubRows = list.querySelectorAll('.sub-std-row');
        if (allSubRows.length > 1) {
            allSubRows.forEach(r => {
                const delBtn = r.querySelector('.sub-std-del-btn');
                if (delBtn) delBtn.classList.remove('hidden');
            });
        }

        const focusInp = defMode === 'numeric'
            ? subRow.querySelector('.std-inp-target, .std-inp-min, .std-inp-min-only, .std-inp-max-only, .std-inp-custom-text')
            : subRow.querySelector('.sub-std-val-visual');
        if (focusInp) focusInp.focus();
    },

    removeSubStandard(btn) {
        const subRow = btn.closest('.sub-std-row');
        if (!subRow) return;
        const list = subRow.closest('.sub-standards-list');
        subRow.remove();

        if (list) {
            const remaining = list.querySelectorAll('.sub-std-row');
            if (remaining.length <= 1) {
                remaining.forEach(r => {
                    const delBtn = r.querySelector('.sub-std-del-btn');
                    if (delBtn) delBtn.classList.add('hidden');
                });
            }
        }
    },

    showIncomingSuggestions(query = '') {
        const panel = document.getElementById('incoming-suggestions-panel');
        if (!panel) return;
        
        if (!App.cache.incomingItems || App.cache.incomingItems.length === 0) {
            fetch('api/incoming.php?action=list_items')
                .then(r => r.json())
                .then(res => {
                    App.cache.incomingItems = res.data || [];
                    this.showIncomingSuggestions(query);
                });
            return;
        }

        const items = App.cache.incomingItems || [];
        const q = String(query || '').toLowerCase().trim();
        const filtered = q ? items.filter(it => 
            (it.nama_item && it.nama_item.toLowerCase().includes(q)) ||
            (it.nomor_item && it.nomor_item.toLowerCase().includes(q)) ||
            (it.nama_supplier && it.nama_supplier.toLowerCase().includes(q)) ||
            (it.kategori && it.kategori.toLowerCase().includes(q)) ||
            (it.kategori_item && it.kategori_item.toLowerCase().includes(q)) ||
            (it.kode_item && it.kode_item.toLowerCase().includes(q))
        ) : items;

        if (filtered.length === 0) {
            panel.innerHTML = '<div class="p-3 text-sm text-slate-500">Item "' + esc(query) + '" tidak ditemukan. Anda dapat mengisi manual di bawah.</div>';
        } else {
            panel.innerHTML = filtered.slice(0, 100).map(it => `
                <button type="button"
                    onmousedown="event.preventDefault()"
                    onclick="Views.IRD.selectIncomingItem(${Number(it.id)})"
                    class="w-full text-left px-3 py-2.5 border-b border-slate-100 hover:bg-blue-50 transition-colors">
                    <div class="text-sm font-semibold text-slate-800">
                        ${esc(it.nama_item || it.kode_item)}
                    </div>
                    <div class="text-xs text-slate-500 font-mono mt-0.5">
                        ${esc(it.nomor_item || '')} | ${esc(it.nama_supplier || '')}
                    </div>
                </button>
            `).join('');
        }
        panel.classList.remove('hidden');
    },

    selectIncomingItem(itemId) {
        const items = App.cache.incomingItems || [];
        const it = items.find(x => x.id == itemId);
        if (!it) return;

        const searchInp = document.getElementById('form-ird-search-item');
        if (searchInp) searchInp.value = `${it.nama_item} | ${it.nomor_item || '-'} | ${it.nama_supplier || '-'}`;

        const idInp = document.getElementById('form-ird-item-id');
        if (idInp) idInp.value = it.id;

        const nameInp = document.getElementById('form-ird-product-name');
        if (nameInp) nameInp.value = it.nama_item;

        const noInp = document.getElementById('form-ird-product-no');
        if (noInp) noInp.value = it.nomor_item || '-';

        const suppInp = document.getElementById('form-ird-supplier-name');
        if (suppInp) suppInp.value = it.nama_supplier || '';

        const suppIdInp = document.getElementById('form-ird-supplier-id');
        if (suppIdInp) suppIdInp.value = it.supplier_id || '';

        const catInp = document.getElementById('form-ird-kategori');
        if (catInp) catInp.value = it.kategori || it.kategori_item || 'Material';

        document.getElementById('incoming-suggestions-panel')?.classList.add('hidden');
    },

    clearIncomingSelection() {
        const searchInp = document.getElementById('form-ird-search-item');
        if (searchInp) searchInp.value = '';
        const idInp = document.getElementById('form-ird-item-id');
        if (idInp) idInp.value = '';
        const nameInp = document.getElementById('form-ird-product-name');
        if (nameInp) nameInp.value = '';
        const noInp = document.getElementById('form-ird-product-no');
        if (noInp) noInp.value = '';
        const suppInp = document.getElementById('form-ird-supplier-name');
        if (suppInp) suppInp.value = '';
        document.getElementById('incoming-suggestions-panel')?.classList.add('hidden');
    },

    showProcessPartSuggestions(query = '') {
        const panel = document.getElementById('proc-suggestions-panel');
        if (!panel) return;

        if (!App.cache.partsReguler || App.cache.partsReguler.length === 0) {
            fetch('api/part_reguler.php?action=list')
                .then(r => r.json())
                .then(res => {
                    App.cache.partsReguler = res.data || [];
                    this.showProcessPartSuggestions(query);
                });
            return;
        }

        const parts = App.cache.partsReguler || [];
        const q = String(query || '').toLowerCase().trim();
        const filtered = q ? parts.filter(p => 
            (p.nama_part && p.nama_part.toLowerCase().includes(q)) ||
            (p.nomor_part && p.nomor_part.toLowerCase().includes(q)) ||
            (p.nama_customer && p.nama_customer.toLowerCase().includes(q)) ||
            (p.customer && p.customer.toLowerCase().includes(q)) ||
            (p.kode_part && p.kode_part.toLowerCase().includes(q)) ||
            (p.kode_mold && p.kode_mold.toLowerCase().includes(q))
        ) : parts;

        if (filtered.length === 0) {
            panel.innerHTML = '<div class="p-3 text-sm text-slate-500">Part "' + esc(query) + '" tidak ditemukan. Anda dapat mengisi manual di bawah.</div>';
        } else {
            panel.innerHTML = filtered.slice(0, 100).map(p => `
                <button type="button"
                    onmousedown="event.preventDefault()"
                    onclick="Views.IRD.selectProcessPart(${Number(p.id)})"
                    class="w-full text-left px-3 py-2.5 border-b border-slate-100 hover:bg-indigo-50 transition-colors">
                    <div class="text-sm font-semibold text-slate-800">
                        ${esc(p.nama_part || p.kode_part)}
                    </div>
                    <div class="text-xs text-slate-500 font-mono mt-0.5">
                        ${esc(p.nomor_part || '')} | ${esc(p.nama_customer || p.customer || '')}
                    </div>
                </button>
            `).join('');
        }
        panel.classList.remove('hidden');
    },

    selectProcessPart(partId) {
        const parts = App.cache.partsReguler || [];
        const p = parts.find(x => x.id == partId);
        if (!p) return;

        const searchInp = document.getElementById('proc-search-part');
        if (searchInp) searchInp.value = `${p.nama_part} | ${p.nomor_part || '-'} | ${p.nama_customer || p.customer || '-'}`;

        const partIdInp = document.getElementById('proc-part-id');
        if (partIdInp) partIdInp.value = p.id;

        const nameInp = document.getElementById('proc-nama-part') || document.getElementById('proc-part-name');
        if (nameInp) nameInp.value = p.nama_part;

        const noInp = document.getElementById('proc-nomor-part') || document.getElementById('proc-part-no');
        if (noInp) noInp.value = p.nomor_part || '';

        const custInp = document.getElementById('proc-customer');
        if (custInp) custInp.value = p.nama_customer || p.customer || '';

        document.getElementById('proc-suggestions-panel')?.classList.add('hidden');
    },

    clearProcessPartSelection() {
        const searchInp = document.getElementById('proc-search-part');
        if (searchInp) searchInp.value = '';
        const partIdInp = document.getElementById('proc-part-id');
        if (partIdInp) partIdInp.value = '';
        const nameInp = document.getElementById('proc-nama-part') || document.getElementById('proc-part-name');
        if (nameInp) nameInp.value = '';
        const noInp = document.getElementById('proc-nomor-part') || document.getElementById('proc-part-no');
        if (noInp) noInp.value = '';
        const custInp = document.getElementById('proc-customer');
        if (custInp) custInp.value = '';
        document.getElementById('proc-suggestions-panel')?.classList.add('hidden');
    },

    showFinalPartSuggestions(query = '') {
        const panel = document.getElementById('final-suggestions-panel');
        if (!panel) return;

        if (!App.cache.partsReguler || !App.cache.partsExport) {
            Promise.all([
                fetch('api/part_reguler.php?action=list').then(r => r.json()),
                fetch('api/part_export.php?action=list').then(r => r.json())
            ]).then(([r1, r2]) => {
                App.cache.partsReguler = r1.data || [];
                App.cache.partsExport = r2.data || [];
                this.showFinalPartSuggestions(query);
            });
            return;
        }

        const parts = [
            ...(App.cache.partsReguler || []).map(p => ({ ...p, _src: 'Reguler' })),
            ...(App.cache.partsExport || []).map(p => ({ ...p, _src: 'Export' }))
        ];
        const q = String(query || '').toLowerCase().trim();
        const filtered = q ? parts.filter(p => 
            (p.nama_part && p.nama_part.toLowerCase().includes(q)) ||
            (p.nomor_part && p.nomor_part.toLowerCase().includes(q)) ||
            (p.nama_customer && p.nama_customer.toLowerCase().includes(q)) ||
            (p.customer && p.customer.toLowerCase().includes(q)) ||
            (p.kode_part && p.kode_part.toLowerCase().includes(q)) ||
            (p.kode_mold && p.kode_mold.toLowerCase().includes(q))
        ) : parts;

        if (filtered.length === 0) {
            panel.innerHTML = '<div class="p-3 text-sm text-slate-500">Part "' + esc(query) + '" tidak ditemukan. Anda dapat mengisi manual di bawah.</div>';
        } else {
            panel.innerHTML = filtered.slice(0, 100).map(p => `
                <button type="button"
                    onmousedown="event.preventDefault()"
                    onclick="Views.IRD.selectFinalPart(${Number(p.id)}, '${p._src}')"
                    class="w-full text-left px-3 py-2.5 border-b border-slate-100 hover:bg-emerald-50 transition-colors">
                    <div class="text-sm font-semibold text-slate-800">
                        ${esc(p.nama_part || p.kode_part)}
                    </div>
                    <div class="text-xs text-slate-500 font-mono mt-0.5">
                        ${esc(p.nomor_part || '')} | ${esc(p.nama_customer || p.customer || '')} (${p._src})
                    </div>
                </button>
            `).join('');
        }
        panel.classList.remove('hidden');
    },

    selectFinalPart(partId, src = 'Reguler') {
        const list = src === 'Export' ? (App.cache.partsExport || []) : (App.cache.partsReguler || []);
        const p = list.find(x => x.id == partId);
        if (!p) return;

        const cust = p.nama_customer || p.customer || '';
        const searchInp = document.getElementById('final-search-part');
        if (searchInp) searchInp.value = `${p.nama_part} | ${p.nomor_part || '-'} | ${cust || '-'}`;

        const partIdInp = document.getElementById('final-part-id');
        if (partIdInp) partIdInp.value = p.id;

        const nameInp = document.getElementById('final-nama-part');
        if (nameInp) nameInp.value = p.nama_part;

        const noInp = document.getElementById('final-nomor-part');
        if (noInp) noInp.value = p.nomor_part || '';

        const custInp = document.getElementById('final-customer');
        if (custInp) custInp.value = cust;

        document.getElementById('final-suggestions-panel')?.classList.add('hidden');
    },

    clearFinalPartSelection() {
        const searchInp = document.getElementById('final-search-part');
        if (searchInp) searchInp.value = '';
        const partIdInp = document.getElementById('final-part-id');
        if (partIdInp) partIdInp.value = '';
        const nameInp = document.getElementById('final-nama-part');
        if (nameInp) nameInp.value = '';
        const noInp = document.getElementById('final-nomor-part');
        if (noInp) noInp.value = '';
        const custInp = document.getElementById('final-customer');
        if (custInp) custInp.value = '';
        document.getElementById('final-suggestions-panel')?.classList.add('hidden');
    },
 // 'Incoming', 'Process', 'Final'
    searchKeyword: '',
    filterKategori: '',
    filterSupplier: '',
    tempIllustrations: [],
    tempProcessDrawings: [],

    async render(container) {
        const canEdit = canEditIrd();

        container.innerHTML = `
            <div class="space-y-5">
                <!-- Page Header -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
                            <i class="fa-solid fa-file-shield text-blue-600"></i> Database IRD Item
                        </h1>
                        <p class="text-sm text-slate-500">Master standar pemeriksaan IRD: Form-QC-01 (Incoming), Form-QC-02 (Process), & Form-QC-03 (Final Inspection).</p>
                    </div>

                    ${canEdit ? `
                        <button onclick="Views.IRD.openActiveModal()" class="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2 transition-all">
                            <i class="fa-solid fa-plus"></i> <span id="btn-add-ird-label">Tambah Master IRD Incoming</span>
                        </button>
                    ` : ''}
                </div>

                <!-- 3 Functional Tabs: Incoming | Process | Final -->
                <div class="border-b border-slate-200">
                    <nav class="flex space-x-2 sm:space-x-4 overflow-x-auto" aria-label="Tabs IRD">
                        <button onclick="Views.IRD.switchTab('Incoming')" id="tab-btn-incoming"
                                class="px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${this.activeTab === 'Incoming' ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'}">
                            <i class="fa-solid fa-truck-ramp-box"></i>
                            <span>1. IRD Incoming (Form-QC-01)</span>
                            <span id="badge-count-incoming" class="px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 text-blue-800">0</span>
                        </button>

                        <button onclick="Views.IRD.switchTab('Process')" id="tab-btn-process"
                                class="px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${this.activeTab === 'Process' ? 'border-indigo-600 text-indigo-600 bg-indigo-50/50 rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'}">
                            <i class="fa-solid fa-industry"></i>
                            <span>2. IRD Process / IPQC (Form-QC-02)</span>
                            <span id="badge-count-process" class="px-2 py-0.5 text-xs font-bold rounded-full bg-indigo-100 text-indigo-800">0</span>
                        </button>

                        <button onclick="Views.IRD.switchTab('Final')" id="tab-btn-final"
                                class="px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${this.activeTab === 'Final' ? 'border-emerald-600 text-emerald-600 bg-emerald-50/50 rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'}">
                            <i class="fa-solid fa-boxes-packing"></i>
                            <span>3. IRD Final / OQC (Form-QC-03)</span>
                            <span id="badge-count-final" class="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800">0</span>
                        </button>

                        <button onclick="Views.IRD.switchTab('Export')" id="tab-btn-export"
                                class="px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${this.activeTab === 'Export' ? 'border-purple-600 text-purple-600 bg-purple-50/50 rounded-t-lg' : 'border-transparent text-slate-500 hover:text-slate-700'}">
                            <i class="fa-solid fa-plane-departure"></i>
                            <span>4. IRD Export (Form-QC-03)</span>
                            <span id="badge-count-export" class="px-2 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-800">0</span>
                        </button>
                    </nav>
                </div>

                <!-- Search & Filters Card -->
                <div class="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                        <div class="relative md:col-span-2">
                            <i class="fa-solid fa-magnifying-glass absolute left-3 top-3 text-slate-400 text-sm"></i>
                            <input type="text" id="ird-search-input" placeholder="Cari nama part, nomor part, supplier/customer..." 
                                   oninput="Views.IRD.onSearchInput(this.value)"
                                   class="w-full pl-9 pr-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500">
                        </div>

                        <div>
                            <select id="ird-filter-kategori" onchange="Views.IRD.onFilterKategori(this.value)" class="w-full px-3 py-2 border rounded-xl text-sm bg-white">
                                <option value="">Semua Kategori</option>
                                <option value="Material">Material</option>
                                <option value="Subpart">Subpart</option>
                                <option value="Part">Part Reguler / Export</option>
                            </select>
                        </div>

                        <div>
                            <select id="ird-filter-supplier" onchange="Views.IRD.onFilterSupplier(this.value)" class="w-full px-3 py-2 border rounded-xl text-sm bg-white">
                                <option value="">Semua Supplier / Customer</option>
                                ${(App.cache.suppliers || []).map(s => `<option value="${s.id}">${esc(s.nama_supplier)}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Table Card Container -->
                <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead class="bg-slate-50 text-slate-600 text-xs uppercase font-bold border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3.5 w-12 text-center">No</th>
                                    <th class="px-4 py-3.5 w-24">Form Standar</th>
                                    <th class="px-4 py-3.5">Nama Produk / Part</th>
                                    <th class="px-4 py-3.5">No. Part / Item</th>
                                    <th class="px-4 py-3.5">Supplier / Customer</th>
                                    <th class="px-4 py-3.5 text-center w-28">Poin Mutu</th>
                                    <th class="px-4 py-3.5 text-center w-24">Drawing</th>
                                    <th class="px-4 py-3.5 text-center w-44">Aksi</th>
                                </tr>
                            </thead>
                            <tbody id="ird-table-body" class="divide-y divide-slate-100 text-slate-700">
                                <tr><td colspan="8" class="text-center p-6 text-slate-400">Memuat database IRD...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        this.updateTabStyles();
        await this.loadTable();
        this.updateBadgeCounts();
    },

    switchTab(tab) {
        this.activeTab = tab;
        this.updateTabStyles();
        const addBtnLabel = document.getElementById('btn-add-ird-label');
        if (addBtnLabel) {
            addBtnLabel.innerText = tab === 'Process' ? 'Tambah Master IRD Process (Form-QC-02)' :
                                   tab === 'Final' ? 'Tambah Master IRD Final (Form-QC-03)' :
                                   tab === 'Export' ? 'Tambah Master IRD Export (Form-QC-03)' :
                                   'Tambah Master IRD Incoming (Form-QC-01)';
        }
        this.loadTable();
    },

    updateTabStyles() {
        ['Incoming', 'Process', 'Final', 'Export'].forEach(t => {
            const btn = document.getElementById(`tab-btn-${t.toLowerCase()}`);
            if (!btn) return;
            const active = this.activeTab === t;
            const colorClass = t === 'Process' ? 'indigo' : t === 'Final' ? 'emerald' : t === 'Export' ? 'purple' : 'blue';
            if (active) {
                btn.className = `px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 border-${colorClass}-600 text-${colorClass}-600 bg-${colorClass}-50/50 rounded-t-lg`;
            } else {
                btn.className = `px-4 py-3 font-bold text-sm border-b-2 transition-all flex items-center gap-2 border-transparent text-slate-500 hover:text-slate-700`;
            }
        });
    },

    openActiveModal() {
        if (this.activeTab === 'Process') {
            this.openModalProcess();
        } else if (this.activeTab === 'Final' || this.activeTab === 'Export') {
            this.openModalFinal(null, this.activeTab);
        } else {
            this.openModal();
        }
    },

    async updateBadgeCounts() {
        try {
            const [resInc, resProc, resFin, resExp] = await Promise.all([
                fetch('api/ird.php?action=list&tipe_ird=Incoming').then(r => r.json()),
                fetch('api/ird.php?action=list&tipe_ird=Process').then(r => r.json()),
                fetch('api/ird.php?action=list&tipe_ird=Final').then(r => r.json()),
                fetch('api/ird.php?action=list&tipe_ird=Export').then(r => r.json())
            ]);

            const bInc = document.getElementById('badge-count-incoming');
            const bProc = document.getElementById('badge-count-process');
            const bFin = document.getElementById('badge-count-final');
            const bExp = document.getElementById('badge-count-export');

            if (bInc) bInc.innerText = (resInc.data || []).length;
            if (bProc) bProc.innerText = (resProc.data || []).length;
            if (bFin) bFin.innerText = (resFin.data || []).length;
            if (bExp) bExp.innerText = (resExp.data || []).length;
        } catch (e) { }
    },

    onSearchInput(kw) {
        this.searchKeyword = kw.trim();
        this.loadTable();
    },

    onFilterKategori(kat) {
        this.filterKategori = kat;
        this.loadTable();
    },

    onFilterSupplier(supId) {
        this.filterSupplier = supId;
        this.loadTable();
    },

    async loadTable() {
        const tbody = document.getElementById('ird-table-body');
        if (!tbody) return;

        let url = `api/ird.php?action=list&tipe_ird=${encodeURIComponent(this.activeTab)}`;
        if (this.searchKeyword) url += `&keyword=${encodeURIComponent(this.searchKeyword)}`;
        if (this.filterKategori) url += `&kategori=${encodeURIComponent(this.filterKategori)}`;
        if (this.filterSupplier) url += `&supplier_id=${encodeURIComponent(this.filterSupplier)}`;

        try {
            const res = await fetch(url);
            const json = await res.json();

            if (!json.success || !json.data.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center p-8 text-slate-400">
                            <i class="fa-regular fa-folder-open text-3xl mb-2 text-slate-300"></i>
                            <p class="font-medium">Belum ada master IRD ${this.activeTab} yang terdaftar.</p>
                        </td>
                    </tr>
                `;
                return;
            }

            const canEdit = canEditIrd();

            tbody.innerHTML = json.data.map((item, idx) => {
                const totalPoints = Array.isArray(item.point_checks) ? item.point_checks.length : 0;
                const totalPhotos = Array.isArray(item.illustrations) ? item.illustrations.length : 0;

                const formBadgeColor = this.activeTab === 'Process' ? 'bg-indigo-100 text-indigo-800 border-indigo-200' :
                                       this.activeTab === 'Final' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                                       this.activeTab === 'Export' ? 'bg-purple-100 text-purple-800 border-purple-200' :
                                       'bg-blue-100 text-blue-800 border-blue-200';

                return `
                    <tr class="hover:bg-slate-50 transition-colors">
                        <td class="px-4 py-3.5 text-center font-bold text-slate-500">${idx + 1}</td>
                        <td class="px-4 py-3.5">
                            <span class="inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${formBadgeColor}">
                                ${esc(item.form_code || '-')}
                            </span>
                        </td>
                        <td class="px-4 py-3.5 font-bold text-slate-800">
                            <div class="truncate max-w-xs" title="${esc(item.product_name)}">
                                ${esc(item.product_name)}
                            </div>
                        </td>
                        <td class="px-4 py-3.5 font-mono text-xs text-slate-600">
                            ${esc(item.product_no || '-')}
                        </td>
                        <td class="px-4 py-3.5 text-xs text-slate-600 font-medium">
                            ${esc(item.supplier_name || '-')}
                        </td>
                        <td class="px-4 py-3.5 text-center">
                            <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                                ${totalPoints} Poin
                            </span>
                        </td>
                        <td class="px-4 py-3.5 text-center">
                            ${totalPhotos > 0 ? `
                                <button type="button" onclick="Views.IRD.previewIllustrations(${item.id})" class="px-2 py-1 bg-blue-50 text-blue-700 rounded-md text-xs font-bold hover:bg-blue-100 flex items-center justify-center gap-1 mx-auto">
                                    <i class="fa-solid fa-image"></i> ${totalPhotos} Foto
                                </button>
                            ` : `<span class="text-xs text-slate-400 italic">-</span>`}
                        </td>
                        <td class="px-4 py-3.5 text-center">
                            <div class="flex items-center justify-center gap-1">
                                <button onclick="Views.IRD.openSheetModal(${item.id})" 
                                        class="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold border border-blue-200 flex items-center gap-1 transition-colors" 
                                        title="Buka Dokumen Cetak Lembar IRD">
                                    <i class="fa-solid fa-file-invoice text-blue-600"></i> Lembar IRD
                                </button>
                                ${canEdit ? `
                                    <button onclick="Views.IRD.editIrd(${item.id})" 
                                            class="text-slate-600 hover:text-blue-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors" title="Edit Master IRD">
                                        <i class="fa-solid fa-pen-to-square"></i>
                                    </button>
                                    <button onclick="Views.IRD.duplicateIrd(${item.id})" 
                                            class="text-slate-600 hover:text-emerald-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors" title="Duplikat IRD">
                                        <i class="fa-solid fa-copy"></i>
                                    </button>
                                    <button onclick="Views.IRD.deleteIrd(${item.id})" 
                                            class="text-slate-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 transition-colors ml-0.5" title="Hapus Master IRD">
                                        <i class="fa-solid fa-trash-can"></i>
                                    </button>
                                ` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="8" class="text-center p-6 text-red-500">Error memuat data: ${e.message}</td></tr>`;
        }
    },

    async editIrd(id) {
        const item = (await fetch(`api/ird.php?action=get&id=${id}`).then(r => r.json())).data;
        if (!item) return;
        const tipe = (item.tipe_ird || '').toLowerCase();
        if (tipe === 'process') this.openModalProcess(id);
        else if (tipe === 'final' || tipe === 'export') this.openModalFinal(id, tipe === 'export' ? 'Export' : 'Final');
        else this.openModal(id);
    },

    // -------------------------------------------------------------
    // 5. MASTER IRD INCOMING MODAL (FORM-QC-01 REV.03)
    // -------------------------------------------------------------
    async openModal(irdId = null) {
        let ird = null;
        if (irdId) {
            const res = await fetch(`api/ird.php?action=get&id=${irdId}`);
            const data = await res.json();
            if (data.success) ird = data.data;
        }

        const incomingItems = App.cache.incomingItems || [];
        const initialIllustrations = ird?.illustrations || [];
        this.tempIllustrations = [...initialIllustrations];

        Swal.fire({
            title: ird ? 'Edit Master IRD Incoming' : 'Tambah Master IRD Incoming Baru',
            width: '900px',
            html: `
                <div class="text-left space-y-4 max-h-[78vh] overflow-y-auto px-1">
                    <input type="hidden" id="form-ird-id" value="${ird ? ird.id : ''}">
                    <input type="hidden" id="form-ird-tipe" value="Incoming">

                    <!-- IDENTITAS DOKUMEN & ITEM -->
                    <div class="bg-blue-50/50 border border-blue-200 rounded-xl p-4 space-y-3">
                        <div class="flex justify-between items-center border-b border-blue-200/60 pb-2">
                            <span class="text-xs font-bold uppercase text-blue-900 tracking-wider">Identitas Item & Dokumen (FORM-QC-01)</span>
                            <span class="text-xs font-mono font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">FORM-QC-01 REV.03</span>
                        </div>

                        <div id="incoming-item-search-wrapper" class="relative">
                            <label class="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                                Pilih Dari Database Incoming (Searchable & Suggest)
                            </label>
                            <div class="relative">
                                <input
                                    id="form-ird-search-item"
                                    type="text"
                                    autocomplete="off"
                                    value="${ird && ird.product_name ? esc(ird.product_name + (ird.product_no ? ' | ' + ird.product_no : '') + (ird.supplier_name ? ' | ' + ird.supplier_name : '')) : ''}"
                                    placeholder="Ketik nama item, nomor item, atau supplier..."
                                    onfocus="Views.IRD.showIncomingSuggestions(this.value)"
                                    oninput="Views.IRD.showIncomingSuggestions(this.value)"
                                    class="w-full pl-3.5 pr-8 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all bg-white placeholder:text-slate-400">
                                <button type="button" onclick="Views.IRD.clearIncomingSelection()" class="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-sm" title="Hapus pilihan">
                                    <i class="fa-solid fa-xmark"></i>
                                </button>
                            </div>

                            <div
                                id="incoming-suggestions-panel"
                                class="hidden absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto z-[99999] text-left divide-y divide-slate-100">
                            </div>

                            <input type="hidden" id="form-ird-item-id" value="${ird ? (ird.item_id || '') : ''}">
                            <input type="hidden" id="form-ird-supplier-id" value="${ird ? (ird.supplier_id || '') : ''}">
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Nama Produk / Item <span class="text-red-500">*</span></label>
                                <input id="form-ird-product-name" type="text" value="${ird ? esc(ird.product_name) : ''}" placeholder="Contoh: ABS TOYOLAC 450G-20S" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Nomor Item / Part No</label>
                                <input id="form-ird-product-no" type="text" value="${ird ? esc(ird.product_no) : '-'}" placeholder="Contoh: 450G-20S atau -" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Supplier / Subcont</label>
                                <input id="form-ird-supplier-name" type="text" value="${ird ? esc(ird.supplier_name) : ''}" placeholder="Nama Supplier" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Kategori Item</label>
                                <select id="form-ird-kategori" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 bg-white">
                                    <option value="Material" ${ird && ird.kategori === 'Material' ? 'selected' : ''}>Material</option>
                                    <option value="Subpart" ${ird && ird.kategori === 'Subpart' ? 'selected' : ''}>Subpart</option>
                                    <option value="Part" ${ird && ird.kategori === 'Part' ? 'selected' : ''}>Part</option>
                                </select>
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Instrument Inspection</label>
                                <div class="w-full px-3 py-2 border border-dashed border-slate-300 rounded-lg text-xs text-slate-500 bg-slate-100 mt-1">
                                    Diisi di Laporan Harian Incoming
                                </div>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-blue-200/50">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">No. Revisi</label>
                                <input id="form-ird-rev-no" type="text" value="${ird ? esc(ird.rev_no) : '00'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-mono">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Catatan Revisi</label>
                                <input id="form-ird-rev-note" type="text" value="${ird ? esc(ird.rev_note) : 'Pembuatan Pertama'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Tanggal Revisi</label>
                                <input id="form-ird-rev-date" type="date" value="${ird ? ird.rev_date : new Date().toLocaleDateString('en-CA')}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                        </div>
                    </div>

                    <!-- FOTO ILUSTRASI PRODUK / KEMASAN / LABEL -->
                    <div class="bg-slate-50 border rounded-xl p-4 space-y-3">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-xs font-bold uppercase text-slate-800">Foto Ilustrasi Produk / Kemasan / Label Standar</span>
                                <p class="text-[11px] text-slate-500">Foto panduan fisik standar kemasan dan label untuk operator incoming.</p>
                            </div>
                            <label class="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-upload"></i> Upload Foto
                                <input type="file" accept="image/*" class="hidden" onchange="Views.IRD.handleUploadImage(event)">
                            </label>
                        </div>
                        <div id="ird-illustrations-gallery" class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                        </div>
                    </div>

                    <!-- TABEL POIN PEMERIKSAAN STANDAR (FORM-QC-01) -->
                    <div class="border rounded-xl p-4 bg-white shadow-xs space-y-3">
                        <div class="flex items-center justify-between border-b pb-2">
                            <div>
                                <span class="text-xs font-extrabold uppercase text-slate-800">Poin Pemeriksaan Mutu (Table Item Checked)</span>
                                <p class="text-[11px] text-blue-700 mt-0.5">
                                    <i class="fa-solid fa-circle-info mr-1"></i>
                                    Klik tombol <b>"+ Tambah Standar"</b> di bawah standar untuk membuat sub-spesifikasi (baris merge pada lembar IRD).
                                </p>
                            </div>
                            <button type="button" onclick="Views.IRD.addPointRow()" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5">
                                <i class="fa-solid fa-plus"></i> Tambah Baris Poin
                            </button>
                        </div>

                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs border border-slate-200 rounded-lg">
                                <thead class="bg-slate-100 text-slate-700 font-bold border-b">
                                    <tr>
                                        <th class="px-2 py-2 w-10 text-center">No</th>
                                        <th class="px-2 py-2 w-44">Item Checked</th>
                                        <th class="px-2 py-2 w-32">Methode</th>
                                        <th class="px-2 py-2">Standard Spesifikasi / Kriteria (Klik + Standar untuk merger)</th>
                                        <th class="px-2 py-2 w-20 text-center">Sample</th>
                                        <th class="px-2 py-2 w-12 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody id="ird-points-tbody" class="divide-y divide-slate-100">
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- CATATAN DOKUMEN -->
                    <div class="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-2.5 text-xs text-slate-500 flex items-center gap-2">
                        <i class="fa-solid fa-circle-info text-blue-500"></i>
                        <span>Catatan (Note) &amp; No. Instrument Inspection hanya diisi saat pengisian <b>Laporan Harian Incoming</b>.</span>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Master IRD',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            didOpen: () => {
                Views.IRD.renderGallery();
                const tbody = document.getElementById('ird-points-tbody');
                tbody.innerHTML = '';

                const points = ird?.point_checks || [];
                if (points.length > 0 && Array.isArray(points)) {
                    points.forEach(p => {
                        Views.IRD.addPointRow(p.item_checked, p.methode, p.standard, p.sample_count || 5, p.standards || null);
                    });
                } else {
                    Views.IRD.addPointRow('Grade Material', 'Visual', 'ABS 450S-20S', 5);
                    Views.IRD.addPointRow('Warna', 'Visual', 'NATURAL (compare sample material)', 5);
                    Views.IRD.addPointRow('Kemasan', 'Visual', 'Tidak rusak/sobek', 5);
                    Views.IRD.addPointRow('Kondisi Material', 'Visual', 'Tidak basah\nTidak Kotor\nTidak terkontaminasi', 5);
                    Views.IRD.addPointRow('CoA/Mill Sheet', 'Visual', 'Sesuai standar spec CoA', 5);
                }
            },
            preConfirm: () => {
                const id = document.getElementById('form-ird-id').value;
                const product_name = document.getElementById('form-ird-product-name').value.trim();
                const product_no = document.getElementById('form-ird-product-no').value.trim();
                const supplier_name = document.getElementById('form-ird-supplier-name').value.trim();
                const kategori = document.getElementById('form-ird-kategori').value;
                const instrument_inspection = document.getElementById('form-ird-instrument')?.value.trim() || '';
                const rev_no = document.getElementById('form-ird-rev-no').value.trim();
                const rev_note = document.getElementById('form-ird-rev-note').value.trim();
                const rev_date = document.getElementById('form-ird-rev-date').value;
                const note = document.getElementById('form-ird-note')?.value.trim() || '';
                const item_id = document.getElementById('form-ird-item-id')?.value;

                if (!product_name) {
                    Swal.showValidationMessage('Nama Produk wajib diisi!');
                    return false;
                }

                const rows = document.querySelectorAll('#ird-points-tbody tr.point-row, #ird-points-tbody tr.ird-point-row');
                if (rows.length === 0) {
                    Swal.showValidationMessage('Minimal harus ada 1 poin pemeriksaan!');
                    return false;
                }

                const point_checks = [];
                rows.forEach((tr, idx) => {
                    const item_checked = tr.querySelector('.point-item, .point-item-checked')?.value.trim() || '';
                    const methode = tr.querySelector('.point-methode')?.value.trim() || 'Visual';
                    const sample_count = parseInt(tr.querySelector('.point-sample, .point-sample-count')?.value) || 5;

                    const subRows = tr.querySelectorAll('.sub-std-row');
                    const standards = [];
                    subRows.forEach(sr => {
                        const rawStdVal = sr.querySelector('.sub-std-val, .point-std')?.value.trim() || '';
                        const stdVal = rawStdVal || (subRows.length > 1 ? '-' : '');
                        if (stdVal) {
                            const rule = parseStandardRule(stdVal);
                            const minRaw = sr.dataset.min;
                            const maxRaw = sr.dataset.max;
                            const targetRaw = sr.dataset.target;
                            const stdType = sr.dataset.stdtype || rule.type || 'visual';
                            const minVal = (minRaw !== '' && minRaw !== undefined) ? parseFloat(minRaw) : rule.min;
                            const maxVal = (maxRaw !== '' && maxRaw !== undefined) ? parseFloat(maxRaw) : rule.max;
                            const targetVal = (targetRaw !== '' && targetRaw !== undefined) ? parseFloat(targetRaw) : rule.target;
                            standards.push({
                                standard: stdVal,
                                min: isNaN(minVal) ? rule.min : minVal,
                                max: isNaN(maxVal) ? rule.max : maxVal,
                                target: isNaN(targetVal) ? rule.target : targetVal,
                                type: stdType,
                                badge: (minVal !== null && maxVal !== null && !isNaN(minVal) && !isNaN(maxVal)) ? `Range: [${minVal} ~ ${maxVal}]` : rule.badge
                            });
                        }
                    });

                    const standard_str = standards.map(s => s.standard).join('\n') || (subRows[0]?.querySelector('.sub-std-val, .point-std')?.value.trim() || '');

                    point_checks.push({
                        no: idx + 1,
                        item_checked,
                        methode,
                        standard: standard_str,
                        standards: standards,
                        sample_count
                    });
                });

                return {
                    id,
                    tipe_ird: 'Incoming',
                    item_id: item_id || null,
                    product_name,
                    product_no,
                    supplier_name,
                    kategori,
                    form_code: 'FORM-QC-01 REV.03',
                    instrument_inspection,
                    rev_no,
                    rev_note,
                    rev_date,
                    note,
                    illustrations: Views.IRD.tempIllustrations,
                    point_checks,
                    status: 'Aktif'
                };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                Swal.showLoading();
                const res = await fetch('api/ird.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const json = await res.json();
                if (json.success) {
                    Swal.fire('Berhasil', json.message, 'success');
                    await Views.IRD.loadTable();
                    Views.IRD.updateBadgeCounts();
                } else {
                    Swal.fire('Gagal', json.message, 'error');
                }
            }
        });
    },

    onSelectIncomingItem(itemId) {
        if (!itemId) return;
        const item = (App.cache.incomingItems || []).find(it => String(it.id) === String(itemId));
        if (!item) return;

        const nameInput = document.getElementById('form-ird-product-name');
        const noInput = document.getElementById('form-ird-product-no');
        const supInput = document.getElementById('form-ird-supplier-name');
        const katInput = document.getElementById('form-ird-kategori');

        if (nameInput) nameInput.value = item.nama_item || '';
        if (noInput) noInput.value = item.nomor_item || '-';
        if (supInput) supInput.value = item.nama_supplier || '';
        if (katInput) katInput.value = item.kategori || 'Material';
    },

    // -------------------------------------------------------------
    // 6. MASTER IRD PROCESS MODAL (FORM-QC-02 REV: 03)
    // -------------------------------------------------------------
    async openModalProcess(irdId = null) {
        let ird = null;
        if (irdId) {
            const res = await fetch(`api/ird.php?action=get&id=${irdId}`);
            const data = await res.json();
            if (data.success) ird = data.data;
        }

        const parts = App.cache.partsReguler || [];
        const initialDrawings = ird?.illustrations || (irdId ? [] : ['uploads/ird/cover_fuel_tank_sketch.jpg']);
        this.tempProcessDrawings = [...initialDrawings];

        const formCode = ird?.form_code || 'Form-QC-02';
        const revNo = ird?.rev_no || '03';
        const formTanggal = ird?.form_tanggal || '23/03/2022';
        const hal = ird?.hal || '1/1';
        const mesinTonase = ird?.mesin_tonase || '150 Ton';
        const prosesName = ird?.proses_name || 'Injection';
        const isCustomProcess = !['Injection', 'Assembly'].includes(prosesName);

        Swal.fire({
            title: ird ? 'Edit Master IRD Process (Form-QC-02)' : 'Tambah Master IRD Process (Form-QC-02)',
            width: '980px',
            html: `
                <div class="text-left space-y-4 max-h-[80vh] overflow-y-auto px-1">
                    <input type="hidden" id="proc-ird-id" value="${ird ? ird.id : ''}">
                    <input type="hidden" id="proc-part-id" value="${ird ? (ird.item_id || '') : ''}">

                    <!-- 1. INFORMASI FORM DOKUMEN RESMI (KANAN ATAS DOKUMEN) -->
                    <div class="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-3">
                        <div class="flex justify-between items-center border-b border-indigo-200/80 pb-2">
                            <span class="text-xs font-bold uppercase text-indigo-900 tracking-wider flex items-center gap-1.5">
                                <i class="fa-solid fa-file-lines text-indigo-600"></i> Informasi Dokumen Form (Header Kanan Atas)
                            </span>
                            <span class="text-xs font-mono font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">FORM-QC-02</span>
                        </div>

                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">No. Dok</label>
                                <input id="proc-form-code" type="text" value="${esc(formCode)}" placeholder="Form-QC-02" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono font-bold">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Rev</label>
                                <input id="proc-rev-no" type="text" value="${esc(revNo)}" placeholder="03" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono font-bold">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Tanggal</label>
                                <input id="proc-form-tanggal" type="text" value="${esc(formTanggal)}" placeholder="23/03/2022" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Hal</label>
                                <input id="proc-hal" type="text" value="${esc(hal)}" placeholder="1/1" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono">
                            </div>
                        </div>
                    </div>

                    <!-- 2. IDENTITAS PART & PROSES -->
                    <div class="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
                        <span class="text-xs font-bold uppercase text-slate-800 tracking-wider block border-b pb-2">
                            Identitas Part & Parameter Mesin
                        </span>

                        <div id="proc-part-search-wrapper" class="relative">
                            <label class="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                                Pilih Dari Database Part Reguler (Searchable & Suggest)
                            </label>
                            <div class="relative">
                                <input
                                    id="proc-search-part"
                                    type="text"
                                    autocomplete="off"
                                    value="${ird && ird.product_name ? esc(ird.product_name + (ird.product_no ? ' | ' + ird.product_no : '') + (ird.supplier_name ? ' | ' + ird.supplier_name : '')) : ''}"
                                    placeholder="Ketik nama part, nomor part, customer, atau mold..."
                                    onfocus="Views.IRD.showProcessPartSuggestions(this.value)"
                                    oninput="Views.IRD.showProcessPartSuggestions(this.value)"
                                    class="w-full pl-3.5 pr-8 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-white placeholder:text-slate-400">
                                <button type="button" onclick="Views.IRD.clearProcessPartSelection()" class="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-sm" title="Hapus pilihan">
                                    <i class="fa-solid fa-xmark"></i>
                                </button>
                            </div>

                            <div
                                id="proc-suggestions-panel"
                                class="hidden absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto z-[99999] text-left divide-y divide-slate-100">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Nama Part <span class="text-red-500">*</span></label>
                                <input id="proc-nama-part" type="text" value="${ird ? esc(ird.product_name) : 'COVER, FUEL TANK'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Nomor Part</label>
                                <input id="proc-nomor-part" type="text" value="${ird ? esc(ird.product_no) : '17575-K2S -N801'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-mono">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Customer</label>
                                <input id="proc-customer" type="text" value="${ird ? esc(ird.supplier_name) : 'PT ASTRA HONDA MOTOR'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Mesin (Tonase)</label>
                                <input id="proc-mesin-tonase" type="text" value="${esc(mesinTonase)}" placeholder="Contoh: 150 Ton / MC 01 (150T)" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Proses</label>
                                <div class="flex gap-1.5 mt-1">
                                    <select id="proc-proses-select" onchange="Views.IRD.onProcessTypeChange(this.value)" class="w-full px-2.5 py-2 border rounded-lg text-sm bg-white">
                                        <option value="Injection" ${(!isCustomProcess && prosesName === 'Injection') ? 'selected' : ''}>Injection</option>
                                        <option value="Assembly" ${(!isCustomProcess && prosesName === 'Assembly') ? 'selected' : ''}>Assembly</option>
                                        <option value="manual" ${isCustomProcess ? 'selected' : ''}>+ Tambah Manual...</option>
                                    </select>
                                    <input id="proc-proses-manual" type="text" placeholder="Nama proses..." value="${isCustomProcess ? esc(prosesName) : ''}" 
                                           class="${isCustomProcess ? '' : 'hidden'} w-full px-2.5 py-2 border rounded-lg text-sm">
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- 3. DRAWING / SKETS PART -->
                    <div class="bg-slate-50 border rounded-xl p-4 space-y-3">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-xs font-bold uppercase text-slate-800">Drawing / Skets Part (Drawing Skets Penanda Titik Ukur)</span>
                                <p class="text-[11px] text-slate-500">Upload ilustrasi drawing part untuk panduan titik pemeriksaan teknis.</p>
                            </div>
                            <label class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-cloud-arrow-up"></i> Upload Drawing
                                <input type="file" accept="image/*" class="hidden" onchange="Views.IRD.handleUploadProcessDrawing(event)">
                            </label>
                        </div>
                        <div id="proc-drawing-container" class="border border-slate-200 bg-white rounded-lg p-2 min-h-24 flex items-center justify-center">
                        </div>
                    </div>

                    <!-- 4. TABEL POIN PEMERIKSAAN (A. DIMENSI & B. VISUAL) DENGAN MERGER PERSIS SEPERTI INCOMING -->
                    <div class="border rounded-xl p-4 bg-white shadow-xs space-y-4">
                        <div class="border-b pb-2">
                            <span class="text-xs font-extrabold uppercase text-slate-800 tracking-wider">
                                Poin Pemeriksaan Standar (A. Dimensi & B. Visual)
                            </span>
                            <p class="text-[11px] text-blue-700 mt-0.5">
                                <i class="fa-solid fa-circle-info mr-1"></i>
                                Bagian yang di-merge disamakan dengan IRD Incoming: <b>Gunakan baris baru (Enter)</b> pada kolom Standar untuk membuat sub-poin (rowspan merger) seperti <code>A : 6,5 ± 0,2</code>, <code>B : 6,5 ± 0,2</code> atau <code>Cav. 1 : 179 ± 2 gram</code>.
                            </p>
                        </div>

                        <!-- SECTION A. DIMENSI -->
                        <div class="space-y-2">
                            <div class="flex items-center justify-between bg-blue-50/70 p-2 rounded-lg border border-blue-200">
                                <span class="text-xs font-bold uppercase text-blue-900 tracking-wider flex items-center gap-1.5">
                                    <i class="fa-solid fa-ruler-combined text-blue-600"></i> A. DIMENSI
                                </span>
                                <button type="button" onclick="Views.IRD.addDimensiRow()" class="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-all">
                                    <i class="fa-solid fa-plus"></i> Tambah Poin Dimensi
                                </button>
                            </div>

                            <div class="overflow-x-auto">
                                <table class="w-full text-left text-xs border border-slate-200 rounded-lg">
                                    <thead class="bg-slate-100 text-slate-700 font-bold border-b">
                                        <tr>
                                            <th class="px-2 py-2 w-10 text-center">No</th>
                                            <th class="px-2 py-2 w-40">Point Cek</th>
                                            <th class="px-2 py-2 w-32">Alat Ukur</th>
                                            <th class="px-2 py-2">Standard / Spesifikasi (Klik + Standar untuk sub-poin)</th>
                                            <th class="px-2 py-2 w-16 text-center">Periode</th>
                                            <th class="px-2 py-2 w-10 text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody id="proc-dimensi-tbody" class="divide-y divide-slate-100">
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <!-- SECTION B. VISUAL -->
                        <div class="space-y-2 pt-2">
                            <div class="flex items-center justify-between bg-emerald-50/70 p-2 rounded-lg border border-emerald-200">
                                <span class="text-xs font-bold uppercase text-emerald-900 tracking-wider flex items-center gap-1.5">
                                    <i class="fa-solid fa-eye text-emerald-600"></i> B. VISUAL
                                </span>
                                <button type="button" onclick="Views.IRD.addVisualRow()" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-all">
                                    <i class="fa-solid fa-plus"></i> Tambah Poin Visual
                                </button>
                            </div>

                            <div class="overflow-x-auto">
                                <table class="w-full text-left text-xs border border-slate-200 rounded-lg">
                                    <thead class="bg-slate-100 text-slate-700 font-bold border-b">
                                        <tr>
                                            <th class="px-2 py-2 w-10 text-center">No</th>
                                            <th class="px-2 py-2 w-44">Point Cek</th>
                                            <th class="px-2 py-2 w-32">Alat Ukur / Metode</th>
                                            <th class="px-2 py-2">Standard / Spesifikasi (Klik + Standar untuk sub-poin)</th>
                                            <th class="px-2 py-2 w-16 text-center">Periode</th>
                                            <th class="px-2 py-2 w-10 text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody id="proc-visual-tbody" class="divide-y divide-slate-100">
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <!-- 5. C. NOTE -->
                    <div class="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-2.5 text-xs text-slate-500 flex items-center gap-2">
                        <i class="fa-solid fa-circle-info text-indigo-500"></i>
                        <span><b>C. Note (Catatan Proses)</b> tidak diisi di database, melainkan diisi saat pengisian <b>Laporan Harian</b>.</span>
                    </div>

                    <!-- 6. KOLOM REVISI (NO, TANGGAL, ITEM PERUBAHAN, PIC, SIGN) -->
                    <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div class="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span class="text-xs font-bold uppercase text-slate-800 tracking-wider">
                                Kolom Riwayat Revisi (No, Tanggal, Item Perubahan, PIC, Sign)
                            </span>
                            <button type="button" onclick="Views.IRD.addRevisionRow()" class="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-xs font-bold flex items-center gap-1">
                                <i class="fa-solid fa-plus"></i> Tambah Revisi
                            </button>
                        </div>

                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs border border-slate-200 rounded-lg bg-white">
                                <thead class="bg-slate-100 text-slate-700 font-bold border-b">
                                    <tr>
                                        <th class="px-2 py-2 w-12 text-center">No</th>
                                        <th class="px-2 py-2 w-28">Tanggal</th>
                                        <th class="px-2 py-2">Item Perubahan</th>
                                        <th class="px-2 py-2 w-24">PIC</th>
                                        <th class="px-2 py-2 w-24">Sign</th>
                                        <th class="px-2 py-2 w-10 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody id="proc-revisi-tbody" class="divide-y divide-slate-100">
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- 7. APPROVAL BOX PIC -->
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/40 p-3 rounded-xl border border-indigo-200 text-xs">
                        <div>
                            <label class="font-bold text-slate-700 block uppercase">Approved By</label>
                            <input id="proc-approved-by" type="text" value="${ird ? esc(ird.approved_by || 'Deni') : 'Deni'}" class="w-full px-2 py-1.5 border rounded text-xs mt-1">
                        </div>
                        <div>
                            <label class="font-bold text-slate-700 block uppercase">Checked By</label>
                            <input id="proc-checked-by" type="text" value="QC Lead" class="w-full px-2 py-1.5 border rounded text-xs mt-1">
                        </div>
                        <div>
                            <label class="font-bold text-slate-700 block uppercase">Inspected By</label>
                            <input id="proc-inspected-by" type="text" value="${ird ? esc(ird.inspected_by || 'QC') : 'QC'}" class="w-full px-2 py-1.5 border rounded text-xs mt-1">
                        </div>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Master IRD Process',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#4f46e5',
            didOpen: () => {
                Views.IRD.renderProcessDrawingPreview();

                const tbDim = document.getElementById('proc-dimensi-tbody');
                const tbVis = document.getElementById('proc-visual-tbody');
                const tbRev = document.getElementById('proc-revisi-tbody');

                tbDim.innerHTML = '';
                tbVis.innerHTML = '';
                tbRev.innerHTML = '';

                const points = ird?.point_checks || [];
                if (points.length > 0 && Array.isArray(points)) {
                    points.forEach(p => {
                        const cat = (p.category || 'Dimensi');
                        if (cat === 'Visual') {
                            Views.IRD.addVisualRow(p.item_checked, p.methode, p.standard, p.period || 'N1', p.standards || p.sub_points || null);
                        } else {
                            Views.IRD.addDimensiRow(p.item_checked, p.methode, p.standard, p.period || 'N1', p.standards || p.sub_points || null);
                        }
                    });
                } else {
                    // Seed standard Form-QC-02 points
                    Views.IRD.addDimensiRow('Jarak', 'CMM', '336,4 ± 2', 'N1');
                    Views.IRD.addDimensiRow('Slot', 'D. Caliper', 'A : 6,5 ± 0,2\nB : 6,5 ± 0,2\nA : 8,5 ± 0,2\nB : 8,5 ± 0,2', 'N1');
                    Views.IRD.addDimensiRow('Slot', 'D. Caliper', 'A : 6,5 ± 0,2\nB : 6,5 ± 0,2\nA : 8,5 ± 0,2\nB : 8,5 ± 0,2', 'N1');
                    Views.IRD.addDimensiRow('Jarak', 'D. Caliper', '0,5 ± 0,1', 'N1');
                    Views.IRD.addDimensiRow('Diameter', 'D. Caliper', 'A : ø5 +0/-0.2\nB : ø5 +0/-0.2', 'N1');
                    Views.IRD.addDimensiRow('Thickness', 'D. Caliper', '2,0 ± 0,1', 'N1');
                    Views.IRD.addDimensiRow('Berat', 'Timbangan Digital', 'Cav. 1 : 179 ± 2 gram\nCav. 2 : 178 ± 2 gram', 'N1');

                    Views.IRD.addVisualRow('Emboss Name Plate', 'Visual', 'Terdapat Emboss Name Plate (Tidak weldline, step/gap, flash, dll.)', 'N1');
                    Views.IRD.addVisualRow('Emboss part number area core', 'Visual', '17575-K2S -N801', 'N1');
                    Views.IRD.addVisualRow('Material', 'Mill sheet / COA', 'PP API-3704 NCD01 or PP BI32AN or PP AP03B', 'N1');
                    Views.IRD.addVisualRow('Warna', 'Visual', 'Hitam', 'N1');
                    Views.IRD.addVisualRow('Appearance', 'Visual', 'Refer to approval sample, Area Locking tidak tajam, whitemark dan berfungsi dengan baik', 'N1');
                }

                // Render Kolom Revisi
                const revisiList = (ird?.kolom_revisi && Array.isArray(ird.kolom_revisi) && ird.kolom_revisi.length > 0)
                    ? ird.kolom_revisi
                    : [{ no: '00', tanggal: '22/04/2026', item_perubahan: 'Pembuatan pertama', pic: 'Lutfi', sign: 'Lutfi' }];

                revisiList.forEach(r => Views.IRD.addRevisionRow(r.no, r.tanggal, r.item_perubahan, r.pic, r.sign));
            },
            preConfirm: () => {
                const id = document.getElementById('proc-ird-id').value;
                const item_id = document.getElementById('proc-part-id')?.value;
                const form_code = document.getElementById('proc-form-code').value.trim() || 'Form-QC-02';
                const rev_no = document.getElementById('proc-rev-no').value.trim() || '03';
                const form_tanggal = document.getElementById('proc-form-tanggal').value.trim() || '23/03/2022';
                const hal = document.getElementById('proc-hal').value.trim() || '1/1';

                const product_name = document.getElementById('proc-nama-part').value.trim();
                const product_no = document.getElementById('proc-nomor-part').value.trim();
                const supplier_name = document.getElementById('proc-customer').value.trim();
                const mesin_tonase = document.getElementById('proc-mesin-tonase').value.trim();

                const prosesSel = document.getElementById('proc-proses-select').value;
                const proses_name = prosesSel === 'manual' ? document.getElementById('proc-proses-manual').value.trim() : prosesSel;

                const note = document.getElementById('proc-note')?.value.trim() || '';
                const approved_by = document.getElementById('proc-approved-by').value.trim() || 'Deni';
                const inspected_by = document.getElementById('proc-inspected-by').value.trim() || 'QC';

                if (!product_name) {
                    Swal.showValidationMessage('Nama Part wajib diisi!');
                    return false;
                }

                // Parse Dimensi rows
                const point_checks = [];
                let pointCounter = 1;

                document.querySelectorAll('#proc-dimensi-tbody tr.dimensi-row').forEach(tr => {
                    const item_checked = tr.querySelector('.point-item')?.value.trim() || '';
                    const methode = tr.querySelector('.point-tool')?.value.trim() || 'D. Caliper';
                    const period = tr.querySelector('.point-period')?.value.trim() || 'N1';

                    const subRows = tr.querySelectorAll('.sub-std-row');
                    const standards = [];
                    const sub_points = [];
                    subRows.forEach(sr => {
                        const rawStdVal = sr.querySelector('.sub-std-val, .point-std')?.value.trim() || '';
                        const stdVal = rawStdVal || (subRows.length > 1 ? '-' : '');
                        if (stdVal) {
                            const rule = parseStandardRule(stdVal);
                            const minRaw = sr.dataset.min;
                            const maxRaw = sr.dataset.max;
                            const targetRaw = sr.dataset.target;
                            const stdType = sr.dataset.stdtype || rule.type || 'visual';
                            const minVal = (minRaw !== '' && minRaw !== undefined) ? parseFloat(minRaw) : rule.min;
                            const maxVal = (maxRaw !== '' && maxRaw !== undefined) ? parseFloat(maxRaw) : rule.max;
                            const targetVal = (targetRaw !== '' && targetRaw !== undefined) ? parseFloat(targetRaw) : rule.target;
                            standards.push({
                                standard: stdVal,
                                min: isNaN(minVal) ? rule.min : minVal,
                                max: isNaN(maxVal) ? rule.max : maxVal,
                                target: isNaN(targetVal) ? rule.target : targetVal,
                                type: stdType,
                                badge: (minVal !== null && maxVal !== null && !isNaN(minVal) && !isNaN(maxVal)) ? `Range: [${minVal} ~ ${maxVal}]` : rule.badge
                            });
                            const match = stdVal.match(/^([A-Za-z0-9\.\s]+)\s*[:=]\s*(.+)$/);
                            sub_points.push({
                                label: match ? match[1].trim() : '',
                                standard: match ? match[2].trim() : stdVal,
                                methode,
                                period,
                                min: isNaN(minVal) ? rule.min : minVal,
                                max: isNaN(maxVal) ? rule.max : maxVal
                            });
                        }
                    });

                    const standard_str = standards.map(s => s.standard).join('\n') || (subRows[0]?.querySelector('.sub-std-val, .point-std')?.value.trim() || '');

                    point_checks.push({
                        no: pointCounter++,
                        category: 'Dimensi',
                        item_checked,
                        methode,
                        standard: standard_str,
                        standards,
                        period,
                        sub_points
                    });
                });

                // Parse Visual rows
                document.querySelectorAll('#proc-visual-tbody tr.visual-row').forEach(tr => {
                    const item_checked = tr.querySelector('.point-item')?.value.trim() || '';
                    const methode = tr.querySelector('.point-tool')?.value.trim() || 'Visual';
                    const period = tr.querySelector('.point-period')?.value.trim() || 'N1';

                    const subRows = tr.querySelectorAll('.sub-std-row');
                    const standards = [];
                    const sub_points = [];
                    subRows.forEach(sr => {
                        const rawStdVal = sr.querySelector('.sub-std-val, .point-std')?.value.trim() || '';
                        const stdVal = rawStdVal || (subRows.length > 1 ? '-' : '');
                        if (stdVal) {
                            const rule = parseStandardRule(stdVal);
                            const minRaw = sr.dataset.min;
                            const maxRaw = sr.dataset.max;
                            const targetRaw = sr.dataset.target;
                            const stdType = sr.dataset.stdtype || rule.type || 'visual';
                            const minVal = (minRaw !== '' && minRaw !== undefined) ? parseFloat(minRaw) : rule.min;
                            const maxVal = (maxRaw !== '' && maxRaw !== undefined) ? parseFloat(maxRaw) : rule.max;
                            const targetVal = (targetRaw !== '' && targetRaw !== undefined) ? parseFloat(targetRaw) : rule.target;
                            standards.push({
                                standard: stdVal,
                                min: isNaN(minVal) ? rule.min : minVal,
                                max: isNaN(maxVal) ? rule.max : maxVal,
                                target: isNaN(targetVal) ? rule.target : targetVal,
                                type: stdType,
                                badge: (minVal !== null && maxVal !== null && !isNaN(minVal) && !isNaN(maxVal)) ? `Range: [${minVal} ~ ${maxVal}]` : rule.badge
                            });
                            const match = stdVal.match(/^([A-Za-z0-9\.\s]+)\s*[:=]\s*(.+)$/);
                            sub_points.push({
                                label: match ? match[1].trim() : '',
                                standard: match ? match[2].trim() : stdVal,
                                methode,
                                period,
                                min: isNaN(minVal) ? rule.min : minVal,
                                max: isNaN(maxVal) ? rule.max : maxVal
                            });
                        }
                    });

                    const standard_str = standards.map(s => s.standard).join('\n') || (subRows[0]?.querySelector('.sub-std-val, .point-std')?.value.trim() || '');

                    point_checks.push({
                        no: pointCounter++,
                        category: 'Visual',
                        item_checked,
                        methode,
                        standard: standard_str,
                        standards,
                        period,
                        sub_points
                    });
                });

                if (point_checks.length === 0) {
                    Swal.showValidationMessage('Minimal harus ada 1 poin pemeriksaan Dimensi atau Visual!');
                    return false;
                }

                // Parse Kolom Revisi rows
                const kolom_revisi = [];
                document.querySelectorAll('#proc-revisi-tbody tr.revisi-row').forEach(tr => {
                    const no = tr.querySelector('.rev-no')?.value.trim() || '00';
                    const tanggal = tr.querySelector('.rev-date')?.value.trim() || '';
                    const item_perubahan = tr.querySelector('.rev-item')?.value.trim() || '';
                    const pic = tr.querySelector('.rev-pic')?.value.trim() || '';
                    const sign = tr.querySelector('.rev-sign')?.value.trim() || pic;
                    kolom_revisi.push({ no, tanggal, item_perubahan, pic, sign });
                });

                return {
                    id,
                    tipe_ird: 'Process',
                    item_id: item_id || null,
                    product_name,
                    product_no,
                    supplier_name,
                    kategori: 'Part',
                    form_code,
                    rev_no,
                    rev_note: kolom_revisi[0]?.item_perubahan || 'Pembuatan pertama',
                    rev_date: kolom_revisi[0]?.tanggal || '2026-04-22',
                    form_tanggal,
                    hal,
                    mesin_tonase,
                    proses_name,
                    approved_by,
                    inspected_by,
                    instrument_inspection: 'CMM, D. Caliper, Timbangan Digital, Visual',
                    note,
                    illustrations: Views.IRD.tempProcessDrawings,
                    point_checks,
                    kolom_revisi,
                    status: 'Aktif'
                };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                Swal.showLoading();
                const res = await fetch('api/ird.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const json = await res.json();
                if (json.success) {
                    Swal.fire('Berhasil', json.message, 'success');
                    await Views.IRD.loadTable();
                    Views.IRD.updateBadgeCounts();
                } else {
                    Swal.fire('Gagal', json.message, 'error');
                }
            }
        });
    },

    onProcessTypeChange(val) {
        const manualInput = document.getElementById('proc-proses-manual');
        if (!manualInput) return;
        if (val === 'manual') {
            manualInput.classList.remove('hidden');
            manualInput.focus();
        } else {
            manualInput.classList.add('hidden');
        }
    },

    onSelectProcessPart(partId) {
        if (!partId) return;
        const p = (App.cache.partsReguler || []).find(it => String(it.id) === String(partId));
        if (!p) return;

        const nameInput = document.getElementById('proc-nama-part');
        const noInput = document.getElementById('proc-nomor-part');
        const custInput = document.getElementById('proc-customer');

        if (nameInput) nameInput.value = p.nama_part || '';
        if (noInput) noInput.value = p.nomor_part || '';
        if (custInput) custInput.value = p.nama_customer || '';
    },

    addDimensiRow(item = 'Slot A', tool = 'D. Caliper', std = '6,5 ± 0,2', period = 'N1', standards = null) {
        const tbody = document.getElementById('proc-dimensi-tbody');
        if (!tbody) return;

        let stdList = [];
        if (Array.isArray(standards) && standards.length > 0) {
            stdList = standards;
        } else if (Array.isArray(std) && std.length > 0) {
            stdList = std;
        } else if (typeof std === 'string' && std.trim()) {
            stdList = std.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
        if (stdList.length === 0) stdList = [''];

        const tr = document.createElement('tr');
        tr.className = 'dimensi-row hover:bg-slate-50 transition-colors';
        tr.innerHTML = `
            <td class="px-2 py-2 text-center align-top font-bold text-slate-500 row-num pt-3"></td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(item)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Slot, Jarak, Diameter" class="point-item w-full px-2 py-1.5 border rounded text-xs font-semibold">
            </td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(tool)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="D. Caliper / CMM" class="point-tool w-full px-2 py-1.5 border rounded text-xs">
            </td>
            <td class="px-2 py-2 align-top">
                <div class="standards-container space-y-1.5">
                    <div class="sub-standards-list space-y-1.5">
                        ${stdList.map(s => this.renderSubStandardHtml(s, stdList.length > 1, 'numeric')).join('')}
                    </div>
                    <button type="button" onclick="Views.IRD.addSubStandard(this)" class="mt-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-all">
                        <i class="fa-solid fa-plus text-[10px]"></i> Tambah Standar
                    </button>
                </div>
            </td>
            <td class="px-2 py-2 align-top text-center">
                <input type="text" value="${esc(period)}" placeholder="N1" class="point-period w-14 px-1 py-1.5 border rounded text-xs text-center font-bold">
            </td>
            <td class="px-2 py-2 align-top text-center pt-2.5">
                <button type="button" onclick="this.closest('.dimensi-row').remove(); Views.IRD.renumberProcessTables();" class="p-1.5 text-red-500 hover:text-red-700 rounded">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
        this.renumberProcessTables();
    },

    addVisualRow(item = 'Appearance', tool = 'Visual', std = 'Refer to approval sample', period = 'N1', standards = null) {
        const tbody = document.getElementById('proc-visual-tbody');
        if (!tbody) return;

        let stdList = [];
        if (Array.isArray(standards) && standards.length > 0) {
            stdList = standards;
        } else if (Array.isArray(std) && std.length > 0) {
            stdList = std;
        } else if (typeof std === 'string' && std.trim()) {
            stdList = std.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
        if (stdList.length === 0) stdList = [''];

        const tr = document.createElement('tr');
        tr.className = 'visual-row hover:bg-slate-50 transition-colors';
        tr.innerHTML = `
            <td class="px-2 py-2 text-center align-top font-bold text-slate-500 row-num pt-3"></td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(item)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Warna / Appearance" class="point-item w-full px-2 py-1.5 border rounded text-xs font-semibold">
            </td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(tool)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Visual" class="point-tool w-full px-2 py-1.5 border rounded text-xs">
            </td>
            <td class="px-2 py-2 align-top">
                <div class="standards-container space-y-1.5">
                    <div class="sub-standards-list space-y-1.5">
                        ${stdList.map(s => this.renderSubStandardHtml(s, stdList.length > 1, 'visual')).join('')}
                    </div>
                    <button type="button" onclick="Views.IRD.addSubStandard(this)" class="mt-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-all">
                        <i class="fa-solid fa-plus text-[10px]"></i> Tambah Standar
                    </button>
                </div>
            </td>
            <td class="px-2 py-2 align-top text-center">
                <input type="text" value="${esc(period)}" placeholder="N1" class="point-period w-14 px-1 py-1.5 border rounded text-xs text-center font-bold">
            </td>
            <td class="px-2 py-2 align-top text-center pt-2.5">
                <button type="button" onclick="this.closest('.visual-row').remove(); Views.IRD.renumberProcessTables();" class="p-1.5 text-red-500 hover:text-red-700 rounded">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
        this.renumberProcessTables();
    },

    renumberProcessTables() {
        let counter = 1;
        document.querySelectorAll('#proc-dimensi-tbody .row-num, #proc-visual-tbody .row-num').forEach(el => {
            el.innerText = counter++;
        });
    },

    addRevisionRow(no = '00', date = '22/04/2026', item = 'Pembuatan pertama', pic = 'Lutfi', sign = 'Lutfi') {
        const tbody = document.getElementById('proc-revisi-tbody');
        if (!tbody) return;
        const tr = document.createElement('tr');
        tr.className = 'revisi-row hover:bg-slate-50';
        tr.innerHTML = `
            <td class="p-1.5 text-center">
                <input type="text" value="${esc(no)}" class="rev-no w-10 text-center border rounded py-1 px-1 font-mono font-bold">
            </td>
            <td class="p-1.5">
                <input type="text" value="${esc(date)}" placeholder="DD/MM/YYYY" class="rev-date w-full border rounded py-1 px-1.5">
            </td>
            <td class="p-1.5">
                <input type="text" value="${esc(item)}" placeholder="Deskripsi perubahan" class="rev-item w-full border rounded py-1 px-1.5">
            </td>
            <td class="p-1.5">
                <input type="text" value="${esc(pic)}" placeholder="PIC" class="rev-pic w-full border rounded py-1 px-1.5 font-bold">
            </td>
            <td class="p-1.5">
                <input type="text" value="${esc(sign)}" placeholder="Sign" class="rev-sign w-full border rounded py-1 px-1.5 italic font-serif">
            </td>
            <td class="p-1.5 text-center">
                <button type="button" onclick="this.closest('.revisi-row').remove()" class="p-1 text-red-400 hover:text-red-600">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    },

    renderProcessDrawingPreview() {
        const container = document.getElementById('proc-drawing-container');
        if (!container) return;

        if (this.tempProcessDrawings.length === 0) {
            container.innerHTML = `
                <div class="py-6 text-center text-slate-400 text-xs">
                    <i class="fa-regular fa-image text-3xl mb-1 text-slate-300"></i>
                    <p>Belum ada drawing diupload. Klik "Upload Drawing" di atas.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="flex flex-wrap items-center gap-3 p-1">
                ${this.tempProcessDrawings.map((img, idx) => `
                    <div class="relative group border rounded-lg overflow-hidden bg-slate-50 max-h-36 shadow-xs">
                        <img src="${esc(img)}" class="max-h-32 object-contain" alt="Drawing">
                        <div class="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <button type="button" onclick="Views.IRD.previewSingleImage('${esc(img)}')" class="p-1.5 bg-white text-slate-800 rounded-lg text-xs font-bold hover:bg-blue-50">
                                <i class="fa-solid fa-magnifying-glass-plus"></i>
                            </button>
                            <button type="button" onclick="Views.IRD.removeProcessDrawing(${idx})" class="p-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-500">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    async handleUploadProcessDrawing(event) {
        const file = event.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('image', file);

        Swal.showLoading();
        try {
            const res = await fetch('api/ird.php?action=upload_illustration', {
                method: 'POST',
                body: formData
            });
            const json = await res.json();
            if (json.success) {
                this.tempProcessDrawings.push(json.file_path);
                this.renderProcessDrawingPreview();
                Swal.hideLoading();
            } else {
                Swal.fire('Upload Gagal', json.message, 'error');
            }
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        }
    },

    removeProcessDrawing(idx) {
        this.tempProcessDrawings.splice(idx, 1);
        this.renderProcessDrawingPreview();
    },

    // -------------------------------------------------------------
    // 7. MASTER IRD FINAL MODAL (FORM-QC-03 REVISION: 02)
    // -------------------------------------------------------------
    async openModalFinal(irdId = null, targetTipe = 'Final') {
        let ird = null;
        if (irdId) {
            const res = await fetch(`api/ird.php?action=get&id=${irdId}`);
            const data = await res.json();
            if (data.success) ird = data.data;
        }
        const effectiveTipe = (ird?.tipe_ird && ird.tipe_ird.toLowerCase() === 'export') ? 'Export' : (targetTipe === 'Export' ? 'Export' : 'Final');

        const parts = App.cache.partsReguler || [];
        const initialDrawings = ird?.illustrations || (irdId ? [] : ['uploads/ird/cover_fuel_tank_sketch.jpg']);
        this.tempProcessDrawings = [...initialDrawings];

        const formCode = ird?.form_code || 'Form-QC-03';
        const revNo = ird?.rev_no || '02';
        const hal = ird?.hal || '1/1';
        const prosesName = ird?.proses_name || 'Injection';

        Swal.fire({
            title: ird ? `Edit Master IRD ${effectiveTipe} (Form-QC-03)` : `Tambah Master IRD ${effectiveTipe} (Form-QC-03)`,
            width: '980px',
            html: `
                <div class="text-left space-y-4 max-h-[80vh] overflow-y-auto px-1">
                    <input type="hidden" id="final-ird-id" value="${ird ? ird.id : ''}">

                    <!-- 1. IDENTITAS DOKUMEN FORM-QC-03 -->
                    <div class="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
                        <div class="flex justify-between items-center border-b border-emerald-200/80 pb-2">
                            <span class="text-xs font-bold uppercase text-emerald-900 tracking-wider flex items-center gap-1.5">
                                <i class="fa-solid fa-file-shield text-emerald-600"></i> Informasi Dokumen Form-QC-03
                            </span>
                            <span class="text-xs font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">FORM-QC-03 REVISION: 02</span>
                        </div>

                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">No</label>
                                <input id="final-form-code" type="text" value="${esc(formCode)}" placeholder="Form-QC-03" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono font-bold">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Revision</label>
                                <input id="final-rev-no" type="text" value="${esc(revNo)}" placeholder="02" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono font-bold">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Page</label>
                                <input id="final-hal" type="text" value="${esc(hal)}" placeholder="1/1" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1 font-mono">
                            </div>
                            <div>
                                <label class="font-bold text-slate-700 block uppercase">Proses</label>
                                <input id="final-proses" type="text" value="${esc(prosesName)}" placeholder="Injection" class="w-full px-2.5 py-1.5 border rounded-lg text-xs mt-1">
                            </div>
                        </div>
                    </div>

                    <!-- 2. IDENTITAS PART -->
                    <div class="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
                        <span class="text-xs font-bold uppercase text-slate-800 tracking-wider block border-b pb-2">
                            Identitas Part & Customer
                        </span>

                        <div id="final-part-search-wrapper" class="relative">
                            <label class="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                                Pilih Dari Database Part Reguler / Export (Searchable & Suggest)
                            </label>
                            <div class="relative">
                                <input
                                    id="final-search-part"
                                    type="text"
                                    autocomplete="off"
                                    value="${ird && ird.product_name ? esc(ird.product_name + (ird.product_no ? ' | ' + ird.product_no : '') + (ird.supplier_name ? ' | ' + ird.supplier_name : '')) : ''}"
                                    placeholder="Ketik nama part, nomor part, customer, atau kategori..."
                                    onfocus="Views.IRD.showFinalPartSuggestions(this.value)"
                                    oninput="Views.IRD.showFinalPartSuggestions(this.value)"
                                    class="w-full pl-3.5 pr-8 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all bg-white placeholder:text-slate-400">
                                <button type="button" onclick="Views.IRD.clearFinalPartSelection()" class="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-sm" title="Hapus pilihan">
                                    <i class="fa-solid fa-xmark"></i>
                                </button>
                            </div>

                            <div
                                id="final-suggestions-panel"
                                class="hidden absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-60 overflow-y-auto z-[99999] text-left divide-y divide-slate-100">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Part Name <span class="text-red-500">*</span></label>
                                <input id="final-nama-part" type="text" value="${ird ? esc(ird.product_name) : 'COVER, FUEL TANK'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-bold">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Part No</label>
                                <input id="final-nomor-part" type="text" value="${ird ? esc(ird.product_no) : '17575-K2S -N801'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1 font-mono">
                            </div>
                            <div>
                                <label class="text-xs font-bold text-slate-600 uppercase">Customer</label>
                                <input id="final-customer" type="text" value="${ird ? esc(ird.supplier_name) : 'PT ASTRA HONDA MOTOR'}" class="w-full px-3 py-2 border rounded-lg text-sm mt-1">
                            </div>
                        </div>
                    </div>

                    <!-- 3. ILLUSTRATION PART -->
                    <div class="bg-slate-50 border rounded-xl p-4 space-y-3">
                        <div class="flex items-center justify-between">
                            <div>
                                <span class="text-xs font-bold uppercase text-slate-800">ILLUSTRATION / DRAWING PART</span>
                                <p class="text-[11px] text-slate-500">Upload ilustrasi drawing part untuk panduan Final Inspection.</p>
                            </div>
                            <label class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-cloud-arrow-up"></i> Upload Drawing
                                <input type="file" accept="image/*" class="hidden" onchange="Views.IRD.handleUploadProcessDrawing(event)">
                            </label>
                        </div>
                        <div id="proc-drawing-container" class="border border-slate-200 bg-white rounded-lg p-2 min-h-24 flex items-center justify-center">
                        </div>
                    </div>

                    <!-- 4. TABEL POIN INSPECTION (1-12) DENGAN TAMBAH STANDAR UNTUK MERGER -->
                    <div class="border rounded-xl p-4 bg-white shadow-xs space-y-3">
                        <div class="flex items-center justify-between border-b pb-2">
                            <div>
                                <span class="text-xs font-extrabold uppercase text-slate-800 tracking-wider">
                                    INSPECTION ITEM CHECKED (FORM-QC-03)
                                </span>
                                <p class="text-[11px] text-blue-700 mt-0.5">
                                    <i class="fa-solid fa-circle-info mr-1"></i>
                                    Klik tombol <b>"+ Tambah Standar"</b> di bawah standar untuk membuat sub-spesifikasi (baris merge pada lembar IRD Final).
                                </p>
                            </div>
                            <button type="button" onclick="Views.IRD.addFinalPointRow()" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5">
                                <i class="fa-solid fa-plus"></i> Tambah Item Checked
                            </button>
                        </div>

                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs border border-slate-200 rounded-lg">
                                <thead class="bg-slate-100 text-slate-700 font-bold border-b">
                                    <tr>
                                        <th class="px-2 py-2 w-10 text-center">NO</th>
                                        <th class="px-2 py-2 w-44">INSPECTION ITEM</th>
                                        <th class="px-2 py-2 w-32">INSP EQUIP</th>
                                        <th class="px-2 py-2">STANDARD / SPESIFIKASI (Klik + Standar untuk merger)</th>
                                        <th class="px-2 py-2 w-16 text-center">Sample</th>
                                        <th class="px-2 py-2 w-10 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody id="final-points-tbody" class="divide-y divide-slate-100">
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- 5. INSP EQUIP & NOTE -->
                    <div class="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-2.5 text-xs text-slate-500 flex items-center gap-2">
                        <i class="fa-solid fa-circle-info text-emerald-500"></i>
                        <span><b>Insp. Equip</b> &amp; <b>Note</b> tidak diisi di database, melainkan diisi saat pengisian <b>Laporan Harian</b>.</span>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: '<i class="fa-solid fa-save mr-1"></i> Simpan Master IRD Final',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#059669',
            didOpen: () => {
                Views.IRD.renderProcessDrawingPreview();
                const tbody = document.getElementById('final-points-tbody');
                tbody.innerHTML = '';

                const points = ird?.point_checks || [];
                if (points.length > 0 && Array.isArray(points)) {
                    points.forEach(p => {
                        Views.IRD.addFinalPointRow(p.item_checked, p.methode, p.standard, p.period || p.sample_count || 'N1', p.standards || null);
                    });
                } else {
                    Views.IRD.addFinalPointRow('Jarak', 'CMM', '336,4 ± 2', 'N1');
                    Views.IRD.addFinalPointRow('Slot', 'D. Caliper', 'A : 6,5 ± 0,2\nB : 6,5 ± 0,2\nA : 8,5 ± 0,2\nB : 8,5 ± 0,2', 'N1');
                    Views.IRD.addFinalPointRow('Slot', 'D. Caliper', 'A : 6,5 ± 0,2\nB : 6,5 ± 0,2\nA : 8,5 ± 0,2\nB : 8,5 ± 0,2', 'N1');
                    Views.IRD.addFinalPointRow('Jarak', 'D. Caliper', '0,5 ± 0,1', 'N1');
                    Views.IRD.addFinalPointRow('Diameter', 'D. Caliper', 'A : ø5 +0/-0.2\nB : ø5 +0/-0.2', 'N1');
                    Views.IRD.addFinalPointRow('Thickness', 'D. Caliper', '2,0 ± 0,1', 'N1');
                    Views.IRD.addFinalPointRow('Emboss Name Plate', 'Visual', 'Terdapat Emboss Name Plate', 'N1');
                    Views.IRD.addFinalPointRow('Emboss part number area core', 'Visual', '17575-K2S -N801', 'N1');
                    Views.IRD.addFinalPointRow('Warna', 'Visual', 'Hitam', 'N1');
                    Views.IRD.addFinalPointRow('All Appearance', 'Visual', 'Refer to approval sample, Area Locking tidak tajam, whitemark dan berfungsi dengan baik', 'N1');
                    Views.IRD.addFinalPointRow('Label Tag OK', 'Visual', 'Terpasang (Warna Putih)', 'N1');
                    Views.IRD.addFinalPointRow('Packaging', 'Visual', 'Std. Packaging', 'N1');
                }
            },
            preConfirm: () => {
                const id = document.getElementById('final-ird-id').value;
                const item_id = document.getElementById('final-part-id')?.value || document.getElementById('final-part-select')?.value;
                const form_code = document.getElementById('final-form-code').value.trim() || 'Form-QC-03';
                const rev_no = document.getElementById('final-rev-no').value.trim() || '02';
                const hal = document.getElementById('final-hal').value.trim() || '1/1';
                const proses_name = document.getElementById('final-proses').value.trim() || 'Injection';

                const product_name = document.getElementById('final-nama-part').value.trim();
                const product_no = document.getElementById('final-nomor-part').value.trim();
                const supplier_name = document.getElementById('final-customer').value.trim();
                const instrument_inspection = document.getElementById('final-instrument')?.value.trim() || '';
                const note = document.getElementById('final-note')?.value.trim() || '';

                if (!product_name) {
                    Swal.showValidationMessage('Part Name wajib diisi!');
                    return false;
                }

                const point_checks = [];
                let counter = 1;
                document.querySelectorAll('#final-points-tbody tr.final-point-row').forEach(tr => {
                    const item_checked = tr.querySelector('.point-item')?.value.trim() || '';
                    const methode = tr.querySelector('.point-tool')?.value.trim() || 'Visual';
                    const period = tr.querySelector('.point-sample')?.value.trim() || 'N1';
                    if (item_checked) {
                        const subRows = tr.querySelectorAll('.sub-std-row');
                        const standards = [];
                        subRows.forEach(sr => {
                            const rawStdVal = sr.querySelector('.sub-std-val, .point-std')?.value.trim() || '';
                            const stdVal = rawStdVal || (subRows.length > 1 ? '-' : '');
                            if (stdVal) {
                                const rule = parseStandardRule(stdVal);
                                const minRaw = sr.dataset.min;
                                const maxRaw = sr.dataset.max;
                                const targetRaw = sr.dataset.target;
                                const stdType = sr.dataset.stdtype || rule.type || 'visual';
                                const minVal = (minRaw !== '' && minRaw !== undefined) ? parseFloat(minRaw) : rule.min;
                                const maxVal = (maxRaw !== '' && maxRaw !== undefined) ? parseFloat(maxRaw) : rule.max;
                                const targetVal = (targetRaw !== '' && targetRaw !== undefined) ? parseFloat(targetRaw) : rule.target;
                                standards.push({
                                    standard: stdVal,
                                    min: isNaN(minVal) ? rule.min : minVal,
                                    max: isNaN(maxVal) ? rule.max : maxVal,
                                    target: isNaN(targetVal) ? rule.target : targetVal,
                                    type: stdType,
                                    badge: (minVal !== null && maxVal !== null && !isNaN(minVal) && !isNaN(maxVal)) ? `Range: [${minVal} ~ ${maxVal}]` : rule.badge
                                });
                            }
                        });

                        const standard_str = standards.map(s => s.standard).join('\n') || (subRows[0]?.querySelector('.sub-std-val, .point-std')?.value.trim() || '');
                        const firstRule = parseStandardRule(standards[0]?.standard || standard_str);

                        point_checks.push({
                            no: counter++,
                            item_checked,
                            methode,
                            standard: standard_str,
                            standards,
                            period,
                            sample_count: 5,
                            std_min: firstRule.min,
                            std_max: firstRule.max,
                            standard_type: firstRule.type,
                            target: firstRule.target,
                            tol_plus: firstRule.tol_plus || null,
                            tol_minus: firstRule.tol_minus || null
                        });
                    }
                });

                return {
                    id,
                    tipe_ird: effectiveTipe,
                    item_id: item_id || null,
                    product_name,
                    product_no,
                    supplier_name,
                    kategori: 'Part',
                    form_code,
                    rev_no,
                    hal,
                    proses_name,
                    instrument_inspection,
                    note,
                    illustrations: Views.IRD.tempProcessDrawings,
                    point_checks,
                    status: 'Aktif'
                };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                Swal.showLoading();
                const res = await fetch('api/ird.php?action=save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(result.value)
                });
                const json = await res.json();
                if (json.success) {
                    Swal.fire('Berhasil', json.message, 'success');
                    await this.loadTable();
                    this.updateBadgeCounts();
                } else {
                    Swal.fire('Gagal', json.message, 'error');
                }
            }
        });
    },

    onSelectFinalPart(partId) {
        this.selectFinalPart(partId);
    },

    addFinalPointRow(item = 'Slot', tool = 'D. Caliper', std = '6,5 ± 0,2', sample = 'N1', standards = null) {
        const tbody = document.getElementById('final-points-tbody');
        if (!tbody) return;

        let stdList = [];
        if (Array.isArray(standards) && standards.length > 0) {
            stdList = standards;
        } else if (Array.isArray(std) && std.length > 0) {
            stdList = std;
        } else if (typeof std === 'string' && std.trim()) {
            stdList = std.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
        if (stdList.length === 0) stdList = [''];

        const isNumeric = ['cmm', 'd. caliper', 'caliper', 'micrometer', 'timbangan', 'dial', 'height', 'jangka', 'gauge'].some(m => (tool || '').toLowerCase().includes(m))
            || ['jarak', 'slot', 'diameter', 'thickness', 'tebal', 'berat', 'panjang', 'lebar', 'tinggi', 'dimensi', 'r ', 'radius'].some(m => (item || '').toLowerCase().includes(m));
        const defMode = isNumeric ? 'numeric' : 'visual';

        const tr = document.createElement('tr');
        tr.className = 'final-point-row hover:bg-slate-50 transition-colors';
        tr.innerHTML = `
            <td class="px-2 py-2 text-center align-top font-bold text-slate-500 row-num pt-3"></td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(item)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Jarak / Slot / Appearance" class="point-item w-full px-2 py-1.5 border rounded text-xs font-semibold">
            </td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(tool)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="D. Caliper / CMM / Visual" class="point-tool w-full px-2 py-1.5 border rounded text-xs">
            </td>
            <td class="px-2 py-2 align-top">
                <div class="standards-container space-y-1.5">
                    <div class="sub-standards-list space-y-1.5">
                        ${stdList.map(s => this.renderSubStandardHtml(s, stdList.length > 1, defMode)).join('')}
                    </div>
                    <button type="button" onclick="Views.IRD.addSubStandard(this)" class="mt-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-all">
                        <i class="fa-solid fa-plus text-[10px]"></i> Tambah Standar
                    </button>
                </div>
            </td>
            <td class="px-2 py-2 align-top text-center">
                <input type="text" value="${esc(sample)}" placeholder="N1" class="point-sample w-14 px-1 py-1.5 border rounded text-xs text-center font-bold">
            </td>
            <td class="px-2 py-2 align-top text-center pt-2.5">
                <button type="button" onclick="this.closest('.final-point-row').remove(); Views.IRD.renumberFinalTable();" class="p-1.5 text-red-500 hover:text-red-700 rounded">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
        this.renumberFinalTable();
    },

    renumberFinalTable() {
        document.querySelectorAll('#final-points-tbody .row-num').forEach((el, i) => {
            el.innerText = i + 1;
        });
    },

    // -------------------------------------------------------------
    // 8. POINT ROW ADDITION & GALLERY FOR INCOMING
    // -------------------------------------------------------------
    addPointRow(itemChecked = '', methode = 'Visual', standard = '', sampleCount = 5, standards = null) {
        const tbody = document.getElementById('ird-points-tbody');
        if (!tbody) return;

        let stdList = [];
        if (Array.isArray(standards) && standards.length > 0) {
            stdList = standards;
        } else if (Array.isArray(standard) && standard.length > 0) {
            stdList = standard;
        } else if (typeof standard === 'string' && standard.trim()) {
            stdList = standard.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
        if (stdList.length === 0) stdList = [''];

        const isNumeric = ['cmm', 'd. caliper', 'caliper', 'micrometer', 'timbangan', 'dial', 'height', 'jangka', 'gauge'].some(m => (methode || '').toLowerCase().includes(m))
            || ['jarak', 'slot', 'diameter', 'thickness', 'tebal', 'berat', 'panjang', 'lebar', 'tinggi', 'dimensi', 'r ', 'radius'].some(m => (itemChecked || '').toLowerCase().includes(m));
        const defMode = isNumeric ? 'numeric' : 'visual';

        const tr = document.createElement('tr');
        tr.className = 'point-row hover:bg-slate-50 transition-colors';
        tr.innerHTML = `
            <td class="px-2 py-2 text-center align-top font-bold text-slate-500 row-num pt-3"></td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(itemChecked)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Contoh: Grade Material" class="point-item w-full px-2 py-1.5 border rounded text-xs font-semibold">
            </td>
            <td class="px-2 py-2 align-top">
                <input type="text" value="${esc(methode)}" 
                       oninput="Views.IRD.onPointMethodeChange(this)"
                       placeholder="Visual / CoA / D. Caliper" class="point-methode w-full px-2 py-1.5 border rounded text-xs">
            </td>
            <td class="px-2 py-2 align-top">
                <div class="standards-container space-y-1.5">
                    <div class="sub-standards-list space-y-1.5">
                        ${stdList.map(s => this.renderSubStandardHtml(s, stdList.length > 1, defMode)).join('')}
                    </div>
                    <button type="button" onclick="Views.IRD.addSubStandard(this)" class="mt-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-all">
                        <i class="fa-solid fa-plus text-[10px]"></i> Tambah Standar
                    </button>
                </div>
            </td>
            <td class="px-2 py-2 align-top text-center">
                <input type="text" value="${esc(sampleCount)}" placeholder="5" class="point-sample w-14 px-1 py-1.5 border rounded text-xs text-center font-bold">
            </td>
            <td class="px-2 py-2 align-top text-center pt-2.5">
                <button type="button" onclick="this.closest('.point-row').remove(); Views.IRD.renumberPoints();" class="p-1.5 text-red-500 hover:text-red-700 rounded">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
        this.renumberPoints();
    },

    renumberPoints() {
        document.querySelectorAll('#ird-points-tbody .row-num').forEach((el, idx) => {
            el.innerText = idx + 1;
        });
    },

    renderGallery() {
        const gallery = document.getElementById('ird-illustrations-gallery');
        if (!gallery) return;

        if (this.tempIllustrations.length === 0) {
            gallery.innerHTML = `
                <div class="col-span-full py-6 text-center text-slate-400 text-xs">
                    <i class="fa-solid fa-cloud-arrow-up text-2xl mb-1 text-slate-300"></i>
                    <p>Belum ada foto ilustrasi diupload.</p>
                </div>
            `;
            return;
        }

        gallery.innerHTML = this.tempIllustrations.map((url, idx) => `
            <div class="relative group border rounded-xl overflow-hidden bg-white shadow-2xs">
                <img src="${esc(url)}" class="w-full h-24 object-cover" alt="Ilustrasi">
                <div class="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button type="button" onclick="Views.IRD.previewSingleImage('${esc(url)}')" class="p-1.5 bg-white text-slate-800 rounded-lg text-xs font-bold hover:bg-blue-50">
                        <i class="fa-solid fa-magnifying-glass-plus"></i>
                    </button>
                    <button type="button" onclick="Views.IRD.removeIllustration(${idx})" class="p-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-500">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    },

    async handleUploadImage(event) {
        const file = event.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('image', file);

        Swal.showLoading();
        try {
            const res = await fetch('api/ird.php?action=upload_illustration', {
                method: 'POST',
                body: formData
            });
            const json = await res.json();
            if (json.success) {
                this.tempIllustrations.push(json.file_path);
                this.renderGallery();
                Swal.hideLoading();
            } else {
                Swal.fire('Upload Gagal', json.message, 'error');
            }
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        }
    },

    removeIllustration(idx) {
        this.tempIllustrations.splice(idx, 1);
        this.renderGallery();
    },

    previewIllustrations(id) {
        fetch(`api/ird.php?action=get&id=${id}`)
            .then(r => r.json())
            .then(json => {
                if (json.success && json.data.illustrations && json.data.illustrations.length > 0) {
                    const photos = json.data.illustrations;
                    Swal.fire({
                        title: `Drawing / Foto Ilustrasi: ${esc(json.data.product_name)}`,
                        width: '800px',
                        html: `
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto p-2">
                                ${photos.map(p => `
                                    <div class="border rounded-xl overflow-hidden bg-slate-50 flex items-center justify-center p-2">
                                        <img src="${esc(p)}" class="max-h-72 w-full object-contain cursor-pointer" onclick="Views.IRD.previewSingleImage('${esc(p)}')">
                                    </div>
                                `).join('')}
                            </div>
                        `,
                        showCloseButton: true,
                        showConfirmButton: false
                    });
                } else {
                    Swal.fire('Informasi', 'Tidak ada ilustrasi/drawing yang dilampirkan.', 'info');
                }
            });
    },

    previewSingleImage(url) {
        Swal.fire({
            imageUrl: url,
            imageAlt: 'Ilustrasi Standar IRD',
            showCloseButton: true,
            showConfirmButton: false,
            width: 'auto'
        });
    },

    async duplicateIrd(id) {
        const { value: newName } = await Swal.fire({
            title: 'Duplikasi Master IRD',
            input: 'text',
            inputLabel: 'Nama Produk / Part Baru:',
            inputPlaceholder: 'Contoh: COVER, FUEL TANK (MOLD 2)',
            showCancelButton: true,
            confirmButtonText: 'Duplikasi Sekarang',
            cancelButtonText: 'Batal',
            inputValidator: (val) => {
                if (!val) return 'Nama Produk baru tidak boleh kosong!';
            }
        });

        if (newName) {
            Swal.showLoading();
            const res = await fetch('api/ird.php?action=duplicate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, new_product_name: newName })
            });
            const json = await res.json();
            if (json.success) {
                Swal.fire('Berhasil', json.message, 'success');
                await this.loadTable();
                this.updateBadgeCounts();
            } else {
                Swal.fire('Gagal', json.message, 'error');
            }
        }
    },

    async deleteIrd(id) {
        const confirm = await Swal.fire({
            title: 'Hapus Master IRD?',
            text: 'Data acuan standar mutu ini akan dihapus secara permanen.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        });

        if (confirm.isConfirmed) {
            const res = await fetch('api/ird.php?action=delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const json = await res.json();
            if (json.success) {
                Swal.fire('Terhapus', json.message, 'success');
                await this.loadTable();
                this.updateBadgeCounts();
            } else {
                Swal.fire('Gagal', json.message, 'error');
            }
        }
    },

    // -------------------------------------------------------------
    // 9. OPEN OFFICIAL SHEET MODAL (INCOMING, PROCESS, OR FINAL)
    // -------------------------------------------------------------
    openReportSheetModal(reportId, reportType = 'incoming') {
        return this.openSheetModal(null, reportId, reportType);
    },

    async openSheetModal(irdId, reportId = null, reportType = 'incoming') {
        Swal.fire({
            title: 'Memuat Dokumen Resmi IRD...',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        try {
            const url = reportId
                ? `api/ird.php?action=sheet_data&report_id=${reportId}&report_type=${encodeURIComponent(reportType)}`
                : `api/ird.php?action=sheet_data&ird_id=${irdId}`;

            const res = await fetch(url);
            const json = await res.json();

            if (!json.success || (!json.ird && !json.report)) {
                Swal.fire('Error', json.message || 'Data lembar dokumen tidak ditemukan.', 'error');
                return;
            }

            const ird = json.ird || {};
            const report = json.report || null;
            const formCode = (ird.form_code || '').toUpperCase();
            const tipeIrd = (ird.tipe_ird || json.report_type || '').toLowerCase();

            if (formCode.includes('FORM-QC-02') || tipeIrd === 'process' || json.report_type === 'ipqc_proses' || json.report_type === 'ipqc_assy') {
                this.renderSheetProcess(ird, report);
            } else if (formCode.includes('FORM-QC-03') || tipeIrd === 'final' || tipeIrd === 'export' || json.report_type === 'outgoing') {
                this.renderSheetFinal(ird, report);
            } else {
                this.renderSheetIncoming(ird, report);
            }
        } catch (e) {
            Swal.fire('Error', e.message, 'error');
        }
    },

    // -------------------------------------------------------------
    // 10. RENDER SHEET PROCESS (FORM-QC-02 REV: 03) - 100% PERSIS GAMBAR
    // -------------------------------------------------------------
    renderSheetProcess(ird, report) {
        const partName = (report ? report.nama_part : ird.product_name) || 'COVER, FUEL TANK';
        const partNo = (report ? report.nomor_part : ird.product_no) || '17575-K2S -N801';
        const customer = (report ? report.nama_customer : ird.supplier_name) || 'PT ASTRA HONDA MOTOR';
        const proses = ird.proses_name || 'Injection';
        const mcNumber = report ? (report.mc_number || report.meja_number || '-') : (ird.mesin_tonase || '-');
        const tglCek = report ? formatDate(report.tanggal) : (ird.form_tanggal || '23/03/2022');
        const shift = '1';

        const formCode = ird.form_code || 'Form-QC-02';
        const revNo = ird.rev_no || '03';
        const formTanggal = ird.form_tanggal || '23/03/2022';
        const hal = ird.hal || '1/1';

        const illustrations = ird.illustrations || ['uploads/ird/cover_fuel_tank_sketch.jpg'];
        const pointChecks = ird.point_checks || [];
        const actualResults = report?.ird_results || [];
        const isActual = actualResults.length > 0;

        let totalPointsChecked = 0;
        let totalPointsOk = 0;

        const sourcePoints = isActual ? actualResults : (Array.isArray(pointChecks) ? pointChecks : []);
        const dimensiPoints = sourcePoints.filter(p => (p.category || 'Dimensi') === 'Dimensi');
        const visualPoints = sourcePoints.filter(p => (p.category || 'Dimensi') === 'Visual');

        // Helper to parse sub-rows from point checks (standard with newlines or sub_points)
        const parseSubRows = (p) => {
            if (Array.isArray(p.standards) && p.standards.length > 0) {
                return p.standards.map((st, sIdx) => {
                    const sText = typeof st === 'string' ? st : (st.standard || '');
                    const match = sText.match(/^([A-Za-z0-9\.\s]+)\s*[:=]\s*(.+)$/);
                    return {
                        label: match ? match[1].trim() : '',
                        methode: p.methode,
                        standard: match ? match[2].trim() : sText,
                        period: p.period || 'N1',
                        pengukuran: (Array.isArray(p.pengukuran_multi) && p.pengukuran_multi[sIdx]) ? p.pengukuran_multi[sIdx] : (p.pengukuran || {}),
                        keterangan: (Array.isArray(p.keterangan_multi) && p.keterangan_multi[sIdx]) ? p.keterangan_multi[sIdx] : (p.keterangan || (isActual ? 'OK' : ''))
                    };
                });
            }
            if (Array.isArray(p.sub_points) && p.sub_points.length > 0) {
                return p.sub_points.map(sp => ({
                    label: sp.label || '',
                    methode: sp.methode || p.methode,
                    standard: sp.standard || '',
                    period: sp.period || p.period || 'N1',
                    pengukuran: sp.pengukuran || {},
                    keterangan: sp.keterangan || (isActual ? 'OK' : '')
                }));
            }
            const rawStd = p.standard || '';
            const lines = rawStd.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            if (lines.length > 1) {
                return lines.map((line, sIdx) => {
                    const match = line.match(/^([A-Za-z0-9\.\s]+)\s*[:=]\s*(.+)$/);
                    return {
                        label: match ? match[1].trim() : '',
                        methode: p.methode,
                        standard: match ? match[2].trim() : line,
                        period: p.period || 'N1',
                        pengukuran: (Array.isArray(p.pengukuran_multi) && p.pengukuran_multi[sIdx]) ? p.pengukuran_multi[sIdx] : (p.pengukuran || {}),
                        keterangan: (Array.isArray(p.keterangan_multi) && p.keterangan_multi[sIdx]) ? p.keterangan_multi[sIdx] : (p.keterangan || (isActual ? 'OK' : ''))
                    };
                });
            }
            return [{
                label: '',
                methode: p.methode,
                standard: rawStd,
                period: p.period || 'N1',
                pengukuran: p.pengukuran || {},
                keterangan: p.keterangan || (isActual ? 'OK' : '')
            }];
        };

        const buildRowsHtml = (pts, sectionTitle) => {
            let html = `
                <tr class="bg-slate-100 font-bold border-y border-black">
                    <td colspan="9" class="p-1 pl-2 text-left text-[11px] font-sans italic font-bold uppercase tracking-wider bg-slate-200/90">
                        ${esc(sectionTitle)}
                    </td>
                </tr>
            `;

            pts.forEach(p => {
                const subRows = parseSubRows(p);
                const hasSubLabels = subRows.some(sr => sr.label !== '');
                const rowSpan = subRows.length;

                if (rowSpan === 1 && !hasSubLabels) {
                    totalPointsChecked++;
                    const sr = subRows[0];
                    const vAwal = sr.pengukuran?.awal ?? (p.pengukuran?.awal || (isActual ? 'OK' : ''));
                    const vTengah = sr.pengukuran?.tengah ?? (p.pengukuran?.tengah || (isActual ? 'OK' : ''));
                    const vAkhir = sr.pengukuran?.akhir ?? (p.pengukuran?.akhir || (isActual ? 'OK' : ''));
                    const ket = sr.keterangan || p.keterangan || (isActual ? 'OK' : '');
                    if (ket !== 'NG') totalPointsOk++;

                    html += `
                        <tr class="border-b border-black">
                            <td class="text-center font-bold p-1 border-r border-black">${p.no}</td>
                            <td colspan="2" class="p-1 border-r border-black font-semibold text-center">${esc(p.item_checked)}</td>
                            <td class="p-1 border-r border-black text-center">${esc(p.methode || '-')}</td>
                            <td class="p-1 border-r border-black text-center font-mono">${formatStandardDisplay(p.standard || '-')}</td>
                            <td class="p-1 border-r border-black text-center font-mono font-bold">${esc(p.period || 'N1')}</td>
                            <td class="p-1 border-r border-black text-center font-mono">${esc(vAwal)}</td>
                            <td class="p-1 border-r border-black text-center font-mono">${esc(vTengah)}</td>
                            <td class="p-1 border-r border-black text-center font-mono">${esc(vAkhir)}</td>
                            <td class="p-1 text-center font-bold ${ket === 'NG' ? 'text-red-600' : 'text-emerald-700'}">${esc(ket)}</td>
                        </tr>
                    `;
                } else {
                    // Check if adjacent sub-rows have identical standards to merge (e.g. Slot A & B have 6,5 ± 0,2)
                    let i = 0;
                    while (i < rowSpan) {
                        const sr = subRows[i];
                        totalPointsChecked++;
                        const vAwal = sr.pengukuran?.awal || (isActual ? 'OK' : '');
                        const vTengah = sr.pengukuran?.tengah || (isActual ? 'OK' : '');
                        const vAkhir = sr.pengukuran?.akhir || (isActual ? 'OK' : '');
                        const ket = sr.keterangan || (isActual ? 'OK' : '');
                        if (ket !== 'NG') totalPointsOk++;

                        // Check standard rowspan
                        let stdSpan = 1;
                        if (hasSubLabels && i + 1 < rowSpan && subRows[i + 1].standard === sr.standard && sr.standard !== '') {
                            stdSpan = 2;
                        }

                        if (i === 0) {
                            html += `
                                <tr class="border-b border-black">
                                    <td rowspan="${rowSpan}" class="text-center font-bold p-1 border-r border-black align-middle bg-white">${p.no}</td>
                                    ${hasSubLabels ? `
                                        <td rowspan="${rowSpan}" class="p-1 border-r border-black font-semibold align-middle text-center bg-white">${esc(p.item_checked)}</td>
                                        <td class="p-1 border-r border-black text-center font-bold w-10">${esc(sr.label)}</td>
                                        <td rowspan="${rowSpan}" class="p-1 border-r border-black text-center align-middle bg-white">${esc(p.methode || '-')}</td>
                                        ${stdSpan > 1 ? `
                                            <td rowspan="${stdSpan}" class="p-1 border-r border-black text-center font-mono align-middle bg-white">${formatStandardDisplay(sr.standard)}</td>
                                        ` : `
                                            <td class="p-1 border-r border-black text-center font-mono">${formatStandardDisplay(sr.standard)}</td>
                                        `}
                                    ` : `
                                        <td rowspan="${rowSpan}" colspan="2" class="p-1 border-r border-black font-semibold align-middle text-center bg-white">${esc(p.item_checked)}</td>
                                        <td rowspan="${rowSpan}" class="p-1 border-r border-black text-center align-middle bg-white">${esc(p.methode || '-')}</td>
                                        <td class="p-1 border-r border-black text-center font-mono">${formatStandardDisplay(sr.standard)}</td>
                                    `}
                                    <td class="p-1 border-r border-black text-center font-mono font-bold">${esc(sr.period || 'N1')}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vAwal)}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vTengah)}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vAkhir)}</td>
                                    <td class="p-1 text-center font-bold ${ket === 'NG' ? 'text-red-600' : 'text-emerald-700'}">${esc(ket)}</td>
                                </tr>
                            `;
                        } else {
                            // Check if standard was merged from previous row
                            const prevHadMergedStd = (hasSubLabels && i % 2 === 1 && subRows[i - 1].standard === sr.standard);

                            html += `
                                <tr class="border-b border-black">
                                    ${hasSubLabels ? `
                                        <td class="p-1 border-r border-black text-center font-bold w-10">${esc(sr.label)}</td>
                                        ${prevHadMergedStd ? '' : (stdSpan > 1 ? `
                                            <td rowspan="${stdSpan}" class="p-1 border-r border-black text-center font-mono align-middle bg-white">${formatStandardDisplay(sr.standard)}</td>
                                        ` : `
                                            <td class="p-1 border-r border-black text-center font-mono">${formatStandardDisplay(sr.standard)}</td>
                                        `)}
                                    ` : `
                                        <td class="p-1 border-r border-black text-center font-mono">${formatStandardDisplay(sr.standard)}</td>
                                    `}
                                    <td class="p-1 border-r border-black text-center font-mono font-bold">${esc(sr.period || 'N1')}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vAwal)}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vTengah)}</td>
                                    <td class="p-1 border-r border-black text-center font-mono">${esc(vAkhir)}</td>
                                    <td class="p-1 text-center font-bold ${ket === 'NG' ? 'text-red-600' : 'text-emerald-700'}">${esc(ket)}</td>
                                </tr>
                            `;
                        }
                        i++;
                    }
                }
            });

            return html;
        };

        const rowsDimensiHtml = buildRowsHtml(dimensiPoints, 'A. Dimensi');
        const rowsVisualHtml = buildRowsHtml(visualPoints, 'B. Visual');

        const overallJudgment = isActual ? (report?.ird_overall_judgment || (totalPointsChecked > 0 && totalPointsOk === totalPointsChecked ? 'OK' : 'NG')) : null;
        const accuracyPct = (isActual && totalPointsChecked > 0) ? Math.round((totalPointsOk / totalPointsChecked) * 100) : '-';
        const displayTotalCek = isActual ? totalPointsChecked : '-';
        const displayTotalOk = isActual ? totalPointsOk : '-';
        const displayAccuracy = isActual ? (accuracyPct + '%') : '-';

        // Kolom Riwayat Revisi
        const revList = (ird.kolom_revisi && Array.isArray(ird.kolom_revisi) && ird.kolom_revisi.length > 0)
            ? ird.kolom_revisi
            : [{ no: '00', tanggal: '22/04/2026', item_perubahan: 'Pembuatan pertama', pic: 'Lutfi', sign: 'Lutfi' }];

        const revisionRowsHtml = revList.map(r => `
            <tr class="border-b border-black">
                <td class="p-1 border-r border-black font-mono font-bold text-center">&#9651; ${esc(r.no)}</td>
                <td class="p-1 border-r border-black text-center">${esc(r.tanggal)}</td>
                <td class="p-1 border-r border-black text-left pl-2">${esc(r.item_perubahan)}</td>
                <td class="p-1 border-r border-black font-bold text-center">${esc(r.pic)}</td>
                <td class="p-1 text-center italic font-serif">${esc(r.sign || 'Sign')}</td>
            </tr>
        `).join('');

        Swal.fire({
            title: '',
            width: '920px',
            html: `
                <div class="text-left font-serif text-black print:text-black bg-white p-2">
                    <!-- Actions Bar -->
                    <div class="no-print flex items-center justify-between pb-3 mb-3 border-b font-sans">
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-1 bg-indigo-100 text-indigo-900 rounded-md text-xs font-bold border border-indigo-200">
                                Dokumen Standar IRD Process
                            </span>
                            <span class="text-xs text-slate-500 font-mono">${esc(formCode)} Rev: ${esc(revNo)}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="Views.IRD.printSheet()" class="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-print"></i> Cetak / Print Lembar IRD Process
                            </button>
                            <button type="button" onclick="Swal.close()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold">
                                Tutup
                            </button>
                        </div>
                    </div>

                    <!-- PRINTABLE CONTAINER (FORM-QC-02 REV: 03) - 100% PERSIS GAMBAR -->
                    <div id="ird-printable-document" class="border-2 border-black p-3 text-[11px] leading-snug bg-white text-black font-sans">
                        
                        <!-- 1. HEADER (LOGO + JUDUL BESAR + KOTAK KANAN ATAS) -->
                        <div class="grid grid-cols-12 border-b-2 border-black pb-1.5 items-center">
                            <div class="col-span-3 flex items-center gap-2">
                                <img src="assets/img/logo-mwt.png" alt="Logo PT MWT" class="w-12 h-12 object-contain flex-shrink-0">
                                <div class="font-sans font-black text-[10px] leading-tight text-slate-900">
                                    PT. MADA WIKRI<br>TUNGGAL
                                </div>
                            </div>
                            <div class="col-span-6 text-center">
                                <h2 class="text-lg font-bold font-serif tracking-wider uppercase">INSPECTION RESULT DATA</h2>
                                <h3 class="text-sm font-bold font-serif tracking-widest uppercase text-slate-800">PROCESS</h3>
                            </div>
                            <div class="col-span-3 text-[10px] border border-black p-1 bg-white font-mono leading-tight">
                                <div>No dok : <b>${esc(formCode)}</b></div>
                                <div>Rev &nbsp;&nbsp;&nbsp;: <b>${esc(revNo)}</b></div>
                                <div>Tanggal: <b>${esc(formTanggal)}</b></div>
                                <div>Hal &nbsp;&nbsp;&nbsp;: <b>${esc(hal)}</b></div>
                            </div>
                        </div>

                        <!-- 2. PART & PROCESS METADATA TABLE -->
                        <div class="border-b-2 border-black font-sans text-[11px]">
                            <div class="grid grid-cols-12 border-b border-black">
                                <div class="col-span-6 p-1 border-r border-black">
                                    <span class="text-slate-500 font-semibold text-[10px] block">Nama Part :</span>
                                    <b class="text-[12px] uppercase">${esc(partName)}</b>
                                </div>
                                <div class="col-span-4 p-1 border-r border-black">
                                    <span class="text-slate-500 font-semibold text-[10px] block">Customer :</span>
                                    <b class="uppercase">${esc(customer)}</b>
                                </div>
                                <div class="col-span-2 p-1">
                                    <span class="text-slate-500 font-semibold text-[10px] block">Proses :</span>
                                    <b class="uppercase">${esc(proses)}</b>
                                </div>
                            </div>
                            <div class="grid grid-cols-12">
                                <div class="col-span-6 p-1 border-r border-black font-mono">
                                    <span class="text-slate-500 font-sans font-semibold text-[10px] block">No. Part :</span>
                                    <b>${esc(partNo)}</b>
                                </div>
                                <div class="col-span-3 p-1 border-r border-black">
                                    <span class="text-slate-500 font-semibold text-[10px] block">Mesin :</span>
                                    <b>${esc(mcNumber)}</b>
                                </div>
                                <div class="col-span-2 p-1 border-r border-black text-center">
                                    <span class="text-slate-500 font-semibold text-[10px] block">TGL CEK</span>
                                    <b>${esc(tglCek)}</b>
                                </div>
                                <div class="col-span-1 p-1 text-center">
                                    <span class="text-slate-500 font-semibold text-[10px] block">SHIFT</span>
                                    <b>${esc(shift)}</b>
                                </div>
                            </div>
                        </div>

                        <!-- 3. DRAWING / SKETS -->
                        <div class="border-b-2 border-black p-2 font-sans bg-white">
                            <div class="font-bold text-[11px] italic mb-1">Drawing / Skets :</div>
                            <div class="flex items-center justify-center p-1 bg-white border border-slate-300">
                                ${illustrations.length > 0 ? `
                                    <img src="${esc(illustrations[0])}" class="max-h-52 mx-auto object-contain" alt="Drawing Skets Part">
                                ` : `
                                    <div class="h-32 flex items-center justify-center text-slate-400 italic text-xs">
                                        (Drawing part belum dilampirkan)
                                    </div>
                                `}
                            </div>
                        </div>

                        <!-- 4. TABEL PEMERIKSAAN (A. DIMENSI & B. VISUAL) -->
                        <div class="border-b-2 border-black font-sans">
                            <table class="w-full border-collapse text-[10px]">
                                <thead>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th rowspan="2" class="p-1 border-r border-black w-7">No</th>
                                        <th rowspan="2" colspan="2" class="p-1 border-r border-black w-32">Point Cek</th>
                                        <th rowspan="2" class="p-1 border-r border-black w-24">Alat ukur</th>
                                        <th rowspan="2" class="p-1 border-r border-black">Standard/Spesifikasi</th>
                                        <th rowspan="2" class="p-1 border-r border-black w-14">Waktu<br>Periode<br>Sample</th>
                                        <th colspan="3" class="p-1 border-r border-black border-b border-black">Pengukuran</th>
                                        <th rowspan="2" class="p-1 w-20">Keterangan</th>
                                    </tr>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th class="p-1 border-r border-black w-12">Awal</th>
                                        <th class="p-1 border-r border-black w-12">Tengah</th>
                                        <th class="p-1 border-r border-black w-12">Akhir</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rowsDimensiHtml}
                                    ${rowsVisualHtml}
                                </tbody>
                            </table>
                        </div>

                        <!-- 5. C. NOTE -->
                        <div class="border-b-2 border-black p-2 font-sans text-[10px]">
                            <b class="italic">C. Note :</b>
                            <div class="mt-0.5 text-slate-800 pl-4 font-normal">${esc(ird.note || '-')}</div>
                        </div>

                        <!-- 6. AKURASI PENGUKURAN & KEPUTUSAN STAMP (OK / NG) -->
                        <div class="grid grid-cols-12 border-b-2 border-black items-stretch">
                            <div class="col-span-7 p-2 border-r-2 border-black space-y-1">
                                <div class="font-bold text-[11px] uppercase tracking-wider mb-1">Akurasi Pengukuran :</div>
                                <div class="grid grid-cols-3 gap-2 text-center text-[10px]">
                                    <div class="border border-black p-1">
                                        <span class="block text-slate-500 font-semibold">Total Cek</span>
                                        <b class="text-xs">${displayTotalCek}</b>
                                    </div>
                                    <div class="border border-black p-1">
                                        <span class="block text-slate-500 font-semibold">OK</span>
                                        <b class="text-xs text-emerald-700">${displayTotalOk}</b>
                                    </div>
                                    <div class="border border-black p-1">
                                        <span class="block text-slate-500 font-semibold">Persentase</span>
                                        <b class="text-xs text-blue-700">${displayAccuracy}</b>
                                    </div>
                                </div>
                            </div>

                            <div class="col-span-5 p-2 flex flex-col items-center justify-center text-center">
                                <span class="font-bold text-[11px] uppercase tracking-wider font-serif mb-1">KEPUTUSAN</span>
                                <div class="flex items-center justify-center gap-6">
                                    <div class="w-16 h-10 border-2 rounded-full flex items-center justify-center font-black text-sm ${isActual && overallJudgment === 'OK' ? 'border-black text-black ring-2 ring-black font-extrabold' : 'border-slate-300 text-slate-300'}">
                                        OK
                                    </div>
                                    <div class="w-16 h-10 border-2 rounded-full flex items-center justify-center font-black text-sm ${isActual && overallJudgment === 'NG' ? 'border-red-600 text-red-600 ring-2 ring-red-600 font-extrabold' : 'border-slate-300 text-slate-300'}">
                                        NG
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- 7. REVISION TABLE & APPROVAL BOX (WITH LARGE STAMP Q) -->
                        <div class="grid grid-cols-12 text-[10px]">
                            <!-- Revision Table (Left) -->
                            <div class="col-span-7 border-r-2 border-black">
                                <table class="w-full text-center border-collapse">
                                    <thead>
                                        <tr class="bg-slate-50 border-b border-black font-bold">
                                            <th class="p-1 border-r border-black w-8">No</th>
                                            <th class="p-1 border-r border-black w-24">Tanggal</th>
                                            <th class="p-1 border-r border-black">Item perubahan</th>
                                            <th class="p-1 border-r border-black w-16">PIC</th>
                                            <th class="p-1 w-16">Sign</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${revisionRowsHtml}
                                    </tbody>
                                </table>
                            </div>

                            <!-- Approval Box (Right) with Large Q Stamp Watermark -->
                            <div class="col-span-5 text-center relative overflow-hidden flex flex-col justify-between">
                                <div class="font-bold border-b border-black py-0.5 bg-slate-50 text-[10px]">PT MADA WIKRI TUNGGAL</div>
                                <div class="grid grid-cols-3 divide-x divide-black text-[9px] h-14 relative z-10">
                                    <div class="p-1 flex flex-col justify-between">
                                        <span class="font-bold uppercase">APPROVED</span>
                                        <span class="font-mono text-[10px] font-bold text-slate-800">${esc(ird.approved_by || 'Deni')}</span>
                                    </div>
                                    <div class="p-1 flex flex-col justify-between">
                                        <span class="font-bold uppercase">CHECKED</span>
                                        <span class="font-mono text-[10px] font-bold text-slate-800">QC Lead</span>
                                    </div>
                                    <div class="p-1 flex flex-col justify-between">
                                        <span class="font-bold uppercase">INSPECTED</span>
                                        <span class="font-mono text-[10px] font-bold text-slate-800">${esc(report?.qc_nama || (ird.inspected_by || 'QC'))}</span>
                                    </div>
                                </div>
                                <!-- Large Stamp Q Watermark -->
                                <div class="absolute right-6 bottom-0 text-6xl font-serif font-black text-black/15 select-none pointer-events-none z-0">
                                    Q
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="text-right text-[10px] font-mono italic mt-1 font-bold text-slate-600">
                        ${esc(formCode)} Rev: ${esc(revNo)}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    // -------------------------------------------------------------
    // 11. RENDER SHEET FINAL (FORM-QC-03 REVISION: 02)
    // -------------------------------------------------------------
    renderSheetFinal(ird, report) {
        const partName = (report ? report.nama_part : ird.product_name) || 'COVER,FUEL TANK';
        const partNo = (report ? report.nomor_part : ird.product_no) || '17575-K2S -N801';
        const customer = (report ? report.nama_customer : ird.supplier_name) || 'PT ASTRA HONDA MOTOR';
        const proses = ird.proses_name || 'Injection';
        const qtyDelivery = report ? (report.qty_delivery ? (report.qty_delivery + ' pcs') : '') : '';
        const lotNo = report ? (report.no_lot || '') : '';
        const formCode = ird.form_code || 'Form-QC-03';
        const revNo = ird.rev_no || '02';
        const hal = ird.hal || '1 / 1';

        const illustrations = ird.illustrations || ['uploads/ird/cover_fuel_tank_sketch.jpg'];
        const pointChecks = ird.point_checks || [];
        const actualResults = report?.ird_results || [];
        const isActual = Boolean(report && Array.isArray(actualResults) && actualResults.length > 0);

        const sourcePoints = isActual ? actualResults : (Array.isArray(pointChecks) ? pointChecks : []);

        // 1. Build flat list of points (same as IRD Process; only merge sub-standards if a single point has multiple standards)
        const groups = [];

        sourcePoints.forEach(p => {
            const itemStr = (p.item_checked || '').trim();
            let stdLines = [];
            if (Array.isArray(p.standards) && p.standards.length > 0) {
                stdLines = p.standards.map(s => typeof s === 'string' ? s : (s.standard || ''));
            } else if (p.standard) {
                stdLines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            }
            if (stdLines.length > 1) {
                groups.push({
                    base: itemStr,
                    hasLabel: false,
                    items: stdLines.map((line, sIdx) => ({
                        ...p,
                        label: '',
                        standard: line,
                        samples: (Array.isArray(p.samples_multi) && p.samples_multi[sIdx]) ? p.samples_multi[sIdx] : (p.samples || ['OK', 'OK', 'OK', 'OK', 'OK']),
                        judgment: (Array.isArray(p.judgment_multi) && p.judgment_multi[sIdx]) ? p.judgment_multi[sIdx] : (p.judgment || 'O')
                    }))
                });
            } else {
                groups.push({
                    base: itemStr,
                    hasLabel: false,
                    items: [{ ...p, label: '', standard: stdLines[0] || (p.standard || '-') }]
                });
            }
        });

        // 2. Build rows HTML
        let rowsHtml = '';
        groups.forEach((g, gIdx) => {
            const gNo = gIdx + 1;
            const rowSpan = g.items.length;

            if (rowSpan === 1) {
                const it = g.items[0];
                let s1 = '&nbsp;', s2 = '&nbsp;', s3 = '&nbsp;', s4 = '&nbsp;', s5 = '&nbsp;', jdg = '&nbsp;';
                if (isActual) {
                    const smp = it.samples || {};
                    s1 = esc(smp.s1 ?? (Array.isArray(smp) ? smp[0] : 'OK'));
                    s2 = esc(smp.s2 ?? (Array.isArray(smp) ? smp[1] : 'OK'));
                    s3 = esc(smp.s3 ?? (Array.isArray(smp) ? smp[2] : 'OK'));
                    s4 = esc(smp.s4 ?? (Array.isArray(smp) ? smp[3] : 'OK'));
                    s5 = esc(smp.s5 ?? (Array.isArray(smp) ? smp[4] : 'OK'));
                    jdg = it.judgment || ([s1, s2, s3, s4, s5].includes('NG') || [s1, s2, s3, s4, s5].includes('X') ? 'X' : 'O');
                }

                rowsHtml += `
                    <tr class="border-b border-black text-[10px]">
                        <td class="text-center font-bold p-1 border-r border-black w-8">${gNo}</td>
                        <td colspan="2" class="p-1 border-r border-black font-semibold text-center w-36">${esc(it.item_checked)}</td>
                        <td class="p-1 border-r border-black text-center w-28">${esc(it.methode || '-')}</td>
                        <td class="p-1 border-r border-black font-mono text-center">${formatStandardDisplay(it.standard || '-')}</td>
                        <td class="p-1 border-r border-black text-center font-mono w-8 ${s1 === 'NG' || s1 === 'X' ? 'text-red-600 font-bold' : ''}">${s1}</td>
                        <td class="p-1 border-r border-black text-center font-mono w-8 ${s2 === 'NG' || s2 === 'X' ? 'text-red-600 font-bold' : ''}">${s2}</td>
                        <td class="p-1 border-r border-black text-center font-mono w-8 ${s3 === 'NG' || s3 === 'X' ? 'text-red-600 font-bold' : ''}">${s3}</td>
                        <td class="p-1 border-r border-black text-center font-mono w-8 ${s4 === 'NG' || s4 === 'X' ? 'text-red-600 font-bold' : ''}">${s4}</td>
                        <td class="p-1 border-r border-black text-center font-mono w-8 ${s5 === 'NG' || s5 === 'X' ? 'text-red-600 font-bold' : ''}">${s5}</td>
                        <td class="p-1 text-center font-black w-16 ${jdg === 'X' ? 'text-red-600' : (jdg === 'O' ? 'text-emerald-700' : '')}">${jdg}</td>
                    </tr>
                `;
            } else {
                for (let i = 0; i < rowSpan; i++) {
                    const it = g.items[i];
                    let stdSpan = 1;
                    if (g.hasLabel && i % 2 === 0 && i + 1 < rowSpan && g.items[i + 1].standard === it.standard) {
                        stdSpan = 2;
                    }
                    const isMergedFromPrev = (g.hasLabel && i % 2 === 1 && g.items[i - 1].standard === it.standard);

                    let s1 = '&nbsp;', s2 = '&nbsp;', s3 = '&nbsp;', s4 = '&nbsp;', s5 = '&nbsp;', jdg = '&nbsp;';
                    if (isActual) {
                        const smp = it.samples || {};
                        s1 = esc(smp.s1 ?? (Array.isArray(smp) ? smp[0] : 'OK'));
                        s2 = esc(smp.s2 ?? (Array.isArray(smp) ? smp[1] : 'OK'));
                        s3 = esc(smp.s3 ?? (Array.isArray(smp) ? smp[2] : 'OK'));
                        s4 = esc(smp.s4 ?? (Array.isArray(smp) ? smp[3] : 'OK'));
                        s5 = esc(smp.s5 ?? (Array.isArray(smp) ? smp[4] : 'OK'));
                        jdg = it.judgment || ([s1, s2, s3, s4, s5].includes('NG') || [s1, s2, s3, s4, s5].includes('X') ? 'X' : 'O');
                    }

                    if (i === 0) {
                        rowsHtml += `
                            <tr class="border-b border-black text-[10px]">
                                <td rowspan="${rowSpan}" class="text-center font-bold p-1 border-r border-black align-middle bg-white w-8">${gNo}</td>
                                ${g.hasLabel ? `
                                    <td rowspan="${rowSpan}" class="p-1 border-r border-black font-semibold align-middle text-center bg-white w-28">${esc(g.base)}</td>
                                    <td class="p-1 border-r border-black text-center font-bold w-8">${esc(it.label)}</td>
                                    <td class="p-1 border-r border-black text-center w-28">${esc(it.methode || '-')}</td>
                                    ${stdSpan > 1 ? `<td rowspan="${stdSpan}" class="p-1 border-r border-black font-mono text-center align-middle bg-white">${formatStandardDisplay(it.standard)}</td>` : `<td class="p-1 border-r border-black font-mono text-center">${formatStandardDisplay(it.standard)}</td>`}
                                ` : `
                                    <td rowspan="${rowSpan}" colspan="2" class="p-1 border-r border-black font-semibold align-middle text-center bg-white w-36">${esc(g.base)}</td>
                                    <td rowspan="${rowSpan}" class="p-1 border-r border-black text-center align-middle bg-white w-28">${esc(it.methode || '-')}</td>
                                    <td class="p-1 border-r border-black font-mono text-center">${formatStandardDisplay(it.standard)}</td>
                                `}
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s1 === 'NG' || s1 === 'X' ? 'text-red-600 font-bold' : ''}">${s1}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s2 === 'NG' || s2 === 'X' ? 'text-red-600 font-bold' : ''}">${s2}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s3 === 'NG' || s3 === 'X' ? 'text-red-600 font-bold' : ''}">${s3}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s4 === 'NG' || s4 === 'X' ? 'text-red-600 font-bold' : ''}">${s4}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s5 === 'NG' || s5 === 'X' ? 'text-red-600 font-bold' : ''}">${s5}</td>
                                <td class="p-1 text-center font-black w-16 ${jdg === 'X' ? 'text-red-600' : (jdg === 'O' ? 'text-emerald-700' : '')}">${jdg}</td>
                            </tr>
                        `;
                    } else {
                        rowsHtml += `
                            <tr class="border-b border-black text-[10px]">
                                ${g.hasLabel ? `
                                    <td class="p-1 border-r border-black text-center font-bold w-8">${esc(it.label)}</td>
                                    <td class="p-1 border-r border-black text-center w-28">${esc(it.methode || '-')}</td>
                                    ${isMergedFromPrev ? '' : (stdSpan > 1 ? `<td rowspan="${stdSpan}" class="p-1 border-r border-black font-mono text-center align-middle bg-white">${formatStandardDisplay(it.standard)}</td>` : `<td class="p-1 border-r border-black font-mono text-center">${formatStandardDisplay(it.standard)}</td>`)}
                                ` : `
                                    <td class="p-1 border-r border-black font-mono text-center">${formatStandardDisplay(it.standard)}</td>
                                `}
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s1 === 'NG' || s1 === 'X' ? 'text-red-600 font-bold' : ''}">${s1}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s2 === 'NG' || s2 === 'X' ? 'text-red-600 font-bold' : ''}">${s2}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s3 === 'NG' || s3 === 'X' ? 'text-red-600 font-bold' : ''}">${s3}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s4 === 'NG' || s4 === 'X' ? 'text-red-600 font-bold' : ''}">${s4}</td>
                                <td class="p-1 border-r border-black text-center font-mono w-8 ${s5 === 'NG' || s5 === 'X' ? 'text-red-600 font-bold' : ''}">${s5}</td>
                                <td class="p-1 text-center font-black w-16 ${jdg === 'X' ? 'text-red-600' : (jdg === 'O' ? 'text-emerald-700' : '')}">${jdg}</td>
                            </tr>
                        `;
                    }
                }
            }
        });

        const overallJudgment = isActual ? (report.ird_overall_judgment || (report.keputusan === 'Reject' ? 'NG' : 'OK')) : null;

        Swal.fire({
            title: '',
            width: '920px',
            html: `
                <div class="text-left font-serif text-black print:text-black bg-white p-2">
                    <!-- Actions Bar -->
                    <div class="no-print flex items-center justify-between pb-3 mb-3 border-b font-sans">
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-1 bg-emerald-100 text-emerald-900 rounded-md text-xs font-bold border border-emerald-200">
                                Lembar Dokumen IRD Final
                            </span>
                            <span class="text-xs text-slate-500 font-mono">${esc(formCode)} Revision : ${esc(revNo)}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="Views.IRD.printSheet()" class="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-print"></i> Cetak / Print Lembar IRD
                            </button>
                            <button type="button" onclick="Swal.close()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold">
                                Tutup
                            </button>
                        </div>
                    </div>

                    <!-- PRINTABLE CONTAINER (FORM-QC-03 REVISION: 02) - 100% PERSIS GAMBAR RESMI -->
                    <div id="ird-printable-document" class="border-2 border-black p-3 text-[11px] leading-snug bg-white text-black font-sans">
                        
                        <!-- 1. HEADER (LOGO + JUDUL INSPECTION RESULT DATA - TANPA FINAL INSPECTION) -->
                        <div class="grid grid-cols-12 border-b-2 border-black pb-1.5 items-center">
                            <div class="col-span-3 flex items-center gap-2 pl-1">
                                <img src="assets/img/logo-mwt.png" alt="Logo PT MWT" class="w-12 h-12 object-contain flex-shrink-0">
                                <div class="font-sans font-black text-[10px] leading-tight text-slate-900">
                                    PT. MADA WIKRI TUNGGAL
                                </div>
                            </div>
                            <div class="col-span-9 text-center pr-12">
                                <h2 class="text-2xl font-bold font-serif tracking-wider uppercase text-black">INSPECTION RESULT DATA</h2>
                            </div>
                        </div>

                        <!-- 2. SUB-HEADER BAR (NO FORM & REVISION DI KIRI, PAGE DI KANAN SEJAJAR KOTAK OK/NG) -->
                        <div class="grid grid-cols-12 border-b-2 border-black text-[10px] font-mono leading-normal bg-white">
                            <div class="col-span-8 flex items-center divide-x-2 divide-black border-r-2 border-black">
                                <div class="px-2 py-0.5">
                                    <span class="font-sans font-semibold">No : </span><b>${esc(formCode)}</b>
                                </div>
                                <div class="px-3 py-0.5">
                                    <span class="font-sans font-semibold">Revision : </span><b>${esc(revNo)}</b>
                                </div>
                            </div>
                            <div class="col-span-4 px-2 py-0.5 text-left font-sans font-semibold">
                                Page &nbsp;&nbsp;: <b>${esc(hal)}</b>
                            </div>
                        </div>

                        <!-- 3. METADATA (6 BARIS DI KIRI) + KOTAK BESAR OK & NG DI KANAN -->
                        <div class="grid grid-cols-12 border-b-2 border-black text-[11px] font-sans">
                            <!-- Left: 6 rows of metadata -->
                            <div class="col-span-8 border-r-2 border-black divide-y divide-black">
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center">
                                    <span class="col-span-3 font-bold italic">Customer</span>
                                    <span class="col-span-9 font-bold uppercase">: ${esc(customer)}</span>
                                </div>
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center">
                                    <span class="col-span-3 font-bold italic">Part Name</span>
                                    <span class="col-span-9 font-bold uppercase">: ${esc(partName)}</span>
                                </div>
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center font-mono">
                                    <span class="col-span-3 font-bold font-sans italic">Part No</span>
                                    <span class="col-span-9 font-bold">: ${esc(partNo)}</span>
                                </div>
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center">
                                    <span class="col-span-3 font-bold italic">Process</span>
                                    <span class="col-span-9 font-bold uppercase">: ${esc(proses)}</span>
                                </div>
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center">
                                    <span class="col-span-3 font-bold italic">Qty. Delivery</span>
                                    <span class="col-span-9 font-bold">: ${qtyDelivery}</span>
                                </div>
                                <div class="grid grid-cols-12 px-2 py-0.5 items-center font-mono">
                                    <span class="col-span-3 font-bold font-sans italic">Lot No</span>
                                    <span class="col-span-9 font-bold">: ${lotNo}</span>
                                </div>
                            </div>

                            <!-- Right: Large OK & NG box spanning the 6 rows -->
                            <div class="col-span-4 flex items-center justify-around px-4 py-2 bg-white select-none">
                                <div class="w-20 h-14 flex items-center justify-center text-4xl font-serif ${isActual && overallJudgment === 'OK' ? 'border-4 border-black text-black rounded-full ring-2 ring-black font-black' : (isActual ? 'text-slate-300 font-bold' : 'text-black font-bold')}">
                                    OK
                                </div>
                                <div class="w-20 h-14 flex items-center justify-center text-4xl font-serif ${isActual && overallJudgment === 'NG' ? 'border-4 border-red-600 text-red-600 rounded-full ring-2 ring-red-600 font-black' : (isActual ? 'text-slate-300 font-bold' : 'text-black font-bold')}">
                                    NG
                                </div>
                            </div>
                        </div>

                        <!-- 4. ILLUSTRATION SECTION -->
                        <div class="border-b-2 border-black p-2 font-sans bg-white relative">
                            <div class="font-bold text-[10px] uppercase font-mono tracking-wider mb-1">ILLUSTRATION :</div>
                            <div class="flex items-center justify-center p-1 bg-white">
                                ${illustrations.length > 0 ? `
                                    <img src="${esc(illustrations[0])}" class="max-h-56 mx-auto object-contain" alt="Illustration Drawing">
                                ` : `
                                    <div class="h-32 flex items-center justify-center text-slate-400 italic text-xs">
                                        (Illustration drawing belum dilampirkan)
                                    </div>
                                `}
                            </div>
                            <div class="text-right text-[10px] font-sans font-semibold text-slate-700 pr-2">
                                Unit : mm
                            </div>
                        </div>

                        <!-- 5. INSPECTION TABLE (1-12) -->
                        <div class="border-b-2 border-black font-sans">
                            <table class="w-full border-collapse text-[10px]">
                                <thead>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th rowspan="2" class="p-1 border-r border-black w-8">NO</th>
                                        <th rowspan="2" colspan="2" class="p-1 border-r border-black w-36">INSPECTION ITEM</th>
                                        <th rowspan="2" class="p-1 border-r border-black w-28">INSPECTION<br>METHOD EQUIP</th>
                                        <th rowspan="2" class="p-1 border-r border-black">STANDARD</th>
                                        <th colspan="5" class="p-1 border-r border-black border-b border-black">SAMPLE</th>
                                        <th rowspan="2" class="p-1 w-16">JUDGMENT</th>
                                    </tr>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th class="p-1 border-r border-black w-8">1</th>
                                        <th class="p-1 border-r border-black w-8">2</th>
                                        <th class="p-1 border-r border-black w-8">3</th>
                                        <th class="p-1 border-r border-black w-8">4</th>
                                        <th class="p-1 border-r border-black w-8">5</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rowsHtml}
                                </tbody>
                            </table>
                        </div>

                        <!-- 6. INSP EQUIP & SERIAL NO & LEGEND -->
                        <div class="border-b border-black grid grid-cols-12 text-[10px] p-1 items-center">
                            <div class="col-span-5">
                                Insp. Equip. : <span class="font-mono">${esc(ird.instrument_inspection || 'CMM, D. Caliper, Visual')}</span>
                            </div>
                            <div class="col-span-4">
                                Serial No. : <span class="font-mono">-</span>
                            </div>
                            <div class="col-span-3 text-right pr-2 font-bold font-mono">
                                O : OK &nbsp;&nbsp;&nbsp;&nbsp; X : NG
                            </div>
                        </div>

                        <!-- 7. STATS, NOTE & LABEL TAG CONFORM ROW -->
                        <div class="border-b-2 border-black grid grid-cols-12 text-[10px] divide-x divide-black">
                            <!-- Visual check stats -->
                            <div class="col-span-3 p-1.5 space-y-1">
                                <div class="flex justify-between">
                                    <span>Qty. Check Visual</span>
                                    <span class="font-mono"><b>${isActual ? (report?.sampling_qty || 5) : ''}</b> Pcs</span>
                                </div>
                                <div class="flex justify-between">
                                    <span>NG</span>
                                    <span class="font-mono"><b>${isActual ? ((report?.temuan_ng || []).length || 0) : ''}</b> Pcs</span>
                                </div>
                                <div class="flex justify-between">
                                    <span>NG Ratio</span>
                                    <span class="font-mono"><b>${isActual ? '0' : ''}</b> %</span>
                                </div>
                            </div>

                            <!-- NOTE -->
                            <div class="col-span-5 p-1.5 flex flex-col justify-start">
                                <span class="font-bold">NOTE :</span>
                                <span class="text-slate-800 text-[10px] mt-0.5">${esc(ird.note || '')}</span>
                            </div>

                            <!-- Label Tag Conform -->
                            <div class="col-span-4 p-1.5 flex flex-col justify-between">
                                <div class="font-bold border-b border-black pb-0.5">Label Tag conform to actual product ?</div>
                                <div class="flex items-center justify-around py-1 font-bold">
                                    <span class="flex items-center gap-1.5">
                                        <span class="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-black">${isActual && report?.label_tag_conform !== 'No' ? '✓' : ''}</span>
                                        <span>Yes</span>
                                    </span>
                                    <span class="flex items-center gap-1.5">
                                        <span class="w-3.5 h-3.5 border border-black inline-flex items-center justify-center text-[10px] font-black">${isActual && report?.label_tag_conform === 'No' ? '✓' : ''}</span>
                                        <span>No</span>
                                    </span>
                                </div>
                            </div>
                        </div>

                        <!-- 8. BOTTOM APPROVAL & REVISION TABLE -->
                        <div class="grid grid-cols-12 text-[10px] divide-x-2 divide-black">
                            <!-- Left: MADE / CHECKED / APPROVED -->
                            <div class="col-span-4">
                                <table class="w-full text-center border-collapse text-[9px]">
                                    <thead>
                                        <tr class="bg-slate-50 border-b border-black font-bold">
                                            <th class="p-1 border-r border-black w-14"></th>
                                            <th class="p-1 border-r border-black w-16">DATE</th>
                                            <th class="p-1">SIGN / NAME</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="border-b border-black">
                                            <td class="p-1 border-r border-black font-bold text-left pl-1">MADE</td>
                                            <td class="p-1 border-r border-black">22/04/2026</td>
                                            <td class="p-1 italic font-serif">/ Lutfi</td>
                                        </tr>
                                        <tr class="border-b border-black">
                                            <td class="p-1 border-r border-black font-bold text-left pl-1">CHECKED</td>
                                            <td class="p-1 border-r border-black">22/04/2026</td>
                                            <td class="p-1 italic font-serif">/ Lilik</td>
                                        </tr>
                                        <tr>
                                            <td class="p-1 border-r border-black font-bold text-left pl-1">APPROVED</td>
                                            <td class="p-1 border-r border-black">22/04/2026</td>
                                            <td class="p-1 italic font-serif">/ Deni</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <!-- Middle: REVISION Table -->
                            <div class="col-span-5">
                                <table class="w-full text-center border-collapse text-[9px]">
                                    <thead>
                                        <tr class="bg-slate-50 border-b border-black font-bold">
                                            <th class="p-1 border-r border-black w-6"></th>
                                            <th class="p-1 border-r border-black">REVISION</th>
                                            <th class="p-1 border-r border-black w-16">DATE</th>
                                            <th class="p-1">SIGN / NAME</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="border-b border-black h-5">
                                            <td class="p-1 border-r border-black text-center font-bold">▲</td>
                                            <td class="p-1 border-r border-black"></td>
                                            <td class="p-1 border-r border-black"></td>
                                            <td class="p-1"></td>
                                        </tr>
                                        <tr class="border-b border-black h-5">
                                            <td class="p-1 border-r border-black text-center font-bold">▲</td>
                                            <td class="p-1 border-r border-black"></td>
                                            <td class="p-1 border-r border-black"></td>
                                            <td class="p-1"></td>
                                        </tr>
                                        <tr class="h-5">
                                            <td class="p-1 border-r border-black text-center font-bold font-mono">▲ 01</td>
                                            <td class="p-1 border-r border-black text-left pl-1">Pembuatan Pertama</td>
                                            <td class="p-1 border-r border-black">22/04/2026</td>
                                            <td class="p-1 italic font-serif">/ Lutfi</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <!-- Right: INSPECTED / APPROVED Boxes -->
                            <div class="col-span-3 text-center">
                                <table class="w-full text-center border-collapse text-[9px] h-full">
                                    <thead>
                                        <tr class="bg-slate-50 border-b border-black font-bold">
                                            <th class="p-1 border-r border-black w-1/2">INSPECTED</th>
                                            <th class="p-1 w-1/2">APPROVED</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="h-14">
                                            <td class="p-1 border-r border-black align-bottom pb-1 font-bold font-mono text-[10px]">
                                                ${isActual ? esc(report?.qc_nama || 'OQC') : 'OQC'}
                                            </td>
                                            <td class="p-1 align-bottom pb-1 font-bold font-mono text-[10px]">
                                                ${isActual ? 'Co. QC' : 'Co. QC'}
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div class="text-right text-[10px] font-mono italic mt-1 font-bold text-slate-600">
                        ${esc(formCode)} Revision: ${esc(revNo)}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    renderSheetIncoming(ird, report) {
        const supplier = (report ? report.nama_supplier : ird.supplier_name) || '-';
        const productName = (report ? report.nama_item : ird.product_name) || '-';
        const productNo = (report ? report.nomor_item : ird.product_no) || '-';
        const lotNo = report ? report.no_lot : '';
        const receivedDate = report ? formatDate(report.tanggal_waktu) : '';
        const qtyReceived = report ? `${report.qty_total} ${esc(report.satuan)}` : '';
        const formCode = ird.form_code || 'FORM-QC-01 REV.03';
        const revNo = ird.rev_no || '00';
        const revNote = ird.rev_note || 'Pembuatan Pertama';
        const revDate = ird.rev_date ? formatDate(ird.rev_date) : '10/03/2025';
        const preparedBy = ird.prepared_by || 'NUR C';

        const illustrations = ird.illustrations || [];
        const pointChecks = ird.point_checks || [];
        const actualResults = report?.ird_results || [];
        const isActual = Boolean(report && actualResults.length > 0);

        const inspectorName = isActual ? (report.ird_inspected_by || report.created_by_name || '') : '';
        const inspectorTtd = isActual ? (report.ird_inspected_ttd || '') : '';
        const inspectedDate = isActual ? (report.ird_inspected_at ? formatDate(report.ird_inspected_at) : (receivedDate || '')) : '';

        const isApproved = isActual && report.ird_approval_status === 'approved';
        const approverName = isApproved ? (report.ird_approved_by || '') : '';
        const approverTtd = isApproved ? (report.ird_approved_ttd || '') : '';
        const approvedDate = isApproved ? (report.ird_approved_at ? formatDate(report.ird_approved_at) : '') : '';

        const instrument = isActual ? (report.ird_instrument || '-') : '-';
        const note = isActual ? (report.ird_note || '') : '';

        let rowsHtml = '';
        const sourcePoints = isActual ? actualResults : (Array.isArray(pointChecks) ? pointChecks : []);

        // Group points for merged rowspan display
        const groupedRows = [];
        let curGroup = null;

        sourcePoints.forEach((p, idx) => {
            let stdLines = [];
            if (Array.isArray(p.standards) && p.standards.length > 0) {
                stdLines = p.standards.map(s => typeof s === 'string' ? s : (s.standard || ''));
            } else if (p.standard) {
                stdLines = String(p.standard).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            }
            if (stdLines.length === 0) stdLines = ['-'];

            const itemChecked = (p.item_checked || '').trim();
            const methode = (p.methode || 'Visual').trim();

            if (stdLines.length > 1) {
                const subItems = stdLines.map((line, sIdx) => ({
                    item_checked: itemChecked,
                    methode: methode,
                    standard: line,
                    samples: (Array.isArray(p.samples_multi) && p.samples_multi[sIdx]) ? p.samples_multi[sIdx] : (p.samples || ['OK', 'OK', 'OK', 'OK', 'OK']),
                    judgment: (Array.isArray(p.judgment_multi) && p.judgment_multi[sIdx]) ? p.judgment_multi[sIdx] : (p.judgment || 'O')
                }));
                groupedRows.push({
                    no: groupedRows.length + 1,
                    item_checked: itemChecked,
                    methode: methode,
                    items: subItems
                });
                curGroup = null;
            } else {
                if (curGroup && curGroup.item_checked.toLowerCase() === itemChecked.toLowerCase() && curGroup.methode.toLowerCase() === methode.toLowerCase()) {
                    curGroup.items.push({
                        item_checked: itemChecked,
                        methode: methode,
                        standard: stdLines[0],
                        samples: p.samples || ['OK', 'OK', 'OK', 'OK', 'OK'],
                        judgment: p.judgment || 'O'
                    });
                } else {
                    curGroup = {
                        no: groupedRows.length + 1,
                        item_checked: itemChecked,
                        methode: methode,
                        items: [{
                            item_checked: itemChecked,
                            methode: methode,
                            standard: stdLines[0],
                            samples: p.samples || ['OK', 'OK', 'OK', 'OK', 'OK'],
                            judgment: p.judgment || 'O'
                        }]
                    };
                    groupedRows.push(curGroup);
                }
            }
        });

        groupedRows.forEach(g => {
            const rowSpan = g.items.length;
            g.items.forEach((it, sIdx) => {
                const s = it.samples || ['OK', 'OK', 'OK', 'OK', 'OK'];
                const jdg = it.judgment || 'O';
                const isNg = isActual && (jdg === 'NG' || jdg === 'X');
                if (sIdx === 0) {
                    rowsHtml += `
                        <tr class="border-b border-black">
                            <td rowspan="${rowSpan}" class="text-center font-bold p-1 border-r border-black align-middle bg-white w-8">${g.no}</td>
                            <td rowspan="${rowSpan}" class="p-1 border-r border-black font-semibold align-middle bg-white w-48">${esc(g.item_checked)}</td>
                            <td rowspan="${rowSpan}" class="p-1 border-r border-black text-center align-middle bg-white w-24">${esc(g.methode || 'Visual')}</td>
                            <td class="p-1 border-r border-black font-mono">${formatStandardDisplay(it.standard)}</td>
                            ${[0, 1, 2, 3, 4].map(i => `
                                <td class="p-1 border-r border-black text-center font-bold font-mono w-10 ${isActual && s[i] === 'NG' ? 'text-red-600' : ''}">${isActual ? esc(s[i] || (isNg ? '-' : 'OK')) : '&nbsp;'}</td>
                            `).join('')}
                            <td class="p-1 text-center font-black w-14 ${isNg ? 'text-red-600' : 'text-emerald-700'}">${isActual ? esc(jdg) : '&nbsp;'}</td>
                        </tr>
                    `;
                } else {
                    rowsHtml += `
                        <tr class="border-b border-black">
                            <td class="p-1 border-r border-black font-mono">${formatStandardDisplay(it.standard)}</td>
                            ${[0, 1, 2, 3, 4].map(i => `
                                <td class="p-1 border-r border-black text-center font-bold font-mono w-10 ${isActual && s[i] === 'NG' ? 'text-red-600' : ''}">${isActual ? esc(s[i] || (isNg ? '-' : 'OK')) : '&nbsp;'}</td>
                            `).join('')}
                            <td class="p-1 text-center font-black w-14 ${isNg ? 'text-red-600' : 'text-emerald-700'}">${isActual ? esc(jdg) : '&nbsp;'}</td>
                        </tr>
                    `;
                }
            });
        });

        const overallJudgment = report?.ird_overall_judgment || 'OK';

        Swal.fire({
            title: '',
            width: '850px',
            html: `
                <div class="text-left font-serif text-black print:text-black bg-white p-2">
                    <!-- Actions Bar -->
                    <div class="no-print flex items-center justify-between pb-3 mb-3 border-b font-sans">
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-1 bg-blue-100 text-blue-900 rounded-md text-xs font-bold border border-blue-200">
                                Dokumen Standar IRD Incoming
                            </span>
                            <span class="text-xs text-slate-500 font-mono">${esc(formCode)}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="Views.IRD.printSheet()" class="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all">
                                <i class="fa-solid fa-print"></i> Cetak / Print Lembar IRD Incoming
                            </button>
                            <button type="button" onclick="Swal.close()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold">
                                Tutup
                            </button>
                        </div>
                    </div>

                    <!-- PRINTABLE CONTAINER (FORM-QC-01 REV.03) -->
                    <div id="ird-printable-document" class="border-2 border-black p-3 text-[11px] leading-snug bg-white text-black font-sans">
                        <!-- HEADER -->
                        <div class="grid grid-cols-12 border-b-2 border-black pb-2 items-center">
                            <div class="col-span-3 flex items-center gap-2">
                                <img src="assets/img/logo-mwt.png" alt="Logo PT MWT" class="w-14 h-14 object-contain flex-shrink-0">
                                <div class="font-sans font-black text-[11px] leading-tight text-slate-900">
                                    PT. MADA WIKRI<br>TUNGGAL
                                </div>
                            </div>
                            <div class="col-span-9 text-center pr-12">
                                <h2 class="text-xl font-bold font-serif tracking-wider uppercase">INSPECTION RESULT DATA</h2>
                                <h3 class="text-base font-bold font-serif tracking-widest uppercase mt-0.5">INCOMING</h3>
                            </div>
                        </div>

                        <!-- IDENTITAS & APPROVAL SIGN TABLE -->
                        <div class="border-b-2 border-black">
                            <table class="w-full border-collapse table-fixed text-[11px]">
                                <colgroup>
                                    <col style="width:18%">
                                    <col style="width:34%">
                                    <col style="width:14%">
                                    <col style="width:17%">
                                    <col style="width:17%">
                                </colgroup>
                                <tbody>
                                    <tr class="border-b border-black">
                                        <td class="font-bold py-1">Supplier/Subcont</td>
                                        <td class="py-1">: ${esc(supplier)}</td>
                                        <td rowspan="3" class="text-center font-bold italic border-l border-r border-black align-middle bg-slate-50/50">Sign</td>
                                        <td class="text-center font-bold py-1 border-r border-black">Inspected</td>
                                        <td class="text-center font-bold py-1">Approved</td>
                                    </tr>
                                    <tr class="border-b border-black">
                                        <td class="font-bold py-1">Product Name</td>
                                        <td class="py-1 font-semibold">: ${esc(productName)}</td>
                                        <td rowspan="2" class="text-center align-middle border-r border-black p-1 bg-white h-12">
                                            ${inspectorTtd ? `
                                                <img src="${esc(inspectorTtd)}" class="h-10 mx-auto object-contain" alt="TTD Inspected">
                                            ` : (inspectorName ? `
                                                <span class="text-[9px] font-bold text-emerald-700 border border-emerald-500 rounded px-1.5 py-0.5 uppercase">Signed</span>
                                            ` : '&nbsp;')}
                                        </td>
                                        <td rowspan="2" class="text-center align-middle p-1 bg-white h-12">
                                            ${approverTtd ? `
                                                <img src="${esc(approverTtd)}" class="h-10 mx-auto object-contain" alt="TTD Approved">
                                            ` : (approverName ? `
                                                <span class="text-[9px] font-bold text-blue-700 border border-blue-500 rounded px-1.5 py-0.5 uppercase">Approved</span>
                                            ` : '&nbsp;')}
                                        </td>
                                    </tr>
                                    <tr class="border-b border-black">
                                        <td class="font-bold py-1">Product No</td>
                                        <td class="py-1 font-mono">: ${esc(productNo)}</td>
                                    </tr>
                                    <tr class="border-b border-black">
                                        <td class="font-bold py-1">Lot No</td>
                                        <td class="py-1 font-mono">: ${esc(lotNo || '-')}</td>
                                        <td class="text-center font-bold italic border-l border-r border-black py-0.5 bg-slate-50/50">Name</td>
                                        <td class="text-center font-bold py-0.5 border-r border-black font-mono text-[10px]">${inspectorName ? esc(inspectorName) : '&nbsp;'}</td>
                                        <td class="text-center font-bold py-0.5 font-mono text-[10px]">${approverName ? esc(approverName) : '&nbsp;'}</td>
                                    </tr>
                                    <tr class="border-b border-black">
                                        <td class="font-bold py-1">Received Date</td>
                                        <td class="py-1">: ${esc(receivedDate || '-')}</td>
                                        <td class="text-center font-bold italic border-l border-r border-black py-0.5 bg-slate-50/50">Date</td>
                                        <td class="text-center py-0.5 border-r border-black font-mono text-[10px]">${inspectedDate ? esc(inspectedDate) : '&nbsp;'}</td>
                                        <td class="text-center py-0.5 font-mono text-[10px]">${approvedDate ? esc(approvedDate) : '&nbsp;'}</td>
                                    </tr>
                                    <tr>
                                        <td class="font-bold py-1">Qty Received</td>
                                        <td colspan="4" class="py-1 font-bold">: ${esc(qtyReceived || '-')}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- FOTO ILUSTRASI -->
                        <div class="border-b-2 border-black p-2 font-sans bg-white">
                            <div class="font-bold text-[11px] italic mb-1">Illustration :</div>
                            <div class="flex flex-wrap items-center justify-center gap-3 p-1">
                                ${illustrations.length > 0 ? illustrations.map(url => `
                                    <div class="border border-slate-300 p-1 bg-white">
                                        <img src="${esc(url)}" class="max-h-40 max-w-xs object-contain" alt="Ilustrasi Standar">
                                    </div>
                                `).join('') : `
                                    <div class="h-24 flex items-center justify-center text-slate-400 italic text-xs">
                                        (Foto panduan fisik standar belum dilampirkan)
                                    </div>
                                `}
                            </div>
                        </div>

                        <!-- TABEL POIN PEMERIKSAAN (1-5) -->
                        <div class="border-b-2 border-black font-sans">
                            <table class="w-full border-collapse text-[11px]">
                                <thead>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th rowspan="2" class="p-1 border-r border-black w-8">No</th>
                                        <th rowspan="2" class="p-1 border-r border-black w-40">Item Checked</th>
                                        <th rowspan="2" class="p-1 border-r border-black w-24">Methode</th>
                                        <th rowspan="2" class="p-1 border-r border-black">Standard</th>
                                        <th colspan="5" class="p-1 border-r border-black border-b border-black">Sample</th>
                                        <th rowspan="2" class="p-1 w-20">JUDGMENT</th>
                                    </tr>
                                    <tr class="bg-slate-100 text-center font-bold border-b border-black">
                                        <th class="p-1 border-r border-black w-8">1</th>
                                        <th class="p-1 border-r border-black w-8">2</th>
                                        <th class="p-1 border-r border-black w-8">3</th>
                                        <th class="p-1 border-r border-black w-8">4</th>
                                        <th class="p-1 border-r border-black w-8">5</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${rowsHtml}
                                </tbody>
                            </table>
                        </div>

                        <!-- NO. INSTRUMENT INSPECTION & NOTE -->
                        <div class="border-b-2 border-black p-1.5 font-sans text-[11px]">
                            <div>No.Instrument Inspection : <span class="font-bold font-mono">${esc(instrument)}</span></div>
                        </div>
                        <div class="border-b-2 border-black p-1.5 font-sans text-[11px] min-h-12">
                            <b>Note : </b>
                            <span class="text-slate-700">${esc(note || '-')}</span>
                        </div>

                        <!-- TABEL REVISI & JUDGEMENT FINAL STAMP -->
                        <div class="grid grid-cols-12 text-[10px]">
                            <div class="col-span-8 border-r-2 border-black">
                                <table class="w-full text-center border-collapse">
                                    <thead>
                                        <tr class="bg-slate-50 border-b border-black font-bold">
                                            <th class="p-1 border-r border-black w-10">Rev</th>
                                            <th class="p-1 border-r border-black">Catatan</th>
                                            <th class="p-1 border-r border-black w-20">Date</th>
                                            <th class="p-1 w-20">Sign</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="border-b border-black">
                                            <td class="p-1 border-r border-black font-mono font-bold">${esc(revNo)}</td>
                                            <td class="p-1 border-r border-black text-left pl-2">${esc(revNote)}</td>
                                            <td class="p-1 border-r border-black">${esc(revDate)}</td>
                                            <td class="p-1 font-bold">${esc(preparedBy)}</td>
                                        </tr>
                                        <tr class="border-b border-black">
                                            <td class="p-1 border-r border-black">&nbsp;</td>
                                            <td class="p-1 border-r border-black">&nbsp;</td>
                                            <td class="p-1 border-r border-black">&nbsp;</td>
                                            <td class="p-1">&nbsp;</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div class="col-span-4 p-2 flex flex-col items-center justify-center">
                                <span class="font-bold text-xs uppercase tracking-wider font-serif mb-1.5">JUDGEMENT</span>
                                <div class="flex items-center gap-4">
                                    <div class="w-14 h-9 border-2 rounded-full flex items-center justify-center font-black text-sm ${overallJudgment === 'OK' ? 'border-black text-black ring-2 ring-black font-extrabold' : 'border-slate-300 text-slate-300'}">
                                        OK
                                    </div>
                                    <div class="w-14 h-9 border-2 rounded-full flex items-center justify-center font-black text-sm ${overallJudgment === 'NG' ? 'border-red-600 text-red-600 ring-2 ring-red-600 font-extrabold' : 'border-slate-300 text-slate-300'}">
                                        NG
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="text-right text-[10px] font-mono italic mt-1 font-bold text-slate-600">
                        ${esc(formCode)}
                    </div>
                </div>
            `,
            showConfirmButton: false,
            showCloseButton: true
        });
    },

    printSheet() {
        const sheetEl = document.getElementById('ird-printable-document');
        if (!sheetEl) return;

        const printWindow = window.open('', '_blank', 'width=950,height=900');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Cetak Lembar Dokumen IRD</title>
                <script src="https://cdn.tailwindcss.com"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style>
                    @media print {
                        body { margin: 0; padding: 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        .no-print { display: none !important; }
                    }
                    body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #000; }
                </style>
            </head>
            <body class="p-4 bg-white text-black">
                ${sheetEl.outerHTML}
                <script>
                    window.onload = function() {
                        window.print();
                        setTimeout(() => window.close(), 1000);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    async openSheetFromReport(reportId, reportType = 'incoming') {
        await this.openSheetModal(null, reportId, reportType);
    }
};
