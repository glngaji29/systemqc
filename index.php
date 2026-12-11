<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sistem Laporan Harian Quality Control (QC)</title>

    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    colors: {
                        qc: {
                            50: '#f0f7ff',
                            100: '#e0effe',
                            500: '#2563eb',
                            600: '#1d4ed8',
                            700: '#1e40af',
                            800: '#1e3a8a',
                            900: '#0f172a'
                        }
                    }
                }
            }
        }
    </script>

    <!-- FontAwesome 6 Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">

    <!-- SweetAlert2 -->
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>

    <!-- Chart.js -->
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

    <!-- SheetJS (xlsx) for Excel Import & Export -->
    <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>

    <!-- Custom CSS -->
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body class="bg-slate-100 text-slate-800 antialiased min-h-screen">

    <!-- ========================================================================= -->
    <!-- 1. LOGIN SCREEN CONTAINER -->
    <!-- ========================================================================= -->
    <div id="login-container" class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900">
        <div class="w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-700/30 p-8 space-y-6">
            <!-- Header & Logo -->
            <div class="text-center space-y-2">
                <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-white text-2xl shadow-lg shadow-blue-500/30 mb-2">
                    <i class="fa-solid fa-clipboard-check"></i>
                </div>
                <h2 class="text-2xl font-extrabold text-slate-900 tracking-tight">Sistem QC Harian</h2>
                <p class="text-xs text-slate-500">Aplikasi Pelaporan Quality Control & Manajemen Mutu Terintegrasi</p>
            </div>

            <!-- Login Form -->
            <form id="login-form" class="space-y-4">
                <div>
                    <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Username</label>
                    <div class="relative">
                        <i class="fa-solid fa-user absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="text" id="login-username" required placeholder="Masukkan username" 
                               class="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all">
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Password</label>
                    <div class="relative">
                        <i class="fa-solid fa-lock absolute left-3.5 top-3 text-slate-400 text-sm"></i>
                        <input type="password" id="login-password" required placeholder="Masukkan password" 
                               class="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all">
                    </div>
                </div>

                <button type="submit" id="login-btn" 
                        class="w-full py-3 px-4 bg-gradient-to-r from-blue-700 to-blue-600 hover:from-blue-600 hover:to-blue-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2">
                    <i class="fa-solid fa-right-to-bracket"></i> Masuk ke Sistem
                </button>
            </form>

            <!-- Quick Demo Login Selection -->
            <div class="pt-4 border-t border-slate-200">
                <span class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center mb-2.5">
                    Akses Cepat Akun Demo (1-Klik)
                </span>
                <div class="grid grid-cols-2 gap-2 text-xs">
                    <button type="button" onclick="App.quickLogin('admin', 'admin123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">Admin QC</div>
                        <div class="text-[10px] text-slate-500">Full Akses & Edit</div>
                    </button>
                    <button type="button" onclick="App.quickLogin('incoming', 'qc123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">Incoming QC</div>
                        <div class="text-[10px] text-slate-500">Incoming & Supplier</div>
                    </button>
                    <button type="button" onclick="App.quickLogin('ipqc', 'qc123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">IPQC Operator</div>
                        <div class="text-[10px] text-slate-500">MC 01-08 & Meja 01-04</div>
                    </button>
                    <button type="button" onclick="App.quickLogin('leader', 'leader123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">Leader QC</div>
                        <div class="text-[10px] text-slate-500">Full Pantau & Edit</div>
                    </button>
                    <button type="button" onclick="App.quickLogin('qa', 'qa123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">QA Staff</div>
                        <div class="text-[10px] text-slate-500">Audit & Standard</div>
                    </button>
                    <button type="button" onclick="App.quickLogin('kabag', 'kabag123')" class="p-2 bg-slate-50 hover:bg-blue-50 border rounded-lg text-left transition-colors">
                        <div class="font-bold text-slate-800">Kabag (Manager)</div>
                        <div class="text-[10px] text-slate-500">View Only / Monitor</div>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 2. MAIN APPLICATION CONTAINER -->
    <!-- ========================================================================= -->
    <div id="app-container" class="hidden min-h-screen flex flex-col lg:flex-row">

        <!-- Mobile Sidebar Overlay Backdrop -->
        <div id="sidebar-overlay" onclick="App.closeMobileSidebar()" class="fixed inset-0 bg-slate-900/60 z-30 lg:hidden hidden transition-opacity"></div>

        <!-- SIDEBAR -->
        <aside id="sidebar" class="fixed inset-y-0 left-0 z-40 w-72 bg-slate-900 text-slate-200 flex flex-col shadow-2xl -translate-x-full lg:translate-x-0 transition-transform duration-200">
            <!-- Brand / Logo Area -->
            <div class="p-4 border-b border-slate-800 flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-lg font-black shadow-md shadow-blue-500/30">
                        <i class="fa-solid fa-clipboard-check"></i>
                    </div>
                    <div>
                        <span class="font-extrabold text-base tracking-tight text-white block">SYSTEM QC</span>
                        <span class="text-[10px] text-blue-400 font-semibold tracking-wider uppercase">Laporan Harian QC</span>
                    </div>
                </div>
                <button onclick="App.closeMobileSidebar()" class="lg:hidden text-slate-400 hover:text-white p-1">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>

            <!-- User Info Compact Card -->
            <div class="p-3 mx-3 my-3 bg-slate-800/80 rounded-xl border border-slate-700/50 flex items-center justify-between">
                <div class="flex items-center gap-2.5 overflow-hidden">
                    <div class="w-9 h-9 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm shrink-0 border border-blue-500/30">
                        <i class="fa-solid fa-user-shield"></i>
                    </div>
                    <div class="overflow-hidden">
                        <span id="user-name-display" class="font-bold text-xs text-white truncate block">Nama User</span>
                        <span id="user-role-display" class="text-[10px] text-blue-300 font-medium block truncate">Role QC</span>
                    </div>
                </div>
                <button onclick="App.openChangePasswordModal()" class="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-700 text-xs shrink-0" title="Ubah Password">
                    <i class="fa-solid fa-key"></i>
                </button>
            </div>

            <!-- Grouped & Collapsible Menu Navigation -->
            <div id="sidebar-menu-container" class="flex-1 overflow-y-auto px-3 py-2 space-y-1">
                <!-- Injected dynamically by App.renderSidebarNavigation() -->
            </div>

            <!-- Logout Bottom Footer -->
            <div class="p-3 border-t border-slate-800">
                <button onclick="App.logout()" class="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-xs font-bold transition-colors border border-red-500/20">
                    <i class="fa-solid fa-right-from-bracket"></i> Keluar Akun (Logout)
                </button>
            </div>
        </aside>

        <!-- MAIN CONTENT WRAPPER -->
        <div id="main-layout" class="flex-1 lg:pl-72 flex flex-col min-h-screen transition-all duration-300">
            <!-- Topbar Header -->
            <header id="topbar" class="h-16 bg-white border-b border-slate-200 sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 shadow-xs">
                <div class="flex items-center gap-3">
                    <button onclick="App.toggleSidebar()" class="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors" title="Buka/Tutup Sidebar">
                        <i id="sidebar-toggle-icon" class="fa-solid fa-bars text-lg"></i>
                    </button>
                    <div class="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500">
                        <span class="text-slate-400">QC System</span>
                        <span>/</span>
                        <span id="topbar-breadcrumb" class="text-slate-800 font-bold">Daily QC Dashboard</span>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <!-- User Status Badges -->
                    <div class="flex items-center gap-2">
                        <span id="topbar-role-badge" class="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Role
                        </span>
                        <span id="topbar-user-badge" class="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5">
                            <i class="fa-solid fa-circle text-[8px] text-emerald-500"></i>
                            User
                        </span>
                    </div>
                </div>
            </header>

            <!-- Dynamic View Container -->
            <main id="main-content-area" class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                <!-- Injected dynamically by App.navigate() -->
            </main>
        </div>
    </div>

    <!-- Application Logic Modules -->
    <script src="assets/js/excel_import.js"></script>
    <script src="assets/js/views.js"></script>
    <script src="assets/js/views_ird.js"></script>
    <script src="assets/js/views_reports.js"></script>
    <script src="assets/js/app.js"></script>
</body>
</html>

