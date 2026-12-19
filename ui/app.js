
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
      nav_tools: 'Tools',
      cmd_placeholder: 'Search commands and files',
      top_tools: 'Tools',
      assistant_headline: 'What are you working on?',
      assistant_sub: 'Ask in Arabic or English. Your account, credits and workspace are the same Momkin you know.',
      folder_none: 'No folder yet',
      folder_chosen: 'Folder: {name}',
      composer_hint: 'Enter to send · Shift+Enter for a new line',
      composer_placeholder: 'Message Momkin…',
      mode_chip_title: 'Workspace mode',
      close_label: 'Close',
      mode_chip_label: '{mode} · {engine}',
      mode_label: 'Mode',
      mode_project: 'Project',
      mode_smart: 'Smart',
      mode_project_guide: 'Inside the folder only. Every outside action asks your permission first.',
      mode_smart_guide: 'Inspect installed tools and propose a route. Anything outside still asks your permission first.',
      engine_local: 'Local workspace',
      model_scope_label: 'Model tier and effort',
      model_scope_guide: 'Model turns, model tier and effort run in the Momkin web app. This desktop shell does not run model turns; it runs local workspace actions only, each with your permission.',
      open_web_models: 'Open Momkin web app',
      swarm_label: 'Swarm',
      swarm_unavailable: 'Swarm runs in the Momkin web app; this desktop build executes local actions only.',
      composer_plus: 'Add',
      composer_plus_skills: 'Skills and tools',
      composer_plus_folder: 'Workspace folder',
      composer_mic: 'Voice input',
      mic_unavailable: 'Voice input is not available in this desktop build.',
      composer_scope: '{name} model turns (including model tier and effort) stay in the Momkin web app. This desktop shell handles your folder, preview and local workspace actions.',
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
      code_context_chosen_body: 'Browse or write files in Tools → Files. Click a file to preview it here, or ask in the conversation — type “read <path>” or “run <command>”; each asks your permission in its turn.',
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
      auth_copy_failed: 'Could not copy automatically — select the code above.',
      cmd_go: 'Go to {name}',
      composer_scope: '{name} model turns (including model tier and effort) stay in the Momkin web app. This desktop shell handles your folder, preview and local workspace actions.',
      code_agent_placeholder: 'Try “read <path>” or “run <command>”',
      outside_hint: 'Actions are asked inside the conversation. Type “read <path>” or “run <command>” in the composer; the agent asks your permission in its turn.',
      agent_local_help: 'I handle local workspace actions here. Try “read <path>” or “run <command>”. {name} turns stay in the web app for now.',
      agent_chip_skill: 'Skill directive — {name}: {does}',
      agent_skill_note: 'The local shell records this skill directive on the turn. Full model-driven skill runs stay in the Momkin web app for now.',
      agent_tool_ask: 'To use {name} I need to run its install command. I will ask your permission in this turn first.',
      turn_read_result: 'Read with your permission: {path}',
      turn_denied_read: 'Denied — nothing was read. I will not touch {path}.',
      turn_denied_install: 'Denied — nothing was installed. I will not run {command}.',
      turn_denied_command: 'Denied — nothing ran. I will not run that command.',
      turn_denied_alt_files: 'Instead, I checked inside your workspace: {count} item(s) available ({names}).',
      turn_denied_alt_empty: 'Instead, I checked inside your workspace: it is empty so far.',
      turn_denied_alt_none: 'Instead, choose a workspace folder from the folder chip and I will continue inside it.',
      turn_alt_step: 'Checked workspace inside the folder (no outside access).',
      turn_need_path: 'Tell me the exact path after “read”.',
      turn_need_command: 'Tell me the exact command after “run”.',
      turn_error: 'Could not complete that action: {error}',
      turn_running: 'Running…',
      perm_reason_install: 'Install {name} by running the exact command shown.',
      perm_reason_generic: 'Allow this action?',
      permission_approved_once: 'Allowed once',
      permission_approved_session: 'Allowed for this session',
      permission_denied_result: 'Denied',
      activity_working: 'Working',
      activity_done: 'Done',
      activity_steps: '{count} steps',
      activity_show: 'Show steps',
      activity_hide: 'Hide steps',
      activity_needs_you: 'needs your permission',
      act_read: 'Read files ({count})',
      act_list: 'Checked workspace',
      act_execute: 'Ran commands ({count})',
      act_install: 'Tool install',
      act_skill: 'Skill',
      tool_status_running: 'running',
      tool_status_pending: 'waiting',
      tool_status_done: 'done',
      tool_status_denied: 'denied',
      tool_status_error: 'error',
      row_read: 'Read',
      row_list: 'Checked workspace',
      row_execute: 'Command',
      row_install: 'Install tool',
      row_skill: 'Skill',
      slash_skills: 'Skills',
      slash_tools: 'Tools',
      slash_empty: 'No skill or tool matches.',
      slash_open: 'Skills and tools',
      slash_use: 'Use',
      slash_tool_install: 'install command',
      chip_remove: 'Remove {name}',
      tool_install_note: '{name} install command finished.',
      preview_kind_text: 'Text',
      preview_kind_image: 'Image',
      preview_lines: '{count} lines',
      preview_bytes: '{bytes} bytes',
      preview_close: 'Close {name}',
      palette_commands: 'Commands',
      palette_files: 'Files',
      palette_empty: 'No command or file matches.',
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
      nav_tools: 'الأدوات',
      cmd_placeholder: 'ابحث في الأوامر والملفات',
      top_tools: 'الأدوات',
      assistant_headline: 'على ماذا تعمل؟',
      assistant_sub: 'اسأل بالعربية أو الإنجليزية. حسابك ورصيدك ومساحة عملك هي نفسها في Momkin.',
      folder_none: 'لا مجلد بعد',
      folder_chosen: 'المجلد: {name}',
      composer_hint: 'Enter للإرسال · Shift+Enter لسطر جديد',
      composer_placeholder: 'راسل Momkin…',
      mode_chip_title: 'وضع مساحة العمل',
      close_label: 'إغلاق',
      mode_chip_label: '{mode} · {engine}',
      mode_label: 'الوضع',
      mode_project: 'مشروع',
      mode_smart: 'ذكي',
      mode_project_guide: 'داخل المجلد فقط. كل إجراء خارجه يطلب إذنك أولاً.',
      mode_smart_guide: 'يفحص الأدوات المثبتة ويقترح مساراً. أي إجراء خارجي يظل يطلب إذنك أولاً.',
      engine_local: 'مساحة العمل المحلية',
      model_scope_label: 'النموذج والمستوى والجهد',
      model_scope_guide: 'أدوار النموذج واختيار النموذج والمستوى والجهد تعمل في تطبيق مومكين على الويب. هذا التطبيق المكتبي لا ينفّذ أدوار النموذج؛ ينفّذ إجراءات محلية في مساحة العمل فقط، وكل إجراء بإذنك.',
      open_web_models: 'افتح تطبيق مومكين على الويب',
      swarm_label: 'السرب',
      swarm_unavailable: 'السرب يعمل في تطبيق الويب؛ هذا التطبيق ينفّذ الإجراءات المحلية فقط.',
      composer_plus: 'إضافة',
      composer_plus_skills: 'المهارات والأدوات',
      composer_plus_folder: 'مجلد العمل',
      composer_mic: 'إدخال صوتي',
      mic_unavailable: 'الإدخال الصوتي غير متاح في هذا الإصدار المكتبي.',
      composer_scope: 'تبقى أدوار النموذج في {name} (مع اختيار النموذج والمستوى والجهد) في تطبيق الويب Momkin. هذه النسخة من سطح المكتب تدير مجلدك ومعاينتك وإجراءات مساحة العمل المحلية.',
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
      code_context_body: 'عمل الشيفرة يقرأ ويكتب داخل المجلد الذي تختاره فقط. لا يُلمس أي شيء خارجه دون إذنك.',
      code_context_use: 'استخدم هذا المجلد',
      code_context_placeholder: 'مسار مجلد على هذا الجهاز',
      code_context_chosen: 'مجلد العمل: {root}',
      code_context_chosen_body: 'تصفّح الملفات أو اكتبها من الأدوات ← الملفات. اضغط ملفاً لمعاينته هنا، أو اطلب من المحادثة — اكتب «اقرأ <المسار>» أو «شغّل <الأمر>»؛ كل منها يطلب إذنك داخل دوره.',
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
      auth_copy_failed: 'تعذّر النسخ تلقائياً — حدّد الرمز أعلاه.',
      cmd_go: 'اذهب إلى {name}',
      composer_scope: 'تبقى أدوار النموذج في {name} (مع اختيار النموذج والمستوى والجهد) في تطبيق الويب Momkin. هذه النسخة من سطح المكتب تدير مجلدك ومعاينتك وإجراءات مساحة العمل المحلية.',
      code_agent_placeholder: 'جرّب «اقرأ <المسار>» أو «شغّل <الأمر>»',
      outside_hint: 'تُطلب الأذونات داخل المحادثة. اكتب «اقرأ <المسار>» أو «شغّل <الأمر>» في مربع الرسالة؛ يسألك الوكيل داخل دوره.',
      agent_local_help: 'أدير هنا إجراءات مساحة العمل المحلية. جرّب «اقرأ <المسار>» أو «شغّل <الأمر>». تبقى محادثات {name} في تطبيق الويب حالياً.',
      agent_chip_skill: 'توجيه مهارة — {name}: {does}',
      agent_skill_note: 'يسجّل سطح المكتب هذا التوجيه على الدور. تبقى تشغيلات المهارات الكاملة بالنموذج في تطبيق الويب Momkin حالياً.',
      agent_tool_ask: 'لاستخدام {name} أحتاج إلى تشغيل أمر التثبيت. سأطلب إذنك داخل هذا الدور أولاً.',
      turn_read_result: 'قُرئ بإذنك: {path}',
      turn_denied_read: 'مرفوض — لم تُقرأ أي بيانات. لن ألمس {path}.',
      turn_denied_install: 'مرفوض — لم يُثبّت أي شيء. لن أشغّل {command}.',
      turn_denied_command: 'مرفوض — لم يُشغّل أي شيء. لن أشغّل ذلك الأمر.',
      turn_denied_alt_files: 'بدلاً من ذلك، فحصت داخل مساحة عملك: {count} عنصر متاح ({names}).',
      turn_denied_alt_empty: 'بدلاً من ذلك، فحصت داخل مساحة عملك: فارغة حالياً.',
      turn_denied_alt_none: 'بدلاً من ذلك، اختر مجلد عمل من زر المجلد وسأكمل داخله.',
      turn_alt_step: 'فحص مساحة العمل داخل المجلد (دون وصول خارجي).',
      turn_need_path: 'اكتب المسار الكامل بعد «اقرأ».',
      turn_need_command: 'اكتب الأمر الكامل بعد «شغّل».',
      turn_error: 'تعذّر إكمال الإجراء: {error}',
      turn_running: 'جارٍ التشغيل…',
      perm_reason_install: 'تثبيت {name} بتشغيل الأمر الظاهر بالضبط.',
      perm_reason_generic: 'هل تسمح بهذا الإجراء؟',
      permission_approved_once: 'سُمح مرة واحدة',
      permission_approved_session: 'سُمح لهذه الجلسة',
      permission_denied_result: 'مرفوض',
      activity_working: 'جارٍ العمل',
      activity_done: 'تم',
      activity_steps: '{count} خطوات',
      activity_show: 'إظهار الخطوات',
      activity_hide: 'إخفاء الخطوات',
      activity_needs_you: 'يتطلب إذنك',
      act_read: 'قراءة ملفات ({count})',
      act_list: 'فحص مساحة العمل',
      act_execute: 'تشغيل أوامر ({count})',
      act_install: 'تثبيت أداة',
      act_skill: 'مهارة',
      tool_status_running: 'قيد التشغيل',
      tool_status_pending: 'بانتظار الإذن',
      tool_status_done: 'تم',
      tool_status_denied: 'مرفوض',
      tool_status_error: 'خطأ',
      row_read: 'قراءة',
      row_list: 'فحص مساحة العمل',
      row_execute: 'أمر',
      row_install: 'تثبيت أداة',
      row_skill: 'مهارة',
      slash_skills: 'المهارات',
      slash_tools: 'الأدوات',
      slash_empty: 'لا توجد مهارة أو أداة مطابقة.',
      slash_open: 'المهارات والأدوات',
      slash_use: 'استخدم',
      slash_tool_install: 'أمر التثبيت',
      chip_remove: 'إزالة {name}',
      tool_install_note: 'اكتمل أمر تثبيت {name}.',
      preview_kind_text: 'نص',
      preview_kind_image: 'صورة',
      preview_lines: '{count} سطر',
      preview_bytes: '{bytes} بايت',
      preview_close: 'إغلاق {name}',
      palette_commands: 'الأوامر',
      palette_files: 'الملفات',
      palette_empty: 'لا يوجد أمر أو ملف مطابق.',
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
    // Honest scope: this desktop shell has ONE engine - the local workspace.
    // It never sends model turns, so no tier/effort state is kept or faked.
    engine: 'local',
    modeMenuOpen: false,
    plusOpen: false,
    tabs: [],
    activePath: null,
    flow: null,
    pollTimer: null,
    expiryTimer: null,
    verifyUrl: '',
    catalogue: null,
    chips: [],
    slashOpen: false,
    slashItems: [],
    slashIndex: 0,
    turnSeq: 0,
    turns: [],
    pending: new Map(),
    paletteItems: [],
    paletteIndex: 0,
  };

  const WS_KEYS = { nav_assistant: 'chat', assistant_eyebrow: 'chat', nav_code: 'code' };

  function wsName(key) {
    const table = (window.MOMKIN_WORKSPACE_NAMES && window.MOMKIN_WORKSPACE_NAMES.locales) || {};
    const loc = table[state.locale] || table.en || table.ar || {};
    return loc[key] || (table.en && table.en[key]) || key;
  }

  function iconSvg(name, extraClass) {
    const icons = window.MOMKIN_ICONS || {};
    const paths = (icons.paths && icons.paths[name]) || [];
    const sw = (icons.stroke && icons.stroke.stroke_width) || 1.8;
    return '<svg class="ic' + (extraClass ? ' ' + extraClass : '') + '" data-icon="' + esc(name) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths.map((d) => '<path d="' + esc(d) + '"/>').join('') + '</svg>';
  }

  function hydrateIcons(root) {
    const icons = window.MOMKIN_ICONS || {};
    const paths = icons.paths || {};
    const sw = (icons.stroke && icons.stroke.stroke_width) || 1.8;
    (root || document).querySelectorAll('svg[data-icon]').forEach((svg) => {
      if (svg.dataset.hydrated === '1') return;
      svg.dataset.hydrated = '1';
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', String(sw));
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const name = svg.dataset.icon;
      svg.innerHTML = (paths[name] || []).map((d) => '<path d="' + esc(d) + '"/>').join('');
    });
  }

  function t(key, vars) {
    if (WS_KEYS[key]) return wsName(WS_KEYS[key]);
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

  function updateComposerForView() {
    const input = $('composer-input');
    if (!input) return;
    input.placeholder = state.view === 'code' ? t('code_agent_placeholder') : t('composer_placeholder');
  }

  function applyPrefs() {
    document.documentElement.lang = state.locale;
    document.documentElement.dir = state.locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('momkin_desktop_locale', state.locale);
    localStorage.setItem('momkin_desktop_theme', state.theme);
    hydrateIcons(document);
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });
    $('lang-toggle').textContent = state.locale === 'ar' ? 'EN' : 'AR';
    $('theme-toggle').title = t('cmd_theme');
    $('folder-path-input').placeholder = t('folder_placeholder');
    updateComposerForView();
    const ci = $('composer-input');
    if (ci) autoGrow(ci);
    document.querySelectorAll('.nav-row').forEach((row) => {
      const key = row.dataset.nav === 'code' ? 'nav_code' : row.dataset.nav === 'tools' ? 'nav_tools' : 'nav_assistant';
      row.title = t(key);
    });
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
    renderComposerChips();
    renderModeChip();
    renderModeMenu();
    setPlusMenu(state.plusOpen);
    if (state.slashOpen) renderSlash();
    relocalizeTurns();
    refreshPendingCards();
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
    state.pending.clear();
    state.chips = [];
    state.slashOpen = false;
    closeSlash();
    renderComposerChips();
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
    updateComposerForView();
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

  function previewKindShort(tab) {
    if (!tab) return '';
    if (tab.kind === 'image') return 'IMG';
    return String(tab.ext || 'txt').toUpperCase().slice(0, 4);
  }

  function renderPreviewMeta(tab) {
    const host = $('preview-meta');
    if (!host) return;
    host.innerHTML = '';
    if (!tab) return;
    const kind = document.createElement('span');
    kind.className = 'badge';
    kind.dataset.testid = 'preview-kind';
    kind.textContent = tab.kind === 'image' ? t('preview_kind_image') : (String(tab.ext || t('preview_kind_text')).toUpperCase());
    host.appendChild(kind);
    if (tab.bytes) {
      const bytes = document.createElement('span');
      bytes.dataset.testid = 'preview-bytes';
      bytes.textContent = t('preview_bytes', { bytes: tab.bytes });
      host.appendChild(bytes);
    }
    if (tab.kind !== 'image' && tab.content != null) {
      const lines = String(tab.content || '').split(/\r?\n/).length;
      const count = document.createElement('span');
      count.dataset.testid = 'preview-lines';
      count.textContent = t('preview_lines', { count: lines });
      host.appendChild(count);
    }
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
      const kind = document.createElement('span');
      kind.className = 'pt-kind';
      kind.dataset.testid = 'preview-tab-kind';
      kind.textContent = previewKindShort(tab);
      const label = document.createElement('span');
      label.className = 'pt-name';
      label.textContent = tab.name;
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'pt-close';
      close.textContent = '×';
      close.setAttribute('aria-label', t('preview_close', { name: tab.name }));
      close.dataset.testid = 'preview-tab-close';
      close.addEventListener('click', (e) => { e.stopPropagation(); closePreviewTab(tab.path); });
      wrap.addEventListener('click', () => { state.activePath = tab.path; renderPreview(); });
      wrap.append(kind, label, close);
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
      renderPreviewMeta(null);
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
    renderPreviewMeta(tab);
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
  function modeLabel(mode) {
    return t(mode === 'smart' ? 'mode_smart' : 'mode_project');
  }

  function renderModeChip() {
    const chip = $('composer-mode-chip');
    const label = $('composer-mode-chip-label');
    const icon = $('composer-mode-chip-icon');
    if (!chip || !label || !icon) return;
    label.textContent = t('mode_chip_label', {
      mode: modeLabel(state.mode),
      engine: t('engine_local'),
    });
    chip.title = t('mode_chip_title');
    chip.dataset.mode = state.mode;
    chip.dataset.engine = 'local';
    chip.dataset.modelTurns = 'web_only';
    delete chip.dataset.effort;
    const iconName = state.mode === 'smart' ? 'IconRoute' : 'IconShield';
    if (icon.dataset.icon !== iconName || !icon.innerHTML.trim()) {
      icon.innerHTML = iconSvg(iconName);
      icon.dataset.icon = iconName;
      icon.classList.remove('pop');
      void icon.offsetWidth;
      icon.classList.add('pop');
    }
    const swarm = $('composer-swarm-btn');
    if (swarm) {
      swarm.disabled = true;
      swarm.setAttribute('aria-pressed', 'false');
      swarm.title = t('swarm_unavailable');
      swarm.dataset.available = 'false';
    }
  }

  function updateModeButtons() {
    for (const mode of ['project', 'smart']) {
      const btn = $('mode-' + mode);
      if (btn) {
        btn.classList.toggle('active', state.mode === mode);
        btn.setAttribute('aria-checked', state.mode === mode ? 'true' : 'false');
      }
    }
    renderModeChip();
  }

  function renderModeMenu() {
    const menu = $('mode-menu');
    const chip = $('composer-mode-chip');
    if (!menu) return;
    const open = Boolean(state.modeMenuOpen);
    menu.classList.toggle('hidden', !open);
    menu.dataset.open = open ? 'true' : 'false';
    if (chip) chip.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open) return;
    menu.innerHTML = '';
    menu.setAttribute('aria-label', t('mode_chip_title'));

    const head = document.createElement('div');
    head.className = 'mode-menu-head';
    const title = document.createElement('strong');
    title.textContent = t('mode_chip_title');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'icon-btn';
    close.dataset.testid = 'composer-mode-close';
    close.setAttribute('aria-label', t('close_label'));
    close.innerHTML = iconSvg('IconX');
    close.addEventListener('click', () => setModeMenu(false));
    head.append(title, close);
    menu.appendChild(head);

    const section = (id, titleKey, guideKey) => {
      const sec = document.createElement('section');
      sec.className = 'mode-menu-section';
      sec.dataset.testid = 'composer-menu-section-' + id;
      const h = document.createElement('h3');
      h.textContent = t(titleKey);
      const g = document.createElement('p');
      g.className = 'mode-menu-guide';
      g.textContent = t(guideKey);
      const choices = document.createElement('div');
      choices.className = 'mode-menu-choices';
      choices.setAttribute('role', 'radiogroup');
      choices.dataset.testid = 'composer-menu-group-' + id;
      sec.append(h, g, choices);
      menu.appendChild(sec);
      return choices;
    };

    const modeChoices = section('mode', 'mode_label', state.mode === 'smart' ? 'mode_smart_guide' : 'mode_project_guide');
    for (const mode of ['project', 'smart']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mode-choice';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', state.mode === mode ? 'true' : 'false');
      btn.dataset.testid = 'mode-' + mode;
      btn.dataset.mode = mode;
      btn.innerHTML = iconSvg(mode === 'smart' ? 'IconRoute' : 'IconShield') + '<span></span>';
      btn.querySelector('span').textContent = modeLabel(mode);
      btn.addEventListener('click', () => setMode(mode));
      modeChoices.appendChild(btn);
    }

    // OC_11307 P0.2 - no fake tier/effort controls. The desktop shell cannot
    // run model turns; say so plainly and offer the real door to the web app.
    const modelSec = document.createElement('section');
    modelSec.className = 'mode-menu-section';
    modelSec.dataset.testid = 'composer-menu-section-model';
    const modelTitle = document.createElement('h3');
    modelTitle.textContent = t('model_scope_label');
    const modelGuide = document.createElement('p');
    modelGuide.className = 'mode-menu-guide';
    modelGuide.dataset.testid = 'model-scope-note';
    modelGuide.textContent = t('model_scope_guide');
    const modelChoices = document.createElement('div');
    modelChoices.className = 'mode-menu-choices';
    const openWeb = document.createElement('button');
    openWeb.type = 'button';
    openWeb.className = 'mode-choice';
    openWeb.dataset.testid = 'open-web-models';
    openWeb.innerHTML = iconSvg('IconExternalLink') + '<span></span>';
    openWeb.querySelector('span').textContent = t('open_web_models');
    openWeb.addEventListener('click', () => {
      invoke('open_external_url', { url: 'https://momkin.ly/app' }).catch(() => {});
    });
    modelChoices.appendChild(openWeb);
    modelSec.append(modelTitle, modelGuide, modelChoices);
    menu.appendChild(modelSec);
    hydrateIcons(menu);
  }

  function setModeMenu(open) {
    state.modeMenuOpen = Boolean(open);
    if (state.modeMenuOpen) {
      setPlusMenu(false);
      closeSlash();
    }
    renderModeMenu();
  }

  function setPlusMenu(open) {
    state.plusOpen = Boolean(open);
    const menu = $('composer-plus-menu');
    const btn = $('composer-plus-btn');
    if (menu) menu.classList.toggle('hidden', !state.plusOpen);
    if (menu) menu.dataset.open = state.plusOpen ? 'true' : 'false';
    if (btn) btn.setAttribute('aria-expanded', state.plusOpen ? 'true' : 'false');
    if (btn) btn.title = t('composer_plus');
  }

  function startVoiceInput() {
    const input = $('composer-input');
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const unavailable = () => {
      if (state.view === 'code') setStatus('write-status', t('mic_unavailable'), false);
      else if (state.folder) pushMessage('note', t('mic_unavailable'));
      else setStatus('write-status', t('mic_unavailable'), false);
      if (input) input.focus();
    };
    if (!Recognition) { unavailable(); return; }
    try {
      const rec = new Recognition();
      rec.lang = state.locale === 'ar' ? 'ar-LY' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const parts = [];
        for (let i = 0; i < ev.results.length; i += 1) parts.push(ev.results[i][0].transcript);
        const text = parts.join(' ').trim();
        if (text && input) {
          input.value = (input.value ? input.value + ' ' : '') + text;
          autoGrow(input);
          input.focus();
        }
      };
      rec.onerror = unavailable;
      rec.start();
    } catch (_) {
      unavailable();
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
    renderModeMenu();
  }

  function localizedPermissionReason(row, meta) {
    if (row.kind === 'read_outside') return t('perm_reason_read_outside', { path: row.target });
    if (row.kind === 'write_outside') return t('perm_reason_write_outside', { path: row.target });
    if (row.kind === 'execute') return t('perm_reason_execute', { path: row.target });
    if (row.kind === 'install') {
      const name = (meta && meta.action && (meta.action.toolName || meta.action.target)) || row.target;
      return t('perm_reason_install', { name });
    }
    return row.reason || t('perm_reason_generic');
  }

  function renderPermissions() {
    const logHost = $('perm-log');
    if (!logHost) return;
    logHost.innerHTML = '';
    const log = (state.perm && state.perm.log) || [];
    if (!log.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-line';
      empty.textContent = t('log_empty');
      logHost.appendChild(empty);
      return;
    }
    for (const item of log.slice().reverse()) {
      const row = document.createElement('div');
      row.className = 'log-row';
      row.dataset.testid = 'perm-log-row';
      row.dataset.outcome = item.outcome;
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

  // ── Local in-turn agent (Developer workspace) ───────────────────────────
  function stripQuotes(value) {
    return String(value || '').trim().replace(/^[\s"'`“”«»]+|[\s"'`“”«»]+$/g, '').trim();
  }

  function parseLocalIntent(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;
    let m;
    if ((m = raw.match(/^(?:read|open|اقرأ|افتح)\s+([\s\S]+)$/i))) return { kind: 'read', target: stripQuotes(m[1]) };
    if ((m = raw.match(/^(?:run|exec|execute|شغّل|شغل|نفّذ)\s+([\s\S]+)$/i))) return { kind: 'execute', target: stripQuotes(m[1]) };
    return null;
  }

  function toolIconFor(kind) {
    if (kind === 'read') return 'IconFileText';
    if (kind === 'list') return 'IconList';
    if (kind === 'execute') return 'IconBolt';
    if (kind === 'install') return 'IconDownload';
    if (kind === 'skill') return 'IconFeather';
    return 'IconCircle';
  }

  function statusKey(status) {
    if (status === 'running') return 'tool_status_running';
    if (status === 'pending') return 'tool_status_pending';
    if (status === 'done') return 'tool_status_done';
    if (status === 'denied') return 'tool_status_denied';
    return 'tool_status_error';
  }

  function setAnswerText(turn, text) {
    const p = document.createElement('p');
    p.className = 'turn-answer-text';
    p.dataset.testid = 'turn-answer-text';
    p.textContent = text;
    turn.ui.answer.appendChild(p);
    return p;
  }

  function setAnswerPre(turn, text, ltr) {
    const pre = document.createElement('pre');
    pre.className = 'result-pre' + (ltr ? '' : ' auto');
    pre.dataset.testid = 'turn-result-pre';
    if (!ltr) pre.setAttribute('dir', 'auto');
    pre.textContent = text;
    turn.ui.answer.appendChild(pre);
    return pre;
  }

  function summaryForRows(rows) {
    const counts = { read: 0, list: 0, execute: 0, install: 0, skill: 0 };
    for (const item of rows) {
      if (item.el.dataset.status === 'denied') continue;
      if (counts[item.kind] !== undefined) counts[item.kind] += 1;
    }
    const parts = [];
    if (counts.read) parts.push(t('act_read', { count: counts.read }));
    if (counts.list) parts.push(t('act_list'));
    if (counts.execute) parts.push(t('act_execute', { count: counts.execute }));
    if (counts.install) parts.push(t('act_install'));
    if (counts.skill) parts.push(t('act_skill'));
    return parts.join(' · ') || t('activity_done');
  }

  function updateActivity(turn) {
    if (!turn || !turn.ui) return;
    const rows = turn.ui.rows;
    const statuses = rows.map((r) => r.el.dataset.status);
    const pending = statuses.includes('pending');
    const running = statuses.includes('running');
    const failed = statuses.includes('error');
    let label;
    if (running) label = t('activity_working');
    else if (pending) label = t('activity_working') + ' · ' + t('activity_needs_you');
    else label = summaryForRows(rows);
    turn.ui.title.textContent = label;
    turn.ui.meta.textContent = rows.length > 1 ? t('activity_steps', { count: rows.length }) : '';
    const openLabel = turn.ui.open ? t('activity_hide') : t('activity_show');
    turn.ui.trigger.setAttribute('aria-label', label + ' · ' + openLabel);
    if (pending || running || failed) {
      setActivityOpen(turn, true);
    } else if (turn.ui.manual === null) {
      setActivityOpen(turn, false);
    }
  }

  function relocalizeTurns() {
    for (const turn of state.turns || []) {
      if (!turn || !turn.ui) continue;
      for (const item of turn.ui.rows) {
        const titleEl = item.main.querySelector('.tool-title');
        if (titleEl) titleEl.textContent = t(item.titleKey);
        setToolRow(turn, item, item.el.dataset.status, undefined);
      }
      updateActivity(turn);
    }
  }

  function setActivityOpen(turn, open, manual) {
    if (!turn || !turn.ui) return;
    if (manual !== undefined) turn.ui.manual = manual;
    turn.ui.open = Boolean(open);
    turn.ui.group.dataset.open = turn.ui.open ? 'true' : 'false';
    turn.ui.trigger.setAttribute('aria-expanded', turn.ui.open ? 'true' : 'false');
  }

  function addToolRow(turn, opts) {
    const row = document.createElement('div');
    row.className = 'tool-row';
    row.dataset.testid = 'tool-row';
    row.dataset.kind = opts.kind;
    row.dataset.status = opts.status || 'running';
    row.dataset.toolTarget = opts.target || '';
    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'tool-row-main';
    main.dataset.testid = 'tool-row-main';
    main.setAttribute('aria-expanded', 'false');
    main.innerHTML =
      iconSvg(toolIconFor(opts.kind)) +
      '<span class="tool-title" data-testid="tool-title"></span>' +
      '<span class="tool-target" data-testid="tool-target" dir="ltr"></span>' +
      '<span class="badge tool-status" data-testid="tool-status"></span>' +
      iconSvg('IconChevronDown', 'tool-chev');
    main.querySelector('.tool-title').textContent = t(opts.titleKey);
    main.querySelector('.tool-target').textContent = opts.target || '';
    const detail = document.createElement('div');
    detail.className = 'tool-detail hidden';
    detail.dataset.testid = 'tool-detail';
    if (opts.detail) detail.textContent = opts.detail;
    main.addEventListener('click', () => {
      const open = detail.classList.toggle('hidden') === false;
      main.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    row.append(main, detail);
    turn.ui.toolList.appendChild(row);
    const item = { el: row, main, detail, kind: opts.kind, titleKey: opts.titleKey, target: opts.target || '' };
    turn.ui.rows.push(item);
    setToolRow(turn, item, opts.status || 'running', opts.detail || '');
    return item;
  }

  function setToolRow(turn, item, status, detail) {
    item.el.dataset.status = status;
    const badge = item.main.querySelector('.tool-status');
    badge.textContent = t(statusKey(status));
    if (detail !== undefined) item.detail.textContent = detail;
    const title = t(item.titleKey);
    item.main.setAttribute('aria-label', title + ' ' + (item.target || '') + ' — ' + t(statusKey(status)));
    updateActivity(turn);
  }

  function updateToolTarget(item, target) {
    if (!item || !target) return;
    item.target = target;
    item.el.dataset.toolTarget = target;
    const el = item.main.querySelector('.tool-target');
    if (el) el.textContent = target;
  }

  function createAgentTurn(userText, chips) {
    const host = $('thread-code');
    host.hidden = false;
    const turnId = 'turn-' + (++state.turnSeq);
    const root = document.createElement('div');
    root.className = 'turn';
    root.dataset.testid = 'agent-turn';
    root.dataset.turnId = turnId;

    const user = document.createElement('div');
    user.className = 'bubble user';
    user.dataset.testid = 'agent-user-bubble';
    const chipNames = (chips || []).map((c) => c.name).join(' · ');
    user.textContent = [userText, chipNames].filter(Boolean).join(' · ');
    root.appendChild(user);

    const block = document.createElement('div');
    block.className = 'agent-block';
    block.dataset.testid = 'agent-turn-block';
    block.innerHTML =
      '<div class="activity-group" data-testid="activity-group" data-open="true">' +
        '<button type="button" class="activity-trigger" data-testid="activity-trigger" aria-expanded="true" aria-label="">' +
          iconSvg('IconChevronDown', 'activity-chev') +
          '<span class="activity-title" data-testid="activity-title"></span>' +
          '<span class="activity-meta" data-testid="activity-meta"></span>' +
        '</button>' +
        '<div class="activity-content" data-testid="activity-content">' +
          '<div class="activity-content-inner"><div class="tool-list" data-testid="tool-list"></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="turn-answer" data-testid="turn-answer"></div>' +
      '<div class="turn-ask" data-testid="turn-ask"></div>';
    root.appendChild(block);
    host.appendChild(root);

    const ui = {
      root,
      block,
      group: block.querySelector('[data-testid="activity-group"]'),
      trigger: block.querySelector('[data-testid="activity-trigger"]'),
      title: block.querySelector('[data-testid="activity-title"]'),
      meta: block.querySelector('[data-testid="activity-meta"]'),
      toolList: block.querySelector('[data-testid="tool-list"]'),
      answer: block.querySelector('[data-testid="turn-answer"]'),
      ask: block.querySelector('[data-testid="turn-ask"]'),
      rows: [],
      open: true,
      manual: null,
    };
    hydrateIcons(block);
    const turn = { id: turnId, ui };
    state.turns.push(turn);
    ui.trigger.addEventListener('click', () => {
      setActivityOpen(turn, !ui.open, true);
      updateActivity(turn);
    });
    setActivityOpen(turn, true);
    updateActivity(turn);
    root.scrollIntoView({ block: 'end' });
    return turn;
  }

  function answerText(turn, text) {
    return setAnswerText(turn, text);
  }

  function fillPermissionCard(card, row, meta) {
    card.innerHTML = '';
    card.dataset.permissionId = row.id;
    const head = document.createElement('div');
    head.className = 'perm-head';
    head.innerHTML = iconSvg('IconShield') + '<strong></strong>' +
      (row.mode ? '<span class="badge">' + esc(t(row.mode === 'smart' ? 'smart_mode' : 'project_mode')) + '</span>' : '') +
      (row.risk_class ? '<span class="badge warn">' + esc(t('perm_risk')) + ': ' + esc(row.risk_class) + '</span>' : '');
    head.querySelector('strong').textContent = t('perm_needed');
    const reason = document.createElement('p');
    reason.className = 'perm-reason';
    reason.textContent = localizedPermissionReason(row, meta);
    const target = document.createElement('div');
    target.className = 'perm-target';
    target.dataset.testid = 'permission-target';
    target.dir = 'ltr';
    target.textContent = row.target;
    const actions = document.createElement('div');
    actions.className = 'perm-actions';
    const allowOnce = document.createElement('button');
    allowOnce.type = 'button';
    allowOnce.className = 'btn small primary';
    allowOnce.dataset.testid = 'permission-allow-once';
    allowOnce.textContent = t('allow_once');
    allowOnce.addEventListener('click', () => respondTurnPermission(row.id, true, false));
    actions.appendChild(allowOnce);
    if (row.rememberable && meta && meta.action && meta.action.kind !== 'install') {
      const allowSession = document.createElement('button');
      allowSession.type = 'button';
      allowSession.className = 'btn small';
      allowSession.dataset.testid = 'permission-allow-session';
      allowSession.textContent = t('allow_session');
      allowSession.addEventListener('click', () => respondTurnPermission(row.id, true, true));
      actions.appendChild(allowSession);
    }
    const deny = document.createElement('button');
    deny.type = 'button';
    deny.className = 'btn small';
    deny.dataset.testid = 'permission-deny';
    deny.textContent = t('deny');
    deny.addEventListener('click', () => respondTurnPermission(row.id, false, false));
    actions.appendChild(deny);
    card.append(head, reason, target, actions);
  }

  function showInlinePermission(turn, row, meta) {
    turn.ui.ask.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'inline-perm';
    card.dataset.testid = 'turn-permission-card';
    card.dataset.status = 'pending';
    turn.ui.ask.appendChild(card);
    fillPermissionCard(card, row, meta);
  }

  function resolvePermissionCard(card, status, labelKey) {
    if (!card) return;
    card.dataset.status = status;
    const actions = card.querySelector('.perm-actions');
    if (actions) actions.remove();
    const head = card.querySelector('.perm-head');
    if (head && !head.querySelector('[data-testid="permission-result"]')) {
      const badge = document.createElement('span');
      badge.className = 'badge ' + (status === 'approved' ? 'ok' : 'err');
      badge.dataset.testid = 'permission-result';
      badge.textContent = t(labelKey);
      head.appendChild(badge);
    }
  }

  function refreshPendingCards() {
    document.querySelectorAll('[data-testid="turn-permission-card"][data-status="pending"]').forEach((card) => {
      const id = card.dataset.permissionId;
      const rec = state.pending.get(id);
      if (!rec) return;
      const live = ((state.perm && state.perm.pending) || []).find((row) => row.id === id);
      if (live) rec.perm = live;
      const wasBusy = card.dataset.busy === '1';
      fillPermissionCard(card, rec.perm || rec.row, rec);
      if (wasBusy) {
        card.dataset.busy = '1';
        card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      }
    });
  }

  async function invokeTurnAction(action) {
    if (action.kind === 'read') return invoke('workspace_read_external', { path: action.target });
    if (action.kind === 'execute') return invoke('run_command', { command: action.target });
    if (action.kind === 'install') return invoke('install_tool', { toolId: action.toolId });
    throw new Error('unknown action');
  }

  async function runTurnAction(turn, action, existingRow) {
    const row = existingRow || addToolRow(turn, {
      kind: action.kind, titleKey: action.titleKey, target: action.target, status: 'running',
    });
    setToolRow(turn, row, 'running', t('turn_running'));
    try {
      const res = await invokeTurnAction(action);
      await handleTurnResult(turn, action, row, res);
    } catch (e) {
      setToolRow(turn, row, 'error', String(e));
      answerText(turn, t('turn_error', { error: String(e) }));
      updateActivity(turn);
    }
  }

  async function handleTurnResult(turn, action, row, res) {
    if (res && res.status === 'pending' && res.permission) {
      const perm = res.permission;
      if (action.kind === 'install' && perm.target) {
        action.target = perm.target;
        updateToolTarget(row, perm.target);
      }
      setToolRow(turn, row, 'pending', perm.reason || '');
      state.pending.set(perm.id, { turn, action, row, perm });
      showInlinePermission(turn, perm, state.pending.get(perm.id));
      await refreshPerms();
      updateActivity(turn);
      return;
    }
    if (res && res.status === 'done') {
      if (action.kind === 'install') updateToolTarget(row, action.target);
      setToolRow(turn, row, 'done', action.kind === 'read' ? t('turn_read_result', { path: res.path || action.target }) : t('tool_status_done'));
      row.main.querySelector('.tool-status').textContent = t('tool_status_done');
      if (action.kind === 'read') {
        answerText(turn, t('turn_read_result', { path: res.path || action.target }));
        setAnswerPre(turn, String(res.content || ''), false);
      } else if (action.kind === 'execute') {
        answerText(turn, t('command_ok', { code: res.exit_code }));
        setAnswerPre(turn, String(res.output || ''), true);
      } else if (action.kind === 'install') {
        answerText(turn, res.message || t('tool_install_note', { name: action.toolName || action.target }));
        if (res.output !== undefined) setAnswerPre(turn, String(res.output || ''), true);
      }
    } else if (res && res.status === 'refused') {
      setToolRow(turn, row, 'error', String(res.message || res.status));
      answerText(turn, String(res.message || res.status));
    } else {
      const message = res && (res.message || res.status) ? String(res.message || res.status) : String(res);
      setToolRow(turn, row, 'error', message);
      answerText(turn, t('turn_error', { error: message }));
    }
    await refreshPerms();
    updateActivity(turn);
  }

  async function continueAfterDenial(turn, action, row) {
    if (action.kind === 'read') answerText(turn, t('turn_denied_read', { path: action.target }));
    else if (action.kind === 'execute') answerText(turn, t('turn_denied_command'));
    else if (action.kind === 'install') answerText(turn, t('turn_denied_install', { command: action.target }));
    else answerText(turn, t('turn_denied_read', { path: action.target }));
    setToolRow(turn, row, 'denied', t('permission_denied_result'));
    const root = state.folder && state.folder.root;
    const altRow = addToolRow(turn, {
      kind: 'list', titleKey: 'row_list', target: root || t('folder_none'), status: 'running',
    });
    try {
      if (!root) {
        setToolRow(turn, altRow, 'error', t('turn_denied_alt_none'));
        answerText(turn, t('turn_denied_alt_none'));
      } else {
        const entries = await invoke('workspace_list', {});
        const list = Array.isArray(entries) ? entries : [];
        setToolRow(turn, altRow, 'done', t('turn_alt_step'));
        if (!list.length) {
          answerText(turn, t('turn_denied_alt_empty'));
        } else {
          const names = list.slice(0, 8).map((entry) => entry.name + (entry.is_dir ? '/' : ''));
          answerText(turn, t('turn_denied_alt_files', {
            count: list.length,
            names: names.join(', ') + (list.length > 8 ? '…' : ''),
          }));
        }
      }
    } catch (e) {
      setToolRow(turn, altRow, 'error', String(e));
      answerText(turn, t('turn_denied_alt_none'));
    }
    updateActivity(turn);
    await refreshPerms();
  }

  async function respondTurnPermission(id, allow, remember) {
    const rec = state.pending.get(id);
    if (!rec || rec.responding) return;
    rec.responding = true;
    const card = rec.turn.ui.ask.querySelector('[data-testid="turn-permission-card"][data-permission-id="' + id + '"]');
    if (card) {
      card.dataset.busy = '1';
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    }
    try {
      const snap = await invoke('permission_respond', { id, allow, remember });
      state.perm = snap;
      state.pending.delete(id);
      if (card) {
        resolvePermissionCard(
          card,
          allow ? 'approved' : 'denied',
          !allow ? 'permission_denied_result' : (remember ? 'permission_approved_session' : 'permission_approved_once'),
        );
      }
      renderPermissions();
      if (allow) {
        setToolRow(rec.turn, rec.row, 'running', t('turn_running'));
        await runTurnAction(rec.turn, rec.action, rec.row);
      } else {
        await continueAfterDenial(rec.turn, rec.action, rec.row);
      }
    } catch (e) {
      rec.responding = false;
      if (card) {
        card.dataset.busy = '';
        card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      }
      answerText(rec.turn, t('turn_error', { error: String(e) }));
      updateActivity(rec.turn);
    }
  }

  async function handleCodeSubmit(text) {
    const chips = state.chips.slice();
    const turn = createAgentTurn(text, chips);
    clearComposerChips();
    const skillChip = chips.find((c) => c.kind === 'skill');
    const toolChip = chips.find((c) => c.kind === 'tool');
    if (toolChip) {
      answerText(turn, t('agent_tool_ask', { name: toolChip.name }));
      const action = {
        kind: 'install', titleKey: 'row_install', target: toolChip.name,
        toolId: toolChip.id, toolName: toolChip.name,
      };
      const row = addToolRow(turn, { kind: 'install', titleKey: 'row_install', target: toolChip.name, status: 'running' });
      await runTurnAction(turn, action, row);
      return;
    }
    const intent = parseLocalIntent(text);
    if (skillChip && !intent) {
      addToolRow(turn, {
        kind: 'skill', titleKey: 'row_skill', target: skillChip.name,
        status: 'done', detail: skillChip.does || '',
      });
      answerText(turn, t('agent_chip_skill', { name: skillChip.name, does: skillChip.does || '' }));
      answerText(turn, t('agent_skill_note'));
      updateActivity(turn);
      return;
    }
    if (!intent) {
      turn.ui.group.classList.add('hidden');
      answerText(turn, t('agent_local_help', { name: wsName('chat') }));
      return;
    }
    if (!intent.target) {
      turn.ui.group.classList.add('hidden');
      answerText(turn, t(intent.kind === 'read' ? 'turn_need_path' : 'turn_need_command'));
      return;
    }
    const action = {
      kind: intent.kind,
      titleKey: intent.kind === 'read' ? 'row_read' : 'row_execute',
      target: intent.target,
    };
    const row = addToolRow(turn, { kind: action.kind, titleKey: action.titleKey, target: action.target, status: 'running' });
    await runTurnAction(turn, action, row);
  }

  // ── Catalogue (inside the ONE Tools area) + composer / skills ───────────
  async function loadCatalogue() {
    if (state.catalogue) return;
    try {
      state.catalogue = await invoke('catalogue_list');
      renderCatalogue();
      if (state.slashOpen) renderSlash();
    } catch (e) {
      const host = $('catalogue-list');
      if (host) host.textContent = String(e);
    }
  }

  function addComposerChip(kind, item) {
    const key = kind + ':' + item.id;
    if (state.chips.some((c) => c.key === key)) return;
    state.chips.push({
      key, kind, id: item.id, name: item.name,
      does: item.does || '', category: item.category || '',
    });
    renderComposerChips();
  }

  function clearComposerChips() {
    state.chips = [];
    renderComposerChips();
  }

  function removeComposerChip(key) {
    state.chips = state.chips.filter((c) => c.key !== key);
    renderComposerChips();
  }

  function renderComposerChips() {
    const host = $('composer-chips');
    if (!host) return;
    host.innerHTML = '';
    host.classList.toggle('hidden', state.chips.length === 0);
    for (const chip of state.chips) {
      const el = document.createElement('span');
      el.className = 'directive-chip';
      el.dataset.testid = 'composer-chip-' + chip.kind + '-' + chip.id;
      el.dataset.kind = chip.kind;
      el.innerHTML = iconSvg(chip.kind === 'skill' ? 'IconFeather' : 'IconBolt') + '<span></span>';
      el.querySelector('span').textContent = chip.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.testid = 'composer-chip-remove';
      remove.setAttribute('aria-label', t('chip_remove', { name: chip.name }));
      remove.textContent = '×';
      remove.addEventListener('click', () => removeComposerChip(chip.key));
      el.appendChild(remove);
      host.appendChild(el);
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
      if (!needle || hay.includes(needle)) rows.push({ kind: 'tool', id: tool.id, name: tool.name, meta: tool.category + ' · ' + tool.risk_class, does: tool.does, item: tool });
    }
    for (const skill of state.catalogue.skills || []) {
      const hay = [skill.name, skill.category, skill.does, skill.how, (skill.keywords || []).join(' ')].join(' ').toLowerCase();
      if (!needle || hay.includes(needle)) rows.push({ kind: 'skill', id: skill.id, name: skill.name, meta: 'skill · built-in', does: skill.does, item: skill });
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
      const top = document.createElement('div');
      top.className = 'folder-line';
      const name = document.createElement('strong');
      name.textContent = row.name;
      const meta = document.createElement('span');
      meta.className = 'muted';
      meta.style.marginInlineStart = 'auto';
      meta.textContent = row.meta;
      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'btn small';
      use.dataset.testid = 'cat-use-' + row.id;
      use.textContent = t('slash_use');
      use.addEventListener('click', () => {
        addComposerChip(row.kind, row.item);
        const input = $('composer-input');
        if (input) input.focus();
      });
      top.append(name, meta, use);
      const does = document.createElement('span');
      does.textContent = row.does;
      card.append(top, does);
      host.appendChild(card);
    }
  }

  function closeSlash() {
    state.slashOpen = false;
    const pop = $('slash-popover');
    if (pop) pop.classList.add('hidden');
  }

  function slashQuery() {
    const input = $('composer-input');
    const v = String(input && input.value || '');
    if (v.startsWith('/')) return v.slice(1).split(/\s/)[0].toLowerCase();
    return '';
  }

  function slashMatches(query) {
    const cat = state.catalogue || { skills: [], tools: [] };
    const out = [];
    const hay = (item) => [item.name, item.id, item.category, item.does, (item.keywords || []).join(' ')].join(' ').toLowerCase();
    for (const item of cat.skills || []) {
      if (!query || hay(item).includes(query)) out.push({ kind: 'skill', item });
    }
    for (const item of cat.tools || []) {
      if (!query || hay(item).includes(query)) out.push({ kind: 'tool', item });
    }
    return out;
  }

  function renderSlash() {
    const pop = $('slash-popover');
    if (!pop || !state.slashOpen) return;
    pop.classList.remove('hidden');
    const query = slashQuery();
    const items = slashMatches(query);
    state.slashItems = items;
    if (state.slashIndex >= items.length) state.slashIndex = items.length ? items.length - 1 : 0;
    if (state.slashIndex < 0) state.slashIndex = 0;
    pop.innerHTML = '';
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-line';
      empty.dataset.testid = 'slash-empty';
      empty.textContent = t('slash_empty');
      pop.appendChild(empty);
      return;
    }
    let lastKind = null;
    items.forEach((entry, index) => {
      if (entry.kind !== lastKind) {
        lastKind = entry.kind;
        const label = document.createElement('div');
        label.className = 'slash-group-label';
        label.textContent = entry.kind === 'skill' ? t('slash_skills') : t('slash_tools');
        label.dataset.testid = 'slash-group-' + entry.kind;
        pop.appendChild(label);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slash-item';
      btn.role = 'option';
      btn.id = 'slash-opt-' + index;
      btn.dataset.testid = 'slash-item-' + entry.item.id;
      btn.dataset.kind = entry.kind;
      btn.setAttribute('aria-selected', index === state.slashIndex ? 'true' : 'false');
      btn.innerHTML =
        iconSvg(entry.kind === 'skill' ? 'IconFeather' : 'IconBolt') +
        '<span class="slash-name"></span>' +
        '<span class="slash-desc"></span>' +
        (entry.kind === 'tool' ? '<span class="badge">' + esc(t('slash_tool_install')) + '</span>' : '');
      btn.querySelector('.slash-name').textContent = entry.item.name;
      btn.querySelector('.slash-desc').textContent = entry.item.does || entry.item.category || '';
      btn.addEventListener('click', () => selectSlashItem(index));
      btn.addEventListener('mouseenter', () => { state.slashIndex = index; markSlashSelected(); });
      pop.appendChild(btn);
    });
    const selected = pop.querySelector('[aria-selected="true"]');
    if (selected && selected.scrollIntoView) selected.scrollIntoView({ block: 'nearest' });
  }

  function markSlashSelected() {
    const pop = $('slash-popover');
    if (!pop) return;
    pop.querySelectorAll('.slash-item').forEach((btn, index) => {
      btn.setAttribute('aria-selected', index === state.slashIndex ? 'true' : 'false');
    });
  }

  function openSlash() {
    state.slashOpen = true;
    state.slashIndex = 0;
    const pop = $('slash-popover');
    if (pop) pop.classList.remove('hidden');
    loadCatalogue().then(() => { if (state.slashOpen) renderSlash(); });
    renderSlash();
  }

  function selectSlashItem(index) {
    const entry = state.slashItems[index];
    if (!entry) return;
    addComposerChip(entry.kind, entry.item);
    const input = $('composer-input');
    if (input && input.value.startsWith('/')) input.value = '';
    closeSlash();
    if (input) input.focus();
  }

  // ── Palette, composer, prefs ────────────────────────────────────────────
  // ── Palette, composer, prefs ────────────────────────────────────────────
  const COMMANDS = [
    { id: 'assistant', ws: 'chat', run: () => showView('assistant') },
    { id: 'code', ws: 'code', run: () => showView('code') },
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
    const items = [];
    for (const cmd of COMMANDS) {
      const label = cmd.ws ? t('cmd_go', { name: wsName(cmd.ws) }) : t(cmd.key);
      if (needle && !label.toLowerCase().includes(needle) && !cmd.id.includes(needle)) continue;
      items.push({ kind: 'command', id: cmd.id, label, run: cmd.run });
    }
    for (const entry of state.files || []) {
      if (entry.is_dir) continue;
      const label = entry.name || entry.path;
      if (needle && !String(entry.path || '').toLowerCase().includes(needle) && !label.toLowerCase().includes(needle)) continue;
      items.push({ kind: 'file', id: entry.path, label: label + ' — ' + entry.path, run: () => openPreview(entry.path) });
    }
    state.paletteItems = items;
    if (state.paletteIndex >= items.length) state.paletteIndex = items.length ? items.length - 1 : 0;
    if (state.paletteIndex < 0) state.paletteIndex = 0;
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-line';
      empty.dataset.testid = 'palette-empty';
      empty.textContent = t('palette_empty');
      host.appendChild(empty);
      return;
    }
    let lastKind = null;
    items.forEach((item, index) => {
      if (item.kind !== lastKind) {
        lastKind = item.kind;
        const label = document.createElement('div');
        label.className = 'palette-group';
        label.textContent = item.kind === 'command' ? t('palette_commands') : t('palette_files');
        host.appendChild(label);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-item';
      btn.dataset.testid = item.kind === 'command' ? 'palette-' + item.id : 'palette-file';
      btn.dataset.kind = item.kind;
      if (item.kind === 'file') btn.dataset.path = item.id;
      btn.setAttribute('aria-selected', index === state.paletteIndex ? 'true' : 'false');
      btn.textContent = item.label;
      btn.addEventListener('click', () => { closePalette(); item.run(); });
      btn.addEventListener('mouseenter', () => { state.paletteIndex = index; markPaletteSelected(); });
      host.appendChild(btn);
    });
    const selected = host.querySelector('[aria-selected="true"]');
    if (selected && selected.scrollIntoView) selected.scrollIntoView({ block: 'nearest' });
  }

  function markPaletteSelected() {
    const host = $('palette-list');
    if (!host) return;
    host.querySelectorAll('.palette-item').forEach((btn, index) => {
      btn.setAttribute('aria-selected', index === state.paletteIndex ? 'true' : 'false');
    });
  }

  function openPalette() {
    const overlay = $('palette-overlay');
    overlay.classList.remove('hidden');
    $('palette-input').value = '';
    state.paletteIndex = 0;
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
    if (!textarea) return;
    const cs = window.getComputedStyle(textarea);
    const lh = parseFloat(cs.lineHeight) || 20;
    const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const maxLines = Number(textarea.dataset.maxLines || 6);
    const maxH = Math.round(lh * maxLines + pad);
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, maxH) + 'px';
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
        setAuthStatus(t('auth_copy_failed'), false);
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
      setPlusMenu(false);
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

    $('catalogue-search').addEventListener('input', renderCatalogue);
    $('composer-mode-chip').addEventListener('click', (e) => {
      e.stopPropagation();
      setModeMenu(!state.modeMenuOpen);
    });
    $('composer-plus-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      setPlusMenu(!state.plusOpen);
    });
    $('composer-mic-btn').addEventListener('click', startVoiceInput);
    $('composer-slash-btn').addEventListener('click', () => {
      setPlusMenu(false);
      if (state.slashOpen) { closeSlash(); $('composer-input').focus(); }
      else openSlash();
    });
    document.addEventListener('pointerdown', (e) => {
      const tgt = e.target;
      if (!(tgt instanceof Node)) return;
      if (state.modeMenuOpen && !$('mode-menu').contains(tgt) && !$('composer-mode-chip').contains(tgt)) setModeMenu(false);
      if (state.plusOpen && !$('composer-plus-menu').contains(tgt) && !$('composer-plus-btn').contains(tgt)) setPlusMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (state.modeMenuOpen) { setModeMenu(false); $('composer-mode-chip').focus(); }
      if (state.plusOpen) { setPlusMenu(false); $('composer-plus-btn').focus(); }
      if (state.slashOpen) { closeSlash(); $('composer-input').focus(); }
    });

    $('composer').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('composer-input');
      const text = input.value.trim();
      const hasChips = state.chips.length > 0;
      if (!text && !hasChips) return;
      closeSlash();
      setModeMenu(false);
      setPlusMenu(false);
      input.value = '';
      autoGrow(input);
      if (state.view === 'code') {
        await handleCodeSubmit(text);
        return;
      }
      const chips = state.chips.slice();
      clearComposerChips();
      const chipNames = chips.map((c) => c.name).join(' · ');
      pushMessage('user', [text, chipNames].filter(Boolean).join(' · '));
      if (chips.length) {
        pushMessage('note', chips.map((c) => (c.kind === 'skill' ? t('agent_chip_skill', { name: c.name, does: c.does || '' }) : c.name)).join(' · '));
      }
      pushMessage('note', t('composer_scope', { name: wsName('chat') }));
    });

    $('composer-input').addEventListener('input', (e) => {
      autoGrow(e.target);
      const val = e.target.value;
      if (val === '/' || (val.startsWith('/') && !/\s/.test(val))) {
        if (!state.slashOpen) openSlash();
        state.slashIndex = 0;
        renderSlash();
      } else if (state.slashOpen && /\s/.test(val)) {
        closeSlash();
      }
    });

    $('composer-input').addEventListener('keydown', (e) => {
      const input = $('composer-input');
      const slashKeys = state.slashOpen && (input.value.startsWith('/') || input.value.trim() === '');
      if (slashKeys) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (state.slashItems.length) state.slashIndex = (state.slashIndex + 1) % state.slashItems.length;
          markSlashSelected();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (state.slashItems.length) state.slashIndex = (state.slashIndex - 1 + state.slashItems.length) % state.slashItems.length;
          markSlashSelected();
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (state.slashItems.length) selectSlashItem(state.slashIndex);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          closeSlash();
          return;
        }
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        $('composer').requestSubmit();
      }
    });

    $('palette-btn').addEventListener('click', openPalette);
    $('palette-input').addEventListener('input', renderPalette);
    $('palette-input').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (state.paletteItems.length) state.paletteIndex = (state.paletteIndex + 1) % state.paletteItems.length;
        markPaletteSelected();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (state.paletteItems.length) state.paletteIndex = (state.paletteIndex - 1 + state.paletteItems.length) % state.paletteItems.length;
        markPaletteSelected();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = state.paletteItems[state.paletteIndex];
        if (item) { closePalette(); item.run(); }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      }
    });
    $('palette-overlay').addEventListener('click', (e) => { if (e.target === $('palette-overlay')) closePalette(); });
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault();
        if ($('palette-overlay').classList.contains('hidden')) openPalette();
        else closePalette();
      } else if (e.key === 'Escape') {
        closePalette();
        if (state.slashOpen) closeSlash();
      }
    });
    document.addEventListener('pointerdown', (e) => {
      if (!state.slashOpen) return;
      if (e.target.closest && (e.target.closest('#slash-popover') || e.target.closest('#composer') || e.target.closest('#composer-slash-btn'))) return;
      closeSlash();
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
    hydrateIcons(document);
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
