
(() => {
  'use strict';
  const tauri = window.__TAURI__;
  const invoke = (cmd, args) => {
    if (!tauri || !tauri.core || !tauri.core.invoke) return Promise.reject(new Error('bridge unavailable'));
    return tauri.core.invoke(cmd, args || {});
  };
  const els = {};
  const $ = (id) => document.getElementById(id);

  const I18N = {
    en: {
      auth_kicker: 'Desktop app',
      auth_title: 'Sign in with your browser',
      auth_intro: "Open Momkin in your browser, sign in normally, and approve the code below. Your session is stored in this computer's keychain.",
      auth_code_label: 'Code shown on momkin.ly/device',
      auth_open_browser: 'Open momkin.ly/device',
      auth_copy_code: 'Copy code',
      auth_no_password: 'You never type your password in this app.',
      auth_new_code: 'Start a new code',
      auth_step1: "Your browser opens Momkin's device approval page.",
      auth_step2: 'Sign in there and confirm this same code.',
      auth_step3: 'This app finishes signing in on its own.',
      auth_starting: 'Starting a secure sign-in…',
      auth_waiting: 'Waiting for approval in your browser… {time}',
      auth_copied: 'Code copied. Enter it on momkin.ly/device.',
      auth_expired: 'This code expired. Start a new code.',
      auth_network: 'Could not reach Momkin. Check your connection and start a new code.',
      auth_expired_code: 'That code expired. Start a new code from this app.',
      auth_denied: 'The request was declined in the browser.',
      auth_used: 'This sign-in was already completed. Start a new code.',
      auth_rate: 'Too many attempts. Wait a minute, then start a new code.',
      auth_unavailable: 'Sign-in is briefly unavailable. Try again in a moment.',
      auth_invalid: 'That code does not match.',
      side_desktop: 'Desktop',
      side_workspace: 'Workspace',
      nav_assistant: 'Assistant',
      nav_code: 'Code',
      nav_tools: 'Tools',
      cmd_placeholder: 'Search commands',
      top_tools: 'Tools',
      assistant_eyebrow: 'Assistant',
      assistant_headline: 'What are you working on?',
      assistant_sub: 'Ask in Arabic or English. Your account, credits and workspace are the same Momkin you know.',
      folder_none: 'No folder yet',
      folder_chosen: 'Folder: {name}',
      composer_hint: 'Enter to send · Shift+Enter for a new line',
      composer_placeholder: 'Message Momkin…',
      composer_scope: 'This desktop shell build keeps sign-in, your folder and tools native. Assistant turns stay in the Momkin web app for now.',
      seg_files: 'Files',
      seg_preview: 'Preview',
      seg_terminal: 'Terminal',
      seg_catalogue: 'Catalogue',
      files_folder: 'Folder',
      choose_folder: 'Choose folder',
      refresh: 'Refresh',
      use_folder: 'Use',
      folder_placeholder: 'or paste a folder path',
      files_empty: 'No folder chosen yet.',
      files_loading: 'Reading folder…',
      new_file_label: 'Write a file inside the folder',
      write_file: 'Write file',
      wrote_ok: 'Wrote inside the folder: {path}',
      wrote_err: 'Could not write: {error}',
      folder_err: 'Could not use that folder: {error}',
      preview_empty: 'No file open',
      preview_empty_body: 'Files and code previews appear here.',
      wrap: 'Wrap',
      reload: 'Reload',
      loading: 'Loading…',
      preview_err: 'Could not preview this file: {error}',
      code_context_title: 'Choose a folder for this project',
      code_context_body: 'Code work reads and writes only inside the folder you choose. Nothing outside it is touched without your permission.',
      code_context_use: 'Use this folder',
      code_context_placeholder: 'Path to a folder on this computer',
      code_context_chosen: 'Working folder: {root}',
      code_context_chosen_body: 'Browse or write files in Tools → Files. Click a file to preview it here, or use Tools → Terminal for outside paths and commands (each asks your permission).',
      code_context_change: 'Change folder',
      code_no_folder: 'No folder chosen. Choose one here when you are ready to work with code.',
      code_choose_here: 'Choose a folder',
      outside_label: 'Outside path (needs permission)',
      try_read_outside: 'Try outside read',
      command_label: 'Command (asks permission)',
      run_command: 'Run command',
      log_label: 'Permission log',
      outside_waiting: 'Waiting for your explicit permission. Nothing was read.',
      outside_denied: 'Denied — nothing was read.',
      outside_ok: 'Read with your permission: {path}',
      command_waiting: 'Waiting for your explicit permission. Nothing ran.',
      command_denied: 'Denied — nothing ran.',
      command_ok: 'Finished with exit code {code}.',
      need_path: 'Enter a path first.',
      need_command: 'Enter a command first.',
      allow_once: 'Allow once',
      allow_session: 'Allow for this session',
      deny: 'Deny',
      perm_needed: 'Permission needed',
      perm_source: 'Source',
      perm_risk: 'risk',
      perm_reason_read_outside: 'Read the file at {path} because it is outside your project folder.',
      perm_reason_write_outside: 'Write to {path} because it is outside your project folder.',
      perm_reason_execute: 'Run this exact command: {path}',
      project_mode: 'Project mode',
      smart_mode: 'Smart mode',
      project_hint: 'Everything stays inside your chosen folder. Anything outside asks your permission, naming the exact path or command.',
      smart_hint: 'Smart mode can inspect installed tools and propose a route. Anything outside still asks your permission first.',
      term_revoked: 'Revoke',
      log_empty: 'Nothing has run yet.',
      grants_title: 'Remembered for this session',
      mode_project_title: 'Project mode',
      mode_smart_title: 'Smart mode',
      mode_project_active: 'Project mode — inside the folder only',
      mode_smart_active: 'Smart mode — inspect and propose, asks first',
      palette_title: 'Commands',
      cmd_assistant: 'Go to Assistant',
      cmd_code: 'Go to Code',
      cmd_files: 'Open Tools: Files',
      cmd_preview: 'Open Tools: Preview',
      cmd_terminal: 'Open Tools: Terminal',
      cmd_catalogue: 'Open Tools: Catalogue',
      cmd_choose: 'Choose workspace folder',
      cmd_theme: 'Toggle light / dark theme',
      cmd_lang: 'Switch language (AR / EN)',
      cmd_signout: 'Sign out',
      catalogue_empty: 'No tool matches this search.',
      preview_tab_loading: 'Loading preview…',
      preview_image_alt: 'Image preview: {name}',
    },
    ar: {
      auth_kicker: 'تطبيق سطح المكتب',
      auth_title: 'سجّل الدخول من متصفحك',
      auth_intro: 'افتح Momkin في متصفحك، وسجّل دخولك بشكل طبيعي، ثم وافق على الرمز أدناه. تُحفظ جلستك في مخزن مفاتيح هذا الجهاز.',
      auth_code_label: 'الرمز الظاهر على momkin.ly/device',
      auth_open_browser: 'افتح momkin.ly/device',
      auth_copy_code: 'نسخ الرمز',
      auth_no_password: 'لن تكتب كلمة المرور في هذا التطبيق أبداً.',
      auth_new_code: 'ابدأ رمزاً جديداً',
      auth_step1: 'يفتح متصفحك صفحة الموافقة على تسجيل دخول التطبيق في Momkin.',
      auth_step2: 'سجّل الدخول هناك وأكّد الرمز نفسه.',
      auth_step3: 'يكمل هذا التطبيق تسجيل الدخول تلقائياً.',
      auth_starting: 'بدء تسجيل دخول آمن…',
      auth_waiting: 'بانتظار الموافقة في متصفحك… {time}',
      auth_copied: 'تم نسخ الرمز. أدخله على momkin.ly/device.',
      auth_expired: 'انتهت صلاحية هذا الرمز. ابدأ رمزاً جديداً.',
      auth_network: 'تعذّر الوصول إلى Momkin. تحقق من اتصالك وابدأ رمزاً جديداً.',
      auth_expired_code: 'انتهت صلاحية الرمز. ابدأ رمزاً جديداً من هذا التطبيق.',
      auth_denied: 'تم رفض الطلب في المتصفح.',
      auth_used: 'اكتمل تسجيل الدخول مسبقاً. ابدأ رمزاً جديداً.',
      auth_rate: 'محاولات كثيرة. انتظر دقيقة ثم ابدأ رمزاً جديداً.',
      auth_unavailable: 'تسجيل الدخول غير متاح مؤقتاً. حاول بعد قليل.',
      auth_invalid: 'هذا الرمز غير مطابق.',
      side_desktop: 'سطح المكتب',
      side_workspace: 'مساحة العمل',
      nav_assistant: 'المساعد',
      nav_code: 'البرمجة',
      nav_tools: 'الأدوات',
      cmd_placeholder: 'بحث في الأوامر',
      top_tools: 'الأدوات',
      assistant_eyebrow: 'المساعد',
      assistant_headline: 'على ماذا تعمل؟',
      assistant_sub: 'اسأل بالعربية أو الإنجليزية. حسابك ورصيدك ومساحة عملك هي نفسها في Momkin.',
      folder_none: 'لا مجلد بعد',
      folder_chosen: 'المجلد: {name}',
      composer_hint: 'Enter للإرسال · Shift+Enter لسطر جديد',
      composer_placeholder: 'راسل Momkin…',
      composer_scope: 'هذه النسخة من تطبيق سطح المكتب تُبقي تسجيل الدخول والمجلد والأدوات محلية. تبقى محادثات المساعد في تطبيق الويب Momkin حالياً.',
      seg_files: 'الملفات',
      seg_preview: 'المعاينة',
      seg_terminal: 'الطرفية',
      seg_catalogue: 'الكتالوج',
      files_folder: 'المجلد',
      choose_folder: 'اختر مجلداً',
      refresh: 'تحديث',
      use_folder: 'استخدم',
      folder_placeholder: 'أو الصق مسار مجلد',
      files_empty: 'لم يتم اختيار مجلد بعد.',
      files_loading: 'جارٍ قراءة المجلد…',
      new_file_label: 'اكتب ملفاً داخل المجلد',
      write_file: 'اكتب الملف',
      wrote_ok: 'تمت الكتابة داخل المجلد: {path}',
      wrote_err: 'تعذّرت الكتابة: {error}',
      folder_err: 'تعذّر استخدام هذا المجلد: {error}',
      preview_empty: 'لا ملف مفتوح',
      preview_empty_body: 'تظهر معاينات الملفات والشيفرة هنا.',
      wrap: 'التفاف',
      reload: 'إعادة تحميل',
      loading: 'جارٍ التحميل…',
      preview_err: 'تعذّرت معاينة هذا الملف: {error}',
      code_context_title: 'اختر مجلداً لهذا المشروع',
      code_context_body: 'عمل البرمجة يقرأ ويكتب داخل المجلد الذي تختاره فقط. لا يُلمس أي شيء خارجه دون إذنك.',
      code_context_use: 'استخدم هذا المجلد',
      code_context_placeholder: 'مسار مجلد على هذا الجهاز',
      code_context_chosen: 'مجلد العمل: {root}',
      code_context_chosen_body: 'تصفّح الملفات أو اكتبها من الأدوات ← الملفات. اضغط ملفاً لمعاينته هنا، أو استخدم الأدوات ← الطرفية للمسارات والأوامر الخارجية (كل منها يطلب إذنك).',
      code_context_change: 'تغيير المجلد',
      code_no_folder: 'لم يُختر مجلد. اختر واحداً هنا عندما تكون جاهزاً للعمل على الشيفرة.',
      code_choose_here: 'اختر مجلداً',
      outside_label: 'مسار خارجي (يتطلب إذناً)',
      try_read_outside: 'جرّب قراءة خارجية',
      command_label: 'أمر (يطلب إذناً)',
      run_command: 'شغّل الأمر',
      log_label: 'سجل الأذونات',
      outside_waiting: 'بانتظار إذنك الصريح. لم تُقرأ أي بيانات.',
      outside_denied: 'مرفوض — لم تُقرأ أي بيانات.',
      outside_ok: 'تمت القراءة بإذنك: {path}',
      command_waiting: 'بانتظار إذنك الصريح. لم يُشغّل أي شيء.',
      command_denied: 'مرفوض — لم يُشغّل أي شيء.',
      command_ok: 'اكتمل برمز خروج {code}.',
      need_path: 'أدخل مساراً أولاً.',
      need_command: 'أدخل أمراً أولاً.',
      allow_once: 'اسمح مرة واحدة',
      allow_session: 'اسمح لهذه الجلسة',
      deny: 'رفض',
      perm_needed: 'الإذن مطلوب',
      perm_source: 'المصدر',
      perm_risk: 'الخطورة',
      perm_reason_read_outside: 'قراءة الملف في {path} لأنه خارج مجلد مشروعك.',
      perm_reason_write_outside: 'الكتابة إلى {path} لأنه خارج مجلد مشروعك.',
      perm_reason_execute: 'شغّل هذا الأمر الدقيق: {path}',
      project_mode: 'وضع المشروع',
      smart_mode: 'الوضع الذكي',
      project_hint: 'كل شيء يبقى داخل مجلدك المختار. أي شيء خارجه يطلب إذنك باسم المسار أو الأمر الدقيق.',
      smart_hint: 'يمكن للوضع الذكي فحص الأدوات المثبتة واقتراح مسار. أي شيء خارجي يظل يطلب إذنك أولاً.',
      term_revoked: 'إلغاء',
      log_empty: 'لم يُشغّل شيء بعد.',
      grants_title: 'محفوظ لهذه الجلسة',
      mode_project_title: 'وضع المشروع',
      mode_smart_title: 'الوضع الذكي',
      mode_project_active: 'وضع المشروع — داخل المجلد فقط',
      mode_smart_active: 'الوضع الذكي — يفحص ويقترح، ويسأل أولاً',
      palette_title: 'الأوامر',
      cmd_assistant: 'اذهب إلى المساعد',
      cmd_code: 'اذهب إلى البرمجة',
      cmd_files: 'افتح الأدوات: الملفات',
      cmd_preview: 'افتح الأدوات: المعاينة',
      cmd_terminal: 'افتح الأدوات: الطرفية',
      cmd_catalogue: 'افتح الأدوات: الكتالوج',
      cmd_choose: 'اختر مجلد مساحة العمل',
      cmd_theme: 'تبديل الوضع الفاتح / الداكن',
      cmd_lang: 'تبديل اللغة (AR / EN)',
      cmd_signout: 'تسجيل الخروج',
      catalogue_empty: 'لا أداة تطابق هذا البحث.',
      preview_tab_loading: 'جارٍ تحميل المعاينة…',
      preview_image_alt: 'معاينة صورة: {name}',
    },
  };

  const state = {
    locale: localStorage.getItem('momkin_desktop_locale') || 'ar',
    theme: localStorage.getItem('momkin_desktop_theme') || 'light',
    profile: null,
    view: 'assistant',
    toolSeg: 'files',
    toolsOpen: true,
    toolsWidth: Number(localStorage.getItem('momkin_desktop_tools_width')) || 360,
    folder: null,
    currentDir: '',
    files: [],
    perm: null,
    mode: 'project',
    tabs: [],
    activePath: null,
    retryFns: new Map(),
    flow: null,
    pollTimer: null,
    expiryTimer: null,
    verifyUrl: '',
    catalogue: null,
  };

  function t(key, vars) {
    const dict = I18N[state.locale] || I18N.en;
    let text = dict[key] ?? I18N.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
    }
    return text;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function applyPrefs() {
    document.documentElement.lang = state.locale;
    document.documentElement.dir = state.locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('momkin_desktop_locale', state.locale);
    localStorage.setItem('momkin_desktop_theme', state.theme);
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    $('lang-toggle').textContent = state.locale === 'ar' ? 'EN' : 'AR';
    $('theme-toggle').title = state.theme === 'dark' ? t('cmd_theme') : t('cmd_theme');
    $('composer-input').placeholder = t('composer_placeholder');
    $('folder-path-input').placeholder = t('folder_placeholder');
    const titleKey = state.view === 'code' ? 'nav_code' : 'nav_assistant';
    $('view-title').textContent = t(titleKey);
    if (state.folder) renderFolderChip();
    renderCodeContext();
    renderPermissions();
    renderModeSummary();
    renderFilesCrumbs();
    renderFilesList();
    renderPreview();
    renderCatalogue();
    const pendingRows = (state.perm && state.perm.pending) || [];
    for (const row of pendingRows) {
      if (row.kind === 'read_outside' || row.kind === 'write_outside') setResult('outside-result', t('outside_waiting'));
      else if (row.kind === 'execute') setResult('command-result', t('command_waiting'));
    }
  }

  // ── Auth ────────────────────────────────────────────────────────────────
  function deviceError(code) {
    const map = {
      ERR_DEVICE_EXPIRED: 'auth_expired_code',
      ERR_DEVICE_DENIED: 'auth_denied',
      ERR_DEVICE_USED: 'auth_used',
      ERR_DEVICE_RATE_LIMITED: 'auth_rate',
      ERR_DEVICE_UNAVAILABLE: 'auth_unavailable',
      ERR_DEVICE_CODE_INVALID: 'auth_invalid',
    };
    return t(map[code] || 'auth_unavailable');
  }

  function stopTimers() {
    if (state.pollTimer) clearTimeout(state.pollTimer);
    if (state.expiryTimer) clearInterval(state.expiryTimer);
    state.pollTimer = null;
    state.expiryTimer = null;
  }

  function showAuth() {
    $('auth-screen').classList.remove('hidden');
    $('workspace').classList.add('hidden');
  }

  function setAuthStatus(text, isError) {
    const node = $('auth-status');
    node.textContent = text;
    node.style.color = isError ? 'var(--err)' : 'var(--accent)';
  }

  function updateCountdown() {
    if (!state.flow) return;
    const leftMs = state.flow.expiresAt - Date.now();
    if (leftMs <= 0) {
      stopTimers();
      state.flow = null;
      setAuthStatus(t('auth_expired'), true);
      $('retry-flow').classList.remove('hidden');
      return;
    }
    const total = Math.ceil(leftMs / 1000);
    const mm = String(Math.floor(total / 60));
    const ss = String(total % 60).padStart(2, '0');
    setAuthStatus(t('auth_waiting', { time: `${mm}:${ss}` }), false);
  }

  function cleanErrorCode(err) {
    const match = String(err || '').match(/ERR_[A-Z0-9_]+/);
    return match ? match[0] : String(err || '');
  }

  async function startDeviceFlow() {
    stopTimers();
    state.flow = null;
    state.verifyUrl = '';
    $('retry-flow').classList.add('hidden');
    $('user-code').textContent = '····-····';
    setAuthStatus(t('auth_starting'), false);
    try {
      const flow = await invoke('auth_device_start');
      const expires = Number(flow.expires_in || 600);
      state.flow = {
        expiresAt: Date.now() + expires * 1000,
        interval: Number(flow.interval || 5),
      };
      $('user-code').textContent = flow.user_code || '····-····';
      state.verifyUrl = flow.verification_uri_complete || flow.verification_uri || '';
      updateCountdown();
      state.expiryTimer = setInterval(updateCountdown, 1000);
      if (state.verifyUrl) {
        // It opens momkin.ly on the device-approval page automatically.
        invoke('open_external_url', { url: state.verifyUrl }).catch(() => {});
      }
      schedulePoll();
    } catch (e) {
      setAuthStatus(deviceError(cleanErrorCode(e)), true);
      $('retry-flow').classList.remove('hidden');
    }
  }

  function schedulePoll() {
    if (!state.flow) return;
    const interval = Math.max(5, Number(state.flow.interval || 5)) * 1000;
    state.pollTimer = setTimeout(async () => {
      if (!state.flow) return;
      try {
        const res = await invoke('auth_device_poll');
        if (res && res.status === 'approved') {
          stopTimers();
          state.flow = null;
          await enterWorkspace(res.user || {});
          return;
        }
        if (res && res.status === 'pending') {
          schedulePoll();
          return;
        }
        stopTimers();
        state.flow = null;
        setAuthStatus(deviceError(res && res.error_code), true);
        $('retry-flow').classList.remove('hidden');
      } catch (e) {
        if (state.flow && Date.now() < state.flow.expiresAt) {
          schedulePoll();
          return;
        }
        stopTimers();
        state.flow = null;
        setAuthStatus(t('auth_network'), true);
        $('retry-flow').classList.remove('hidden');
      }
    }, interval);
  }

  // ── Workspace shell ─────────────────────────────────────────────────────
  async function enterWorkspace(profile) {
    state.profile = profile || {};
    const name = state.profile.full_name || state.profile.email || state.profile.name || 'Momkin';
    const email = state.profile.email || state.profile.phone || '';
    $('account-name').textContent = name;
    $('account-email').textContent = email;
    $('account-avatar').textContent = String(name || 'M').trim().charAt(0).toUpperCase() || 'M';
    $('auth-screen').classList.add('hidden');
    $('workspace').classList.remove('hidden');
    state.view = 'assistant';
    state.nav = 'assistant';
    state.toolsOpen = true;
    $('tools-pane').classList.remove('closed');
    $('tools-pane').style.width = state.toolsWidth + 'px';
    $('tools-pane').style.flexBasis = state.toolsWidth + 'px';
    applyPrefs();
    showView('assistant');
    setToolSeg('files');
    await loadWorkspaceData();
  }

  async function loadWorkspaceData() {
    await Promise.all([refreshWorkspace(), refreshPerms()]);
    loadCatalogue();
  }

  async function signOut() {
    stopTimers();
    state.flow = null;
    try { await invoke('auth_sign_out'); } catch (_) {}
    state.profile = null;
    state.tabs = [];
    state.activePath = null;
    state.retryFns.clear();
    $('thread-assistant').innerHTML = '';
    $('thread-code').innerHTML = '';
    $('thread-assistant').hidden = true;
    $('thread-code').hidden = true;
    showAuth();
    startDeviceFlow();
  }

  function showView(view) {
    state.view = view === 'code' ? 'code' : 'assistant';
    state.nav = state.view;
    $('view-assistant').classList.toggle('hidden', state.view !== 'assistant');
    $('view-code').classList.toggle('hidden', state.view !== 'code');
    document.querySelectorAll('.nav-row').forEach((row) => {
      row.classList.toggle('active', row.dataset.nav === state.nav);
    });
    $('view-title').textContent = t(state.view === 'code' ? 'nav_code' : 'nav_assistant');
    renderCodeContext();
    renderFolderChip();
  }

  function setNav(nav) {
    state.nav = nav;
    document.querySelectorAll('.nav-row').forEach((row) => {
      row.classList.toggle('active', row.dataset.nav === nav);
    });
  }

  function setToolSeg(seg) {
    state.toolSeg = seg;
    document.querySelectorAll('.seg-btn').forEach((btn) => {
      const on = btn.dataset.seg === seg;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tool-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.panel !== seg);
    });
    if (seg === 'preview') renderPreview();
    if (seg === 'terminal') { renderPermissions(); renderModeSummary(); }
    if (seg === 'catalogue') { loadCatalogue(); renderCatalogue(); }
  }

  function openTools(seg) {
    state.toolsOpen = true;
    $('tools-pane').classList.remove('closed');
    if (seg) setToolSeg(seg);
  }

  function closeTools() {
    state.toolsOpen = false;
    $('tools-pane').classList.add('closed');
    if (state.nav === 'tools') setNav(state.view);
  }

  // ── Folder + files ──────────────────────────────────────────────────────
  function baseName(path) {
    const parts = String(path || '').split(/[\\/]/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : String(path || '');
  }

  function setStatus(id, text, isError) {
    const node = $(id);
    if (!node) return;
    node.textContent = text;
    node.classList.toggle('err', Boolean(isError));
  }

  async function refreshWorkspace() {
    try {
      const status = await invoke('workspace_status');
      state.folder = status;
      if (state.folder && state.folder.root) {
        await loadDir(state.currentDir || '');
      } else {
        state.currentDir = '';
        state.files = [];
        renderFilesRoot();
        renderFilesCrumbs();
        renderFilesList();
      }
      renderFolderChip();
      renderCodeContext();
    } catch (e) {
      setStatus('write-status', String(e), true);
    }
  }

  function renderFolderChip() {
    const root = state.folder && state.folder.root;
    const chip = $('folder-chip');
    const label = $('folder-chip-label');
    if (!chip || !label) return;
    if (root) {
      label.textContent = t('folder_chosen', { name: baseName(root) });
      chip.classList.add('chosen');
      chip.title = root;
    } else {
      label.textContent = t('folder_none');
      chip.classList.remove('chosen');
      chip.title = t('folder_none');
    }
  }

  function renderCodeContext() {
    const host = $('code-context');
    if (!host) return;
    const root = state.folder && state.folder.root;
    if (root) {
      host.innerHTML =
        '<div>' +
          '<h2>' + esc(t('code_context_chosen', { root: baseName(root) })) + '</h2>' +
          '<p>' + esc(t('code_context_chosen_body')) + '</p>' +
          '<div class="context-path" data-testid="code-folder-root" dir="ltr">' + esc(root) + '</div>' +
        '</div>' +
        '<div class="row-actions">' +
          '<button id="ctx-change-folder" class="btn small" data-testid="ctx-change-folder" type="button">' + esc(t('code_context_change')) + '</button>' +
        '</div>';
      const btn = $('ctx-change-folder');
      if (btn) btn.addEventListener('click', () => { openTools('files'); setNav('tools'); const inp = $('folder-path-input'); if (inp) inp.focus(); });
      return;
    }
    host.innerHTML =
      '<div>' +
        '<h2>' + esc(t('code_context_title')) + '</h2>' +
        '<p>' + esc(t('code_context_body')) + '</p>' +
      '</div>' +
      '<div class="path-form">' +
        '<input id="folder-context-input" data-testid="folder-context-input" dir="ltr" placeholder="' + esc(t('code_context_placeholder')) + '" />' +
        '<button id="folder-context-use" class="btn small primary" data-testid="folder-context-use" type="button">' + esc(t('code_context_use')) + '</button>' +
      '</div>' +
      '<div class="row-actions">' +
        '<button id="folder-context-pick" class="btn small" data-testid="folder-context-pick" type="button">' + esc(t('code_choose_here')) + '</button>' +
      '</div>' +
      '<div id="code-folder-status" class="write-status" data-testid="code-folder-status" role="status"></div>';
    const useBtn = $('folder-context-use');
    const input = $('folder-context-input');
    if (useBtn && input) useBtn.addEventListener('click', () => useFolderPath(input.value, 'code-folder-status'));
    if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); useFolderPath(input.value, 'code-folder-status'); } });
    const pick = $('folder-context-pick');
    if (pick) pick.addEventListener('click', () => invoke('workspace_choose').catch((e) => setStatus('code-folder-status', String(e), true)));
  }

  async function useFolderPath(raw, statusId) {
    const path = String(raw || '').trim();
    if (!path) {
      setStatus(statusId, t('code_context_placeholder'), true);
      return;
    }
    setStatus(statusId, '…', false);
    try {
      const status = await invoke('workspace_set', { path });
      state.folder = status;
      state.currentDir = '';
      renderFilesRoot();
      renderFolderChip();
      renderCodeContext();
      await loadDir('');
      setStatus('write-status', t('folder_chosen', { name: baseName(status.root || path) }), false);
      setStatus(statusId, t('folder_chosen', { name: baseName(status.root || path) }), false);
    } catch (e) {
      setStatus(statusId, t('folder_err', { error: String(e) }), true);
      if (statusId !== 'write-status') setStatus('write-status', t('folder_err', { error: String(e) }), true);
    }
  }

  function renderFilesRoot() {
    const el = $('files-root');
    if (!el) return;
    const root = state.folder && state.folder.root;
    el.textContent = root || '—';
    el.title = root || '';
  }

  function renderFilesCrumbs() {
    const host = $('files-crumb');
    if (!host) return;
    host.innerHTML = '';
    if (!state.folder || !state.folder.root) return;
    const rootBtn = document.createElement('button');
    rootBtn.type = 'button';
    rootBtn.textContent = 'momkin-workspace';
    rootBtn.dataset.testid = 'files-crumb-root';
    rootBtn.addEventListener('click', () => loadDir(''));
    host.appendChild(rootBtn);
    const parts = String(state.currentDir || '').split('/').filter(Boolean);
    let acc = '';
    for (const part of parts) {
      acc += (acc ? '/' : '') + part;
      const sep = document.createElement('span');
      sep.textContent = '/';
      host.appendChild(sep);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = part;
      const target = acc;
      btn.addEventListener('click', () => loadDir(target));
      host.appendChild(btn);
    }
  }

  async function loadDir(rel) {
    state.currentDir = rel || '';
    renderFilesCrumbs();
    if (!state.folder || !state.folder.root) {
      state.files = [];
      renderFilesList();
      return;
    }
    try {
      const args = state.currentDir ? { rel: state.currentDir } : {};
      state.files = await invoke('workspace_list', args);
    } catch (e) {
      if (state.currentDir) {
        state.currentDir = '';
        return loadDir('');
      }
      state.files = [];
      setStatus('write-status', String(e), true);
    }
    renderFilesList();
  }

  function fileBadge(entry) {
    if (entry.is_dir) return 'DIR';
    const ext = String(entry.name.split('.').pop() || '').toUpperCase();
    return ext.length <= 4 ? ext : 'FILE';
  }

  function renderFilesList() {
    const host = $('files-list');
    if (!host) return;
    host.innerHTML = '';
    if (!state.folder || !state.folder.root || !state.files.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-line';
      empty.textContent = t('files_empty');
      host.appendChild(empty);
      return;
    }
    for (const entry of state.files) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'file-row';
      row.dataset.testid = 'file-row';
      row.dataset.path = entry.path;
      row.dataset.kind = entry.is_dir ? 'dir' : 'file';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = fileBadge(entry);
      const name = document.createElement('span');
      name.className = 'fname';
      name.textContent = entry.name;
      row.append(badge, name);
      if (!entry.is_dir) {
        const size = document.createElement('span');
        size.className = 'fsize';
        size.textContent = String(entry.size);
        row.appendChild(size);
      }
      row.addEventListener('click', () => {
        if (entry.is_dir) loadDir(entry.path);
        else openPreview(entry.path);
      });
      host.appendChild(row);
    }
  }

  async function writeInsideFile(event) {
    if (event) event.preventDefault();
    const relEl = $('new-file-path');
    const bodyEl = $('new-file-content');
    const rel = relEl.value.trim();
    if (!rel) {
      setStatus('write-status', t('wrote_err', { error: 'empty path' }), true);
      return;
    }
    setStatus('write-status', '…', false);
    try {
      const out = await invoke('workspace_write', { rel, contents: bodyEl.value });
      setStatus('write-status', t('wrote_ok', { path: out }), false);
      await refreshWorkspace();
    } catch (e) {
      setStatus('write-status', t('wrote_err', { error: String(e) }), true);
    }
  }

  // ── Preview (persistent side pane, tabs, line numbers, wrap, reload) ────
  function activeTab() {
    return state.tabs.find((tab) => tab.path === state.activePath) || null;
  }

  async function openPreview(path) {
    let tab = state.tabs.find((item) => item.path === path);
    if (!tab) {
      tab = {
        path,
        name: baseName(path),
        kind: null,
        content: null,
        dataUrl: null,
        mime: null,
        ext: '',
        bytes: 0,
        loading: true,
        error: null,
        wrap: true,
        scrollTop: 0,
      };
      state.tabs.push(tab);
    }
    state.activePath = path;
    openTools('preview');
    setNav('tools');
    setToolSeg('preview');
    renderPreview();
    await loadPreview(tab);
  }

  async function loadPreview(tab) {
    if (!tab) return;
    tab.loading = true;
    tab.error = null;
    renderPreview();
    try {
      const payload = await invoke('workspace_preview', { rel: tab.path });
      tab.kind = payload.kind;
      tab.content = payload.content;
      tab.dataUrl = payload.data_url;
      tab.mime = payload.mime;
      tab.ext = payload.ext || '';
      tab.bytes = payload.bytes || 0;
    } catch (e) {
      tab.error = String(e);
    } finally {
      tab.loading = false;
    }
    if (state.activePath === tab.path) renderPreview();
  }

  function renderPreviewTabs() {
    const host = $('preview-tabs');
    if (!host) return;
    host.innerHTML = '';
    for (const tab of state.tabs) {
      const wrap = document.createElement('div');
      wrap.className = 'ptab' + (tab.path === state.activePath ? ' active' : '');
      wrap.setAttribute('role', 'tab');
      wrap.setAttribute('aria-selected', tab.path === state.activePath ? 'true' : 'false');
      wrap.dataset.testid = 'preview-tab';
      wrap.dataset.path = tab.path;
      wrap.title = tab.path;
      const label = document.createElement('span');
      label.className = 'pt-name';
      label.textContent = tab.name;
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'pt-close';
      close.textContent = '×';
      close.setAttribute('aria-label', 'Close ' + tab.name);
      close.dataset.testid = 'preview-tab-close';
      close.addEventListener('click', (e) => { e.stopPropagation(); closePreviewTab(tab.path); });
      wrap.addEventListener('click', () => { state.activePath = tab.path; renderPreview(); });
      wrap.append(label, close);
      host.appendChild(wrap);
    }
  }

  function closePreviewTab(path) {
    const idx = state.tabs.findIndex((tab) => tab.path === path);
    if (idx < 0) return;
    state.tabs.splice(idx, 1);
    if (state.activePath === path) {
      const next = state.tabs[idx] || state.tabs[idx - 1] || null;
      state.activePath = next ? next.path : null;
    }
    renderPreview();
  }

  function renderPreview() {
    const tabsHost = $('preview-tabs');
    const pathEl = $('preview-path');
    const body = $('preview-body');
    const wrapBtn = $('preview-wrap');
    const reloadBtn = $('preview-reload');
    if (!body || !tabsHost) return;
    renderPreviewTabs();
    const tab = activeTab();
    if (!tab) {
      pathEl.textContent = t('preview_empty');
      wrapBtn.setAttribute('aria-pressed', 'true');
      reloadBtn.disabled = true;
      wrapBtn.disabled = true;
      body.innerHTML = '<div class="empty-state small"><p>' + esc(t('preview_empty_body')) + '</p></div>';
      return;
    }
    wrapBtn.disabled = false;
    reloadBtn.disabled = false;
    wrapBtn.setAttribute('aria-pressed', tab.wrap ? 'true' : 'false');
    pathEl.textContent = tab.path;
    pathEl.title = tab.path;
    body.innerHTML = '';
    if (tab.loading) {
      const div = document.createElement('div');
      div.className = 'empty-state small';
      div.textContent = t('loading');
      body.appendChild(div);
      return;
    }
    if (tab.error) {
      const div = document.createElement('div');
      div.className = 'empty-state small';
      const p = document.createElement('p');
      p.textContent = t('preview_err', { error: tab.error });
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn small';
      retry.dataset.testid = 'preview-retry';
      retry.textContent = t('reload');
      retry.addEventListener('click', () => loadPreview(tab));
      div.append(p, retry);
      body.appendChild(div);
      return;
    }
    if (tab.kind === 'image' && tab.dataUrl) {
      const wrap = document.createElement('div');
      wrap.className = 'preview-image-wrap';
      const img = document.createElement('img');
      img.src = tab.dataUrl;
      img.alt = t('preview_image_alt', { name: tab.name });
      img.draggable = false;
      wrap.appendChild(img);
      body.appendChild(wrap);
    } else {
      const code = document.createElement('div');
      code.className = 'preview-code' + (tab.wrap ? ' wrap' : '');
      code.dataset.testid = 'preview-code';
      code.dataset.kind = tab.kind || 'text';
      const lines = String(tab.content || '').split(/\r?\n/);
      const frag = document.createDocumentFragment();
      lines.forEach((line, i) => {
        const row = document.createElement('div');
        row.className = 'code-line';
        const ln = document.createElement('span');
        ln.className = 'ln';
        ln.setAttribute('aria-hidden', 'true');
        ln.textContent = String(i + 1);
        const lc = document.createElement('span');
        lc.className = 'lc';
        lc.textContent = line;
        row.append(ln, lc);
        frag.appendChild(row);
      });
      code.appendChild(frag);
      body.appendChild(code);
    }
    requestAnimationFrame(() => { body.scrollTop = tab.scrollTop || 0; });
  }

  // ── Permissions / mode / terminal ───────────────────────────────────────
  function updateModeButtons() {
    for (const mode of ['project', 'smart']) {
      const btn = $('mode-' + mode);
      if (btn) btn.classList.toggle('active', state.mode === mode);
    }
  }

  function renderModeSummary() {
    const modeEl = $('term-mode');
    const hintEl = $('term-mode-hint');
    if (modeEl) modeEl.textContent = t(state.mode === 'smart' ? 'smart_mode' : 'project_mode');
    if (hintEl) hintEl.textContent = t(state.mode === 'smart' ? 'smart_hint' : 'project_hint');
    updateModeButtons();
  }

  async function refreshPerms() {
    try {
      const snap = await invoke('permission_state');
      state.perm = snap;
      state.mode = (snap && snap.mode) || 'project';
    } catch (_) {}
    renderPermissions();
    renderModeSummary();
  }

  async function setMode(mode) {
    if (mode === state.mode) return;
    try {
      const snap = await invoke('mode_set', { mode });
      state.perm = snap;
      state.mode = snap.mode || mode;
    } catch (e) {
      setStatus('write-status', String(e), true);
    }
    renderPermissions();
    renderModeSummary();
  }

  function renderPermissions() {
    const host = $('pending-permissions');
    if (host) {
      host.innerHTML = '';
      const pending = (state.perm && state.perm.pending) || [];
      for (const row of pending) {
        const card = document.createElement('div');
        card.className = 'perm-card';
        card.dataset.testid = 'pending-' + row.id;
        const badges = document.createElement('div');
        badges.className = 'row-actions';
        const kind = document.createElement('span');
        kind.className = 'badge warn';
        kind.textContent = row.kind;
        const mode = document.createElement('span');
        mode.className = 'badge';
        mode.textContent = row.mode + ' · ' + t(row.mode === 'smart' ? 'smart_mode' : 'project_mode');
        badges.append(kind, mode);
        if (row.risk_class) {
          const risk = document.createElement('span');
          risk.className = 'badge warn';
          risk.textContent = t('perm_risk') + ': ' + row.risk_class;
          badges.appendChild(risk);
        }
        const title = document.createElement('div');
        title.className = 'field-label';
        title.textContent = t('perm_needed');
        const target = document.createElement('div');
        target.className = 'target';
        target.dataset.testid = 'permission-target';
        target.dir = 'ltr';
        target.textContent = row.target;
        const reason = document.createElement('p');
        const reasonKey = row.kind === 'read_outside' ? 'perm_reason_read_outside'
          : row.kind === 'write_outside' ? 'perm_reason_write_outside'
          : row.kind === 'execute' ? 'perm_reason_execute' : null;
        reason.textContent = reasonKey ? t(reasonKey, { path: row.target }) : row.reason;
        const actions = document.createElement('div');
        actions.className = 'row-actions';
        const allowOnce = document.createElement('button');
        allowOnce.type = 'button';
        allowOnce.className = 'btn small primary';
        allowOnce.dataset.testid = 'permission-allow-once';
        allowOnce.textContent = t('allow_once');
        allowOnce.addEventListener('click', () => respondPermission(row.id, true, false));
        actions.appendChild(allowOnce);
        if (row.rememberable) {
          const allowSession = document.createElement('button');
          allowSession.type = 'button';
          allowSession.className = 'btn small';
          allowSession.dataset.testid = 'permission-allow-session';
          allowSession.textContent = t('allow_session');
          allowSession.addEventListener('click', () => respondPermission(row.id, true, true));
          actions.appendChild(allowSession);
        }
        const deny = document.createElement('button');
        deny.type = 'button';
        deny.className = 'btn small';
        deny.dataset.testid = 'permission-deny';
        deny.textContent = t('deny');
        deny.addEventListener('click', () => respondPermission(row.id, false, false));
        actions.appendChild(deny);
        card.append(badges, title, target, reason, actions);
        if (row.source) {
          const src = document.createElement('p');
          src.className = 'muted';
          src.textContent = t('perm_source') + ': ' + row.source;
          card.appendChild(src);
        }
        host.appendChild(card);
      }
    }
    const logHost = $('perm-log');
    if (logHost) {
      logHost.innerHTML = '';
      const log = (state.perm && state.perm.log) || [];
      if (!log.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-line';
        empty.textContent = t('log_empty');
        logHost.appendChild(empty);
      } else {
        for (const item of log.slice().reverse()) {
          const row = document.createElement('div');
          row.className = 'log-row';
          const left = document.createElement('span');
          left.className = 'muted';
          left.textContent = item.kind;
          const right = document.createElement('span');
          const badge = document.createElement('span');
          const errish = /denied|refused|failed|error/.test(item.outcome);
          const okish = /approved|ran|install_ran|switched/.test(item.outcome);
          badge.className = 'badge ' + (errish ? 'err' : okish ? 'ok' : 'warn');
          badge.textContent = item.outcome;
          right.appendChild(badge);
          const target = document.createElement('span');
          target.className = 'ltarget';
          target.textContent = item.target + (item.detail ? ' — ' + item.detail : '');
          row.append(left, right, target);
          logHost.appendChild(row);
        }
      }
    }
  }

  async function respondPermission(id, allow, remember) {
    try {
      const snap = await invoke('permission_respond', { id, allow, remember });
      state.perm = snap;
      renderPermissions();
      const retry = state.retryFns.get(id);
      state.retryFns.delete(id);
      if (allow) {
        if (retry) await retry();
      } else if (retry) {
        const kind = state.pendingKind && state.pendingKind.get(id);
        if (kind === 'outside') setResult('outside-result', t('outside_denied'));
        else if (kind === 'command') setResult('command-result', t('command_denied'));
      }
    } catch (e) {
      setStatus('write-status', String(e), true);
    }
  }

  function setResult(id, text) {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
    el.textContent = text;
  }

  async function handleActionResult(res, kind) {
    if (res && res.status === 'pending' && res.permission) {
      state.retryFns.set(res.permission.id, kind === 'outside' ? runOutsideRead : runCommand);
      if (!state.pendingKind) state.pendingKind = new Map();
      state.pendingKind.set(res.permission.id, kind);
      setResult(kind === 'outside' ? 'outside-result' : 'command-result',
        t(kind === 'outside' ? 'outside_waiting' : 'command_waiting'));
      await refreshPerms();
      return;
    }
    if (res && res.status === 'done') {
      if (kind === 'outside') {
        setResult('outside-result', t('outside_ok', { path: res.path || '' }) + '\n\n' + (res.content || ''));
      } else {
        setResult('command-result', t('command_ok', { code: res.exit_code }) + '\n\n' + (res.output || ''));
      }
    } else {
      setResult(kind === 'outside' ? 'outside-result' : 'command-result',
        (res && (res.message || res.status)) ? String(res.message || res.status) : String(res));
    }
    await refreshPerms();
  }

  async function runOutsideRead() {
    const input = $('outside-path');
    const path = (input && input.value || '').trim();
    if (!path) { setResult('outside-result', t('need_path')); return; }
    try {
      const res = await invoke('workspace_read_external', { path });
      await handleActionResult(res, 'outside');
    } catch (e) {
      setResult('outside-result', String(e));
    }
  }

  async function runCommand() {
    const input = $('command-input');
    const command = (input && input.value || '').trim();
    if (!command) { setResult('command-result', t('need_command')); return; }
    try {
      const res = await invoke('run_command', { command });
      await handleActionResult(res, 'command');
    } catch (e) {
      setResult('command-result', String(e));
    }
  }

  // ── Catalogue (inside the ONE Tools area) ───────────────────────────────
  async function loadCatalogue() {
    if (state.catalogue) return;
    try {
      state.catalogue = await invoke('catalogue_list');
      renderCatalogue();
    } catch (e) {
      const host = $('catalogue-list');
      if (host) host.textContent = String(e);
    }
  }

  function renderCatalogue() {
    const host = $('catalogue-list');
    if (!host) return;
    if (!state.catalogue) {
      host.innerHTML = '';
      return;
    }
    const search = $('catalogue-search');
    const needle = String(search && search.value || '').trim().toLowerCase();
    host.innerHTML = '';
    const rows = [];
    for (const tool of state.catalogue.tools || []) {
      const hay = [tool.name, tool.category, tool.does, tool.licence, (tool.keywords || []).join(' ')].join(' ').toLowerCase();
      if (!needle || hay.includes(needle)) rows.push({ id: tool.id, name: tool.name, meta: tool.category + ' · ' + tool.risk_class, does: tool.does });
    }
    for (const skill of state.catalogue.skills || []) {
      const hay = [skill.name, skill.category, skill.does, skill.how, (skill.keywords || []).join(' ')].join(' ').toLowerCase();
      if (!needle || hay.includes(needle)) rows.push({ id: skill.id, name: skill.name, meta: 'skill · built-in', does: skill.does });
    }
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-line';
      empty.textContent = t('catalogue_empty');
      host.appendChild(empty);
      return;
    }
    for (const row of rows) {
      const card = document.createElement('div');
      card.className = 'cat-row';
      card.dataset.testid = 'cat-' + row.id;
      const name = document.createElement('strong');
      name.textContent = row.name;
      const meta = document.createElement('span');
      meta.textContent = row.meta;
      const does = document.createElement('span');
      does.textContent = row.does;
      card.append(name, meta, does);
      host.appendChild(card);
    }
  }

  // ── Palette, composer, prefs ────────────────────────────────────────────
  const COMMANDS = [
    { id: 'assistant', key: 'cmd_assistant', run: () => showView('assistant') },
    { id: 'code', key: 'cmd_code', run: () => showView('code') },
    { id: 'files', key: 'cmd_files', run: () => { setNav('tools'); openTools('files'); } },
    { id: 'preview', key: 'cmd_preview', run: () => { setNav('tools'); openTools('preview'); } },
    { id: 'terminal', key: 'cmd_terminal', run: () => { setNav('tools'); openTools('terminal'); } },
    { id: 'catalogue', key: 'cmd_catalogue', run: () => { setNav('tools'); openTools('catalogue'); } },
    { id: 'choose', key: 'cmd_choose', run: () => invoke('workspace_choose').catch(() => {}) },
    { id: 'theme', key: 'cmd_theme', run: () => toggleTheme() },
    { id: 'lang', key: 'cmd_lang', run: () => toggleLocale() },
    { id: 'signout', key: 'cmd_signout', run: () => signOut() },
  ];

  function renderPalette() {
    const input = $('palette-input');
    const host = $('palette-list');
    if (!host) return;
    const needle = String(input && input.value || '').trim().toLowerCase();
    host.innerHTML = '';
    for (const cmd of COMMANDS) {
      const label = t(cmd.key);
      if (needle && !label.toLowerCase().includes(needle) && !cmd.id.includes(needle)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-item';
      btn.dataset.testid = 'palette-' + cmd.id;
      btn.textContent = label;
      btn.addEventListener('click', () => { closePalette(); cmd.run(); });
      host.appendChild(btn);
    }
  }

  function openPalette() {
    const overlay = $('palette-overlay');
    overlay.classList.remove('hidden');
    $('palette-input').value = '';
    renderPalette();
    $('palette-input').focus();
  }

  function closePalette() {
    $('palette-overlay').classList.add('hidden');
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyPrefs();
  }

  function toggleLocale() {
    state.locale = state.locale === 'ar' ? 'en' : 'ar';
    applyPrefs();
    renderPermissions();
    renderCatalogue();
  }

  function pushMessage(kind, text) {
    const threadId = state.view === 'code' ? 'thread-code' : 'thread-assistant';
    const host = $(threadId);
    if (!host) return;
    host.hidden = false;
    const bubble = document.createElement('div');
    bubble.className = 'bubble ' + kind;
    bubble.textContent = text;
    host.appendChild(bubble);
    host.scrollIntoView({ block: 'end' });
  }

  function autoGrow(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  }

  function bindResizer() {
    const pane = $('tools-pane');
    const resizer = $('tools-resizer');
    const applyWidth = (w) => {
      const width = Math.max(320, Math.min(480, Math.round(w)));
      state.toolsWidth = width;
      pane.style.width = width + 'px';
      pane.style.flexBasis = width + 'px';
      localStorage.setItem('momkin_desktop_tools_width', String(width));
    };
    applyWidth(state.toolsWidth);
    let dragging = false;
    let startX = 0;
    let startW = 0;
    resizer.addEventListener('pointerdown', (e) => {
      dragging = true;
      startX = e.clientX;
      startW = pane.offsetWidth;
      resizer.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    resizer.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const delta = document.documentElement.dir === 'rtl' ? startX - e.clientX : e.clientX - startX;
      applyWidth(startW + delta);
    });
    const stop = () => { dragging = false; };
    resizer.addEventListener('pointerup', stop);
    resizer.addEventListener('pointercancel', stop);
  }

  function bindEvents() {
    $('open-browser').addEventListener('click', () => {
      if (state.verifyUrl) invoke('open_external_url', { url: state.verifyUrl }).catch(() => {});
    });
    $('copy-code').addEventListener('click', async () => {
      const code = $('user-code').textContent || '';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(code);
        setAuthStatus(t('auth_copied'), false);
      } catch (_) {
        setAuthStatus(code, false);
      }
    });
    $('retry-flow').addEventListener('click', () => { startDeviceFlow(); });

    $('collapse-sidebar').addEventListener('click', () => {
      const side = $('sidebar');
      const collapsed = side.classList.toggle('collapsed');
      side.dataset.width = collapsed ? '56' : '240';
      $('collapse-sidebar').setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    });

    document.querySelectorAll('.nav-row').forEach((row) => {
      row.addEventListener('click', () => {
        const nav = row.dataset.nav;
        if (nav === 'assistant' || nav === 'code') {
          showView(nav);
        } else if (nav === 'tools') {
          openTools(state.toolSeg);
          setNav('tools');
        }
      });
    });

    $('toggle-tools').addEventListener('click', () => {
      if (state.toolsOpen) closeTools();
      else { openTools(state.toolSeg); setNav('tools'); }
    });
    $('close-tools').addEventListener('click', closeTools);

    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => setToolSeg(btn.dataset.seg));
    });

    $('lang-toggle').addEventListener('click', toggleLocale);
    $('theme-toggle').addEventListener('click', toggleTheme);
    $('sign-out').addEventListener('click', signOut);

    $('folder-chip').addEventListener('click', () => {
      if (state.folder && state.folder.root) {
        openTools('files');
        setNav('tools');
        const inp = $('folder-path-input');
        if (inp) inp.focus();
      } else {
        showView('code');
        const inp = $('folder-context-input');
        if (inp) inp.focus();
      }
    });

    $('choose-folder').addEventListener('click', () => invoke('workspace_choose').catch((e) => setStatus('write-status', String(e), true)));
    $('refresh-files').addEventListener('click', () => loadDir(state.currentDir || ''));
    $('use-folder-path').addEventListener('click', () => useFolderPath($('folder-path-input').value, 'write-status'));
    $('folder-path-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); useFolderPath($('folder-path-input').value, 'write-status'); }
    });
    $('new-file-form').addEventListener('submit', writeInsideFile);

    $('preview-wrap').addEventListener('click', () => {
      const tab = activeTab();
      if (!tab) return;
      tab.wrap = !tab.wrap;
      renderPreview();
    });
    $('preview-reload').addEventListener('click', () => { const tab = activeTab(); if (tab) loadPreview(tab); });
    $('preview-body').addEventListener('scroll', () => {
      const tab = activeTab();
      if (tab) tab.scrollTop = $('preview-body').scrollTop;
    });

    $('try-read-outside').addEventListener('click', () => { runOutsideRead(); });
    $('run-command-btn').addEventListener('click', () => { runCommand(); });
    $('outside-path').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runOutsideRead(); } });
    $('command-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runCommand(); } });

    $('catalogue-search').addEventListener('input', renderCatalogue);
    $('mode-project').addEventListener('click', () => setMode('project'));
    $('mode-smart').addEventListener('click', () => setMode('smart'));

    $('composer').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('composer-input');
      const text = input.value.trim();
      if (!text) return;
      pushMessage('user', text);
      pushMessage('note', t('composer_scope'));
      input.value = '';
      autoGrow(input);
    });
    $('composer-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        $('composer').requestSubmit();
      }
    });
    $('composer-input').addEventListener('input', (e) => autoGrow(e.target));

    $('palette-btn').addEventListener('click', openPalette);
    $('palette-input').addEventListener('input', renderPalette);
    $('palette-overlay').addEventListener('click', (e) => { if (e.target === $('palette-overlay')) closePalette(); });
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault();
        if ($('palette-overlay').classList.contains('hidden')) openPalette();
        else closePalette();
      } else if (e.key === 'Escape') {
        closePalette();
      }
    });

    if (tauri && tauri.event && tauri.event.listen) {
      tauri.event.listen('workspace-chosen', (event) => {
        state.folder = event.payload;
        state.currentDir = '';
        renderFilesRoot();
        renderFolderChip();
        renderCodeContext();
        loadDir('');
      });
      tauri.event.listen('workspace-error', (event) => {
        setStatus('write-status', String(event.payload), true);
      });
    }

    bindResizer();
  }

  async function boot() {
    bindEvents();
    applyPrefs();
    let profile = null;
    try { profile = await invoke('auth_session'); } catch (_) { profile = null; }
    if (profile) {
      await enterWorkspace(profile);
    } else {
      showAuth();
      await startDeviceFlow();
    }
  }

  boot();
})();
