// Панель администратора: посты и вопросы. Работает поверх /api/admin/*.
(function () {
  'use strict';

  var main = document.getElementById('main');
  var tabs = document.getElementById('tabs');
  var logoutBtn = document.getElementById('logout');
  var newCount = document.getElementById('new-count');

  var state = { view: 'posts', questionFilter: 'new' };

  /* ---------- Работа с API ---------- */

  async function api(path, options) {
    var response = await fetch(path, Object.assign({
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin'
    }, options || {}));

    var payload = await response.json().catch(function () { return {}; });
    if (response.status === 401) {
      showLogin();
      throw new Error('Сессия истекла. Войдите заново.');
    }
    if (!response.ok || !payload.ok) throw new Error(payload.error || 'Ошибка запроса.');
    return payload;
  }

  function render(templateId) {
    main.textContent = '';
    var tpl = document.getElementById(templateId);
    main.appendChild(tpl.content.cloneNode(true));
  }

  function note(el, message, kind) {
    if (!el) return;
    el.textContent = message || '';
    el.className = 'admin__note' + (kind ? ' is-' + kind : '');
  }

  function formatDate(value) {
    if (!value) return '—';
    return new Date(value).toLocaleString('ru-RU', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function chrome(visible) {
    tabs.hidden = !visible;
    logoutBtn.hidden = !visible;
  }

  /* ---------- Вход ---------- */

  function showLogin() {
    chrome(false);
    render('tpl-login');
    var form = document.getElementById('login-form');
    var noteEl = document.getElementById('login-note');

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var button = form.querySelector('button');
      button.disabled = true;
      note(noteEl, '');
      try {
        await api('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ password: form.password.value })
        });
        await routeAfterLogin();
      } catch (err) {
        note(noteEl, err.message, 'error');
        form.password.value = '';
        form.password.focus();
      } finally {
        button.disabled = false;
      }
    });
  }

  // После входа решаем, куда вести: если таблиц нет, сначала настройка.
  async function routeAfterLogin() {
    try {
      var state = await api('/api/admin/setup');
      if (!state.ready) return showSetup(state);
    } catch (err) {
      // Если и это не отвечает — покажем список, там будет понятная ошибка.
    }
    showPosts();
  }

  /* ---------- Настройка базы ---------- */

  async function showSetup(state) {
    chrome(false);
    render('tpl-setup');

    var titleEl = document.getElementById('setup-title');
    var statusEl = document.getElementById('setup-status');
    var hintEl = document.getElementById('setup-hint');
    var stepsEl = document.getElementById('setup-steps');
    var noteEl = document.getElementById('setup-note');
    var button = document.getElementById('setup-run');
    var recheck = document.getElementById('setup-recheck');

    // Два разных состояния, и подсказка у них разная. Без подключения нажимать
    // нечего: сначала нужно завести базу и передать функциям строку подключения.
    if (state.connected) {
      statusEl.textContent = 'База подключена, но таблиц ещё нет.';
    } else {
      titleEl.textContent = 'Сначала подключим базу данных';
      statusEl.textContent = state.error || 'База недоступна.';
      hintEl.hidden = true;
      stepsEl.hidden = false;
      button.hidden = true;
      recheck.hidden = false;
    }

    recheck.addEventListener('click', async function () {
      recheck.disabled = true;
      note(noteEl, 'Проверяем…');
      try {
        var fresh = await api('/api/admin/setup');
        if (fresh.ready) return showPosts();
        if (fresh.connected) return showSetup(fresh);
        note(noteEl, fresh.error || 'База всё ещё недоступна.', 'error');
      } catch (err) {
        note(noteEl, err.message, 'error');
      }
      recheck.disabled = false;
    });

    button.addEventListener('click', async function () {
      button.disabled = true;
      note(noteEl, 'Создаём таблицы…');
      try {
        var result = await api('/api/admin/setup', { method: 'POST' });
        if (result.ready) {
          note(noteEl, 'Готово. Таблицы созданы.', 'success');
          setTimeout(showPosts, 700);
        } else {
          note(noteEl, 'Таблицы создать не удалось. Проверьте логи функции.', 'error');
          button.disabled = false;
        }
      } catch (err) {
        note(noteEl, err.message, 'error');
        button.disabled = false;
      }
    });
  }

  /* ---------- Посты ---------- */

  async function showPosts() {
    chrome(true);
    state.view = 'posts';
    syncTabs();
    render('tpl-posts');

    document.getElementById('new-post').addEventListener('click', function () {
      showEditor(null);
    });

    var list = document.getElementById('post-list');
    list.innerHTML = '<p class="admin__empty">Загружаем…</p>';

    try {
      var data = await api('/api/admin/posts');
      refreshQuestionBadge();

      if (!data.posts.length) {
        list.innerHTML = '<p class="admin__empty">Постов пока нет. Начните с первого.</p>';
        return;
      }

      list.textContent = '';
      data.posts.forEach(function (post) {
        var row = document.createElement('div');
        row.className = 'admin__row';

        var mainCol = document.createElement('div');
        mainCol.className = 'admin__row-main';
        var title = document.createElement('div');
        title.className = 'admin__row-title';
        title.textContent = post.title;
        var meta = document.createElement('div');
        meta.className = 'admin__row-meta';
        meta.textContent = '/blog/' + post.slug + ' · ' +
          (post.status === 'published' ? 'опубликован ' + formatDate(post.published_at)
                                       : 'изменён ' + formatDate(post.updated_at));
        mainCol.appendChild(title);
        mainCol.appendChild(meta);

        var pill = document.createElement('span');
        pill.className = 'admin__pill admin__pill--' + post.status;
        pill.textContent = post.status === 'published' ? 'опубликован' : 'черновик';

        var actions = document.createElement('div');
        actions.className = 'admin__rowactions';
        var edit = document.createElement('button');
        edit.className = 'btn btn--ghost btn--sm';
        edit.type = 'button';
        edit.textContent = 'Редактировать';
        edit.addEventListener('click', function () { showEditor(post.id); });
        actions.appendChild(edit);

        if (post.status === 'published') {
          var open = document.createElement('a');
          open.className = 'btn btn--ghost btn--sm';
          open.href = '/blog/' + post.slug;
          open.target = '_blank';
          open.rel = 'noopener';
          open.textContent = 'Открыть';
          actions.appendChild(open);
        }

        row.appendChild(mainCol);
        row.appendChild(pill);
        row.appendChild(actions);
        list.appendChild(row);
      });
    } catch (err) {
      list.innerHTML = '';
      var msg = document.createElement('p');
      msg.className = 'admin__empty';
      msg.textContent = err.message;
      list.appendChild(msg);
    }
  }

  /* ---------- Редактор ---------- */

  async function showEditor(id) {
    chrome(true);
    render('tpl-editor');

    var form = document.getElementById('post-form');
    var noteEl = document.getElementById('editor-note');
    var deleteBtn = document.getElementById('delete');

    document.getElementById('back').addEventListener('click', showPosts);

    if (id) {
      document.getElementById('editor-title').textContent = 'Редактирование';
      deleteBtn.hidden = false;
      try {
        var data = await api('/api/admin/posts?id=' + encodeURIComponent(id));
        form.title.value = data.post.title;
        form.slug.value = data.post.slug;
        form.excerpt.value = data.post.excerpt;
        form.body_md.value = data.post.body_md;
        form.published.checked = data.post.status === 'published';
      } catch (err) {
        note(noteEl, err.message, 'error');
      }
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      note(noteEl, 'Сохраняем…');

      var payload = {
        title: form.title.value,
        slug: form.slug.value,
        excerpt: form.excerpt.value,
        body_md: form.body_md.value,
        status: form.published.checked ? 'published' : 'draft'
      };

      try {
        var saved = id
          ? await api('/api/admin/posts?id=' + encodeURIComponent(id), {
              method: 'PATCH', body: JSON.stringify(payload) })
          : await api('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });

        if (!id) {
          id = saved.post.id;
          document.getElementById('editor-title').textContent = 'Редактирование';
          deleteBtn.hidden = false;
        }
        form.slug.value = saved.post.slug;
        note(noteEl, 'Сохранено. Адрес: /blog/' + saved.post.slug, 'success');
      } catch (err) {
        note(noteEl, err.message, 'error');
      } finally {
        button.disabled = false;
      }
    });

    deleteBtn.addEventListener('click', async function () {
      if (!id) return;
      if (!window.confirm('Удалить пост? Действие необратимо.')) return;
      try {
        await api('/api/admin/posts?id=' + encodeURIComponent(id), { method: 'DELETE' });
        showPosts();
      } catch (err) {
        note(noteEl, err.message, 'error');
      }
    });
  }

  /* ---------- Вопросы ---------- */

  async function showQuestions() {
    chrome(true);
    state.view = 'questions';
    syncTabs();
    render('tpl-questions');

    var list = document.getElementById('question-list');
    var filters = document.getElementById('filters');

    filters.querySelectorAll('.admin__chip').forEach(function (chip) {
      chip.classList.toggle('is-active', chip.dataset.status === state.questionFilter);
      chip.addEventListener('click', function () {
        state.questionFilter = chip.dataset.status;
        showQuestions();
      });
    });

    list.innerHTML = '<p class="admin__empty">Загружаем…</p>';

    try {
      var data = await api('/api/admin/questions');
      updateBadge(data.questions);

      var rows = data.questions.filter(function (q) { return q.status === state.questionFilter; });
      if (!rows.length) {
        list.innerHTML = '<p class="admin__empty">Здесь пусто.</p>';
        return;
      }

      list.textContent = '';
      rows.forEach(function (q) {
        var row = document.createElement('div');
        row.className = 'admin__row';

        var mainCol = document.createElement('div');
        mainCol.className = 'admin__row-main';

        var title = document.createElement('div');
        title.className = 'admin__row-title';
        title.textContent = q.name;

        var meta = document.createElement('div');
        meta.className = 'admin__row-meta';
        meta.textContent = q.email + ' · ' + formatDate(q.created_at) +
          (q.post_title ? ' · ' + q.post_title : '');

        var body = document.createElement('div');
        body.className = 'admin__row-body';
        body.textContent = q.body;

        mainCol.appendChild(title);
        mainCol.appendChild(meta);
        mainCol.appendChild(body);

        var actions = document.createElement('div');
        actions.className = 'admin__rowactions';

        var reply = document.createElement('a');
        reply.className = 'btn btn--primary btn--sm';
        reply.href = 'mailto:' + encodeURIComponent(q.email) +
          '?subject=' + encodeURIComponent('Ответ на ваш вопрос — Relogid');
        reply.textContent = 'Ответить';
        actions.appendChild(reply);

        [['answered', 'Отвечен'], ['archived', 'В архив'], ['new', 'Вернуть в новые']]
          .filter(function (pair) { return pair[0] !== q.status; })
          .forEach(function (pair) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn--ghost btn--sm';
            btn.textContent = pair[1];
            btn.addEventListener('click', async function () {
              try {
                await api('/api/admin/questions?id=' + encodeURIComponent(q.id), {
                  method: 'PATCH', body: JSON.stringify({ status: pair[0] })
                });
                showQuestions();
              } catch (err) { window.alert(err.message); }
            });
            actions.appendChild(btn);
          });

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'admin__linkbtn';
        del.textContent = 'Удалить';
        del.addEventListener('click', async function () {
          if (!window.confirm('Удалить обращение? Понадобится, если человек попросил стереть свои данные.')) return;
          try {
            await api('/api/admin/questions?id=' + encodeURIComponent(q.id), { method: 'DELETE' });
            showQuestions();
          } catch (err) { window.alert(err.message); }
        });
        actions.appendChild(del);

        row.appendChild(mainCol);
        row.appendChild(actions);
        list.appendChild(row);
      });
    } catch (err) {
      list.innerHTML = '';
      var msg = document.createElement('p');
      msg.className = 'admin__empty';
      msg.textContent = err.message;
      list.appendChild(msg);
    }
  }

  function updateBadge(questions) {
    var count = questions.filter(function (q) { return q.status === 'new'; }).length;
    newCount.textContent = String(count);
    newCount.hidden = count === 0;
  }

  async function refreshQuestionBadge() {
    try {
      var data = await api('/api/admin/questions');
      updateBadge(data.questions);
    } catch (err) { /* бейдж не критичен */ }
  }

  /* ---------- Навигация ---------- */

  function syncTabs() {
    tabs.querySelectorAll('.admin__tab').forEach(function (tab) {
      tab.classList.toggle('is-active', tab.dataset.view === state.view);
    });
  }

  tabs.querySelectorAll('.admin__tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      if (tab.dataset.view === 'posts') showPosts();
      else showQuestions();
    });
  });

  logoutBtn.addEventListener('click', async function () {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch (err) { /* всё равно выходим */ }
    showLogin();
  });

  /* ---------- Старт ---------- */

  (async function start() {
    try {
      var session = await api('/api/admin/session');
      if (!session.configured) {
        main.innerHTML = '<p class="admin__empty">Админка не настроена: не заданы ' +
          'переменные окружения ADMIN_PASSWORD и SESSION_SECRET.</p>';
        return;
      }
      if (!session.authorised) return showLogin();
      await routeAfterLogin();
    } catch (err) {
      main.innerHTML = '';
      var p = document.createElement('p');
      p.className = 'admin__empty';
      p.textContent = err.message;
      main.appendChild(p);
    }
  })();
})();
