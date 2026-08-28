// Отправка вопроса со страницы поста.
(function () {
  'use strict';

  var form = document.getElementById('ask-form');
  if (!form) return;

  var note = document.getElementById('ask-note');
  var button = form.querySelector('button[type="submit"]');
  var label = button ? button.textContent : '';
  var sending = false;

  function setSending(state) {
    sending = state;
    if (!button) return;
    button.disabled = state;
    button.textContent = state ? 'Отправляем…' : label;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (sending) return;

    if (!form.checkValidity()) {
      form.querySelectorAll(':invalid').forEach(function (el) { el.classList.add('is-touched'); });
      var first = form.querySelector(':invalid');
      if (first) first.focus();
      if (note) {
        note.textContent = 'Заполните имя, email и текст вопроса.';
        note.className = 'form__note is-error';
      }
      return;
    }

    var data = {};
    new FormData(form).forEach(function (value, key) {
      data[key] = typeof value === 'string' ? value.trim() : value;
    });

    setSending(true);
    if (note) { note.textContent = ''; note.className = 'form__note'; }

    try {
      var response = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      var payload = await response.json().catch(function () { return {}; });
      if (!response.ok || !payload.ok) throw new Error(payload.error || 'Не удалось отправить вопрос.');

      var slug = data.slug;
      form.reset();
      var hidden = form.querySelector('input[name="slug"]');
      if (hidden) hidden.value = slug;
      form.querySelectorAll('.is-touched').forEach(function (el) { el.classList.remove('is-touched'); });

      if (note) {
        note.textContent = 'Вопрос отправлен. Ответим на указанную почту.';
        note.className = 'form__note is-success';
      }
    } catch (err) {
      if (note) {
        note.textContent = err.message + ' Можно написать на hello@relogid.com.';
        note.className = 'form__note is-error';
      }
    } finally {
      setSending(false);
    }
  });
})();
