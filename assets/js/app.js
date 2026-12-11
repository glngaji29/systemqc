/**
 * assets/js/app.js - Core Application Logic for QC Daily Reporting System
 */

const App = {
    user: null,
    currentSection: 'dashboard',
    charts: {},
    cache: {
        customers: [],
        suppliers: [],
        incomingItems: [],
        partsReguler: [],
        partsExport: [],
        jenisNg: [],
        mpProd: []
    },

    // Initialization
    async init() {
        await this.checkAuth();
        this.setupEventListeners();
    },

    // Auth checking
    async checkAuth() {
        try {
            const res = await fetch('api/auth.php?action=me');
            const data = await res.json();
            if (data.success && data.user) {
                this.user = data.user;
                this.renderLoggedInState();
                await this.loadReferenceData();
                this.navigate(this.getDefaultSection());
            } else {
                this.renderLoginScreen();
            }
        } catch (err) {
            console.error('Auth error:', err);
            this.renderLoginScreen();
        }
    },

    // Render Login Screen
    renderLoginScreen() {
        document.getElementById('app-container').classList.add('hidden');
        document.getElementById('login-container').classList.remove('hidden');
    },

    // Render Logged In Layout
    renderLoggedInState() {
        document.getElementById('login-container').classList.add('hidden');
        document.getElementById('app-container').classList.remove('hidden');

        // User info display in sidebar & topbar
        document.getElementById('user-name-display').innerText = this.user.nama_mp;
        document.getElementById('user-role-display').innerText = this.user.role + (this.user.stamp ? ` [${this.user.stamp}]` : '');
        document.getElementById('topbar-user-badge').innerText = this.user.nama_mp;
        document.getElementById('topbar-role-badge').innerText = this.user.role;

        // Render Sidebar Navigation based on permissions
        this.renderSidebarNavigation();
    },

    // Preload Reference Data for dropdowns
    async loadReferenceData() {
        try {
            const [custRes, supRes, incRes, prRes, peRes, ngRes, mpRes] = await Promise.all([
                fetch('api/customer.php?action=list').then(r => r.json()),
                fetch('api/supplier.php?action=list').then(r => r.json()),
                fetch('api/incoming.php?action=items_list').then(r => r.json()),
                fetch('api/part_reguler.php?action=list').then(r => r.json()),
                fetch('api/part_export.php?action=list').then(r => r.json()),
                fetch('api/jenis_ng.php?action=list').then(r => r.json()),
                fetch('api/manpower_prod.php?action=list').then(r => r.json())
            ]);

            this.cache.customers = custRes.data || [];
            this.cache.suppliers = supRes.data || [];
            this.cache.incomingItems = incRes.data || [];
            this.cache.partsReguler = prRes.data || [];
            this.cache.partsExport = peRes.data || [];
            this.cache.jenisNg = ngRes.data || [];
            this.cache.mpProd = mpRes.data || [];
        } catch (e) {
            console.warn('Error loading reference cache:', e);
        }
    },

    // Check if current user has permission for a section
    hasPermission(sectionKey) {
        if (!this.user) return false;
        if (this.user.role === 'Admin') return true;
        const perms = Array.isArray(this.user.permissions) ? this.user.permissions : [];
        return perms.includes(sectionKey);
    },

    // Check if user is privileged editor
    canEdit() {
        return ['Admin', 'Leader QC', 'QA', 'QT'].includes(this.user?.role);
    },

    // Check if user is Kabag (Manager view only)
    isKabag() {
        return this.user?.role === 'Kabag';
    },

    getDefaultSection() {
        if (this.hasPermission('dashboard')) return 'dashboard';
        const perms = this.user.permissions || [];
        return perms[0] || 'dashboard';
    },

    // Render Navigation Sidebar with open/close grouping
    renderSidebarNavigation() {
        const menuConfig = [
            {
                group: 'Utama',
                id: 'grp-main',
                items: [
                    { key: 'dashboard', label: 'Dashboard QC', icon: 'fa-chart-pie' },
                    { key: 'approval_ird', label: 'Approval Document', icon: 'fa-signature' }
                ]
            },
            {
                group: 'Database QC',
                id: 'grp-database',
                items: [
                    { key: 'db_mp_qc', label: 'Database Manpower QC', icon: 'fa-user-shield' },
                    { key: 'db_mp_prod', label: 'Database Manpower Produksi', icon: 'fa-users-gear' },
                    { key: 'db_customer', label: 'Database Customer', icon: 'fa-building' },
                    { key: 'db_supplier', label: 'Database Supplier', icon: 'fa-truck-field' },
                    { key: 'db_incoming', label: 'Database Incoming', icon: 'fa-boxes-packing' },
                    { key: 'db_ird', label: 'Database IRD Item', icon: 'fa-file-shield' },
                    { key: 'db_part_reguler', label: 'Database Part Reguler', icon: 'fa-puzzle-piece' },
                    { key: 'db_part_export', label: 'Database Part Export', icon: 'fa-globe' },
                    { key: 'db_jenis_ng', label: 'Database Jenis NG', icon: 'fa-triangle-exclamation' },
                    { key: 'db_consumable', label: 'Database Consumable', icon: 'fa-box-open' },
                    { key: 'db_alat_ukur', label: 'Database Alat Ukur', icon: 'fa-ruler-combined' }
                ]
            },
            {
                group: 'Laporan QC',
                id: 'grp-laporan',
                items: [
                    { key: 'lap_incoming', label: 'Laporan Incoming', icon: 'fa-boxes-packing' },
                    { key: 'lap_ipqc_proses', label: 'Laporan IPQC Proses', icon: 'fa-industry' },
                    { key: 'lap_ipqc_assy', label: 'Laporan IPQC Assy', icon: 'fa-screwdriver-wrench' },
                    { key: 'lap_oqc_reguler', label: 'Laporan Outgoing Reguler', icon: 'fa-clipboard-check' },
                    { key: 'lap_oqc_aji', label: 'Laporan Outgoing Aji', icon: 'fa-clipboard-check' },
                    { key: 'lap_oqc_inoac', label: 'Laporan Outgoing Inoac', icon: 'fa-clipboard-check' },
                    { key: 'lap_oqc_export', label: 'Laporan Outgoing Export', icon: 'fa-plane-departure' }
                ]
            },
            {
                group: 'Problem & Tindakan',
                id: 'grp-problem',
                items: [
                    { key: 'daftar_reject', label: 'Daftar Reject Harian', icon: 'fa-ban' },
                    { key: 'daftar_problem_supplier', label: 'Daftar Problem Supplier', icon: 'fa-truck-ramp-box' },
                    { key: 'daftar_keluhan_pelanggan', label: 'Daftar Keluhan Pelanggan', icon: 'fa-headset' },
                    { key: 'corrective_action', label: 'Corrective Action (CAPA)', icon: 'fa-shield-halved' },
                    { key: 'preventive_action', label: 'Preventive Action', icon: 'fa-list-check' }
                ]
            }
        ];

        let html = '';
        menuConfig.forEach(group => {
            const permittedItems = group.items.filter(it => this.hasPermission(it.key));
            if (permittedItems.length === 0) return;

            html += `
                <div class="mb-3 menu-group" id="${group.id}">
                    <div class="flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-400 uppercase tracking-wider menu-group-header hover:text-slate-200 rounded-lg" onclick="App.toggleMenuGroup('${group.id}')">
                        <span>${group.group}</span>
                        <i class="fa-solid fa-chevron-down text-[10px] menu-chevron transition-transform duration-200"></i>
                    </div>
                    <div class="mt-1 space-y-1 menu-group-items">
                        ${permittedItems.map(item => `
                            <button onclick="App.navigate('${item.key}')" 
                                    id="nav-btn-${item.key}"
                                    class="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-all duration-150">
                                <i class="fa-solid ${item.icon} w-5 text-center text-slate-400"></i>
                                <span class="truncate">${item.label}</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
        });

        document.getElementById('sidebar-menu-container').innerHTML = html;
    },

    // Toggle menu group open/close
    toggleMenuGroup(groupId) {
        const el = document.getElementById(groupId);
        if (el) {
            el.classList.toggle('menu-group-collapsed');
        }
    },

    // Navigation router
    navigate(sectionKey) {
        if (!this.hasPermission(sectionKey)) {
            Swal.fire({
                icon: 'warning',
                title: 'Akses Ditolak',
                text: 'Akun Anda tidak memiliki izin untuk mengakses bagian ini.',
                confirmButtonColor: '#2563eb'
            });
            return;
        }

        this.currentSection = sectionKey;

        // Update active class on nav buttons
        document.querySelectorAll('[id^="nav-btn-"]').forEach(btn => {
            btn.classList.remove('nav-item-active');
            btn.querySelector('i')?.classList.remove('text-white');
            btn.querySelector('i')?.classList.add('text-slate-400');
        });
        const activeBtn = document.getElementById(`nav-btn-${sectionKey}`);
        if (activeBtn) {
            activeBtn.classList.add('nav-item-active');
            activeBtn.querySelector('i')?.classList.remove('text-slate-400');
            activeBtn.querySelector('i')?.classList.add('text-white');
        }

        // On mobile, close sidebar after navigation
        if (window.innerWidth < 1024) {
            this.closeMobileSidebar();
        }

        // Dispatch view rendering
        this.renderView(sectionKey);
    },

    // Switch between views
    async renderView(sectionKey) {
        const mainContent = document.getElementById('main-content-area');
        mainContent.innerHTML = `
            <div class="flex items-center justify-center p-12">
                <i class="fa-solid fa-spinner fa-spin text-3xl text-blue-600"></i>
                <span class="ml-3 text-slate-600 font-medium">Memuat data...</span>
            </div>
        `;

        try {
            switch (sectionKey) {
                case 'dashboard':
                    await Views.Dashboard.render(mainContent);
                    break;
                case 'approval_ird':
                    await Views.ApprovalIRD.render(mainContent);
                    break;
                case 'db_mp_qc':
                    await Views.ManpowerQC.render(mainContent);
                    break;
                case 'db_mp_prod':
                    await Views.ManpowerProd.render(mainContent);
                    break;
                case 'db_customer':
                    await Views.Customer.render(mainContent);
                    break;
                case 'db_supplier':
                    await Views.Supplier.render(mainContent);
                    break;
                case 'db_incoming':
                    Views.IncomingItems.activeTab = 'database';
                    await Views.IncomingItems.render(mainContent);
                    break;
                case 'db_ird':
                    await Views.IRD.render(mainContent);
                    break;
                case 'lap_incoming':
                    Views.IncomingItems.activeTab = 'laporan';
                    await Views.IncomingItems.render(mainContent);
                    break;
                case 'db_part_reguler':
                    await Views.PartReguler.render(mainContent);
                    break;
                case 'db_part_export':
                    await Views.PartExport.render(mainContent);
                    break;
                case 'db_jenis_ng':
                    await Views.JenisNG.render(mainContent);
                    break;
                case 'db_consumable':
                    await Views.Consumable.render(mainContent);
                    break;
                case 'db_alat_ukur':
                    await Views.AlatUkur.render(mainContent);
                    break;
                case 'lap_ipqc_proses':
                    await Views.IPQCProses.render(mainContent);
                    break;
                case 'lap_ipqc_assy':
                    await Views.IPQCAssy.render(mainContent);
                    break;
                case 'lap_oqc_reguler':
                    await Views.Outgoing.render(mainContent, 'reguler', 'Laporan Outgoing Reguler');
                    break;
                case 'lap_oqc_aji':
                    await Views.Outgoing.render(mainContent, 'aji', 'Laporan Outgoing Aji');
                    break;
                case 'lap_oqc_inoac':
                    await Views.Outgoing.render(mainContent, 'inoac', 'Laporan Outgoing Inoac');
                    break;
                case 'lap_oqc_export':
                    await Views.Outgoing.render(mainContent, 'export', 'Laporan Outgoing Export');
                    break;
                case 'daftar_reject':
                    await Views.RejectHarian.render(mainContent);
                    break;
                case 'daftar_problem_supplier':
                    await Views.ProblemSupplier.render(mainContent);
                    break;
                case 'daftar_keluhan_pelanggan':
                    await Views.KeluhanPelanggan.render(mainContent);
                    break;
                case 'corrective_action':
                    await Views.CAPA.render(mainContent, 'Corrective Action');
                    break;
                case 'preventive_action':
                    await Views.CAPA.render(mainContent, 'Preventive Action');
                    break;
                default:
                    mainContent.innerHTML = `<div class="p-6 text-slate-600">Bagian sedang dikembangkan.</div>`;
            }
        } catch (err) {
            console.error('Error rendering view ' + sectionKey + ':', err);
            mainContent.innerHTML = `
                <div class="p-12 text-center bg-white rounded-2xl border border-red-100 shadow-sm">
                    <div class="inline-flex p-3 rounded-full bg-red-50 text-red-600 mb-3">
                        <i class="fa-solid fa-triangle-exclamation text-2xl"></i>
                    </div>
                    <h3 class="text-base font-bold text-slate-800">Gagal Memuat Halaman</h3>
                    <p class="text-xs text-slate-500 mt-1">${err.message}</p>
                    <button onclick="App.renderView('${sectionKey}')" class="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm">
                        <i class="fa-solid fa-arrows-rotate mr-1"></i> Coba Lagi
                    </button>
                </div>
            `;
        }
    },

    // Anti-Double Submission Wrapper
    async safeSubmit(buttonEl, asyncCallback) {
        if (!buttonEl) return;
        if (buttonEl.disabled) return;

        const originalHtml = buttonEl.innerHTML;
        buttonEl.disabled = true;
        buttonEl.classList.add('opacity-75', 'cursor-not-allowed');
        buttonEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i>Menyimpan...`;

        const idempotencyToken = Date.now() + '_' + Math.random().toString(36).substring(2, 9);

        try {
            await asyncCallback(idempotencyToken);
        } catch (err) {
            console.error('Submit error:', err);
            Swal.fire({
                icon: 'error',
                title: 'Gagal Menyimpan',
                text: err.message || 'Terjadi kesalahan sistem.',
                confirmButtonColor: '#ef4444'
            });
        } finally {
            buttonEl.disabled = false;
            buttonEl.classList.remove('opacity-75', 'cursor-not-allowed');
            buttonEl.innerHTML = originalHtml;
        }
    },

    // Toggle Sidebar Desktop dan Mobile
    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        const mainWrapper = document.querySelector('#app-container > div.flex-1');

        if (window.innerWidth >= 1024) {
            // Desktop: sembunyikan atau tampilkan sidebar
            const isClosed = sidebar.dataset.desktopClosed === 'true';

            if (isClosed) {
                sidebar.style.transform = 'translateX(0)';
                mainWrapper.style.paddingLeft = '18rem';
                sidebar.dataset.desktopClosed = 'false';
            } else {
                sidebar.style.transform = 'translateX(-100%)';
                mainWrapper.style.paddingLeft = '0';
                sidebar.dataset.desktopClosed = 'true';
            }
        } else {
            // Mobile: gunakan sidebar dan overlay
            sidebar.classList.toggle('-translate-x-full');
            overlay.classList.toggle('hidden');
        }
    },

    closeMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');

        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('hidden');
    },

    closeMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('hidden');
    },

    // Setup global listeners
    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const u = document.getElementById('login-username').value.trim();
                const p = document.getElementById('login-password').value.trim();
                const btn = document.getElementById('login-btn');

                await this.safeSubmit(btn, async () => {
                    const res = await fetch('api/auth.php?action=login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username: u, password: p })
                    });
                    const data = await res.json();
                    if (data.success) {
                        this.user = data.user;
                        this.renderLoggedInState();
                        await this.loadReferenceData();
                        this.navigate(this.getDefaultSection());
                        Swal.fire({
                            icon: 'success',
                            title: 'Berhasil Masuk',
                            text: data.message,
                            timer: 1500,
                            showConfirmButton: false
                        });
                    } else {
                        Swal.fire({
                            icon: 'error',
                            title: 'Gagal Login',
                            text: data.message,
                            confirmButtonColor: '#ef4444'
                        });
                    }
                });
            });
        }
    },

    // Logout
    async logout() {
        const confirm = await Swal.fire({
            title: 'Konfirmasi Logout',
            text: 'Apakah Anda yakin ingin keluar dari sistem QC?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#2563eb',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Keluar',
            cancelButtonText: 'Batal'
        });

        if (confirm.isConfirmed) {
            await fetch('api/auth.php?action=logout');
            this.user = null;
            location.reload();
        }
    },

    // Quick demo login helper
    quickLogin(username, password) {
        document.getElementById('login-username').value = username;
        document.getElementById('login-password').value = password;
        document.getElementById('login-form').dispatchEvent(new Event('submit'));
    },

    // Change Password Modal
    openChangePasswordModal() {
        Swal.fire({
            title: 'Ubah Password Akun',
            html: `
                <div class="text-left space-y-3">
                    <div>
                        <label class="text-xs font-semibold text-slate-600">Password Lama</label>
                        <input id="swal-old-pass" type="password" class="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500">
                    </div>
                    <div>
                        <label class="text-xs font-semibold text-slate-600">Password Baru</label>
                        <input id="swal-new-pass" type="password" class="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Simpan Password',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            preConfirm: () => {
                const oldPass = document.getElementById('swal-old-pass').value.trim();
                const newPass = document.getElementById('swal-new-pass').value.trim();
                if (!oldPass || !newPass) {
                    Swal.showValidationMessage('Semua kolom wajib diisi!');
                    return false;
                }
                return { oldPass, newPass };
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                const res = await fetch('api/auth.php?action=update_password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        old_password: result.value.oldPass,
                        new_password: result.value.newPass
                    })
                });
                const data = await res.json();
                if (data.success) {
                    Swal.fire('Berhasil', data.message, 'success');
                } else {
                    Swal.fire('Gagal', data.message, 'error');
                }
            }
        });
    }
};

window.App = App;

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => App.init());

