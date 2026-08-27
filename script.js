(function () {
  'use strict';

  /* ---------- Переключатель сегментов: компании / частные лица ---------- */
  var segmentButtons = document.querySelectorAll('[data-segment]');
  var panels = {
    b2b: document.getElementById('panel-b2b'),
    b2c: document.getElementById('panel-b2c')
  };

  function setSegment(segment) {
    segmentButtons.forEach(function (btn) {
      var active = btn.dataset.segment === segment;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    Object.keys(panels).forEach(function (key) {
      var panel = panels[key];
      if (!panel) return;
      var active = key === segment;
      panel.classList.toggle('is-hidden', !active);
      panel.hidden = !active;
    });

    // Форма подстраивается под выбранный сегмент
    setFormType(segment === 'b2b' ? 'company' : 'person');
  }

  segmentButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setSegment(btn.dataset.segment);
    });
  });

  /* ---------- Переключатель формы: компания / физлицо ---------- */
  var formButtons = document.querySelectorAll('[data-form-type]');
  var fieldGroups = {
    company: document.getElementById('fields-company'),
    person: document.getElementById('fields-person')
  };
  var typeInput = document.getElementById('lead-type');
  var note = document.getElementById('form-note');

  function setFormType(type) {
    if (!typeInput) return;
    typeInput.value = type;

    formButtons.forEach(function (btn) {
      var active = btn.dataset.formType === type;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    Object.keys(fieldGroups).forEach(function (key) {
      var group = fieldGroups[key];
      if (!group) return;
      var active = key === type;
      group.classList.toggle('is-hidden', !active);
      group.hidden = !active;
      // Скрытые поля отключаем: они не валидируются и не попадают в FormData
      group.querySelectorAll('input, select, textarea').forEach(function (el) {
        el.disabled = !active;
      });
    });

    if (note) {
      note.textContent = '';
      note.className = 'form__note';
    }
  }

  formButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFormType(btn.dataset.formType);
    });
  });

  /* ---------- Отправка формы ---------- */
  var form = document.getElementById('lead-form');

  var submitButton = form ? form.querySelector('button[type="submit"]') : null;
  var submitLabel = submitButton ? submitButton.textContent : '';
  var sending = false;

  function setSending(state) {
    sending = state;
    if (!submitButton) return;
    submitButton.disabled = state;
    submitButton.textContent = state ? 'Отправляем…' : submitLabel;
  }

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (sending) return;

      if (!form.checkValidity()) {
        form.querySelectorAll(':invalid').forEach(function (el) {
          el.classList.add('is-touched');
        });
        var firstInvalid = form.querySelector(':invalid');
        if (firstInvalid) firstInvalid.focus();
        if (note) {
          note.textContent = 'Заполните обязательные поля, чтобы мы могли ответить.';
          note.className = 'form__note is-error';
        }
        return;
      }

      var data = {};
      new FormData(form).forEach(function (value, key) {
        data[key] = typeof value === 'string' ? value.trim() : value;
      });

      var currentType = data.type;
      setSending(true);
      if (note) {
        note.textContent = '';
        note.className = 'form__note';
      }

      try {
        var response = await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });

        var payload = await response.json().catch(function () { return {}; });

        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || 'Не удалось отправить заявку.');
        }

        form.reset();
        if (typeInput) typeInput.value = currentType; // reset() вернул бы значение по умолчанию
        form.querySelectorAll('.is-touched').forEach(function (el) {
          el.classList.remove('is-touched');
        });

        if (note) {
          note.textContent = 'Заявка принята. Свяжемся с вами и пришлём Case Map.';
          note.className = 'form__note is-success';
        }
      } catch (err) {
        if (note) {
          note.textContent = err.message + ' Напишите нам на hello@relogid.com — ответим тем же составом.';
          note.className = 'form__note is-error';
        }
      } finally {
        setSending(false);
      }
    });
  }

  /* ---------- Год в футере ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Стартовое состояние ---------- */
  setSegment('b2b');
})();
