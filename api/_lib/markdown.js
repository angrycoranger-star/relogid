// Рендер Markdown в HTML.
//
// Сырую разметку из текста поста намеренно не пропускаем: опция sanitize
// из marked удалена, поэтому html-токены нейтрализуются вручную — они
// превращаются в текст и отображаются как есть. Настоящий Markdown
// (заголовки, списки, ссылки, таблицы) работает в полном объёме.
//
// Посты пишет только администратор, но если пароль от панели утечёт,
// вставить в страницу работающий скрипт всё равно не получится.
const { Marked } = require('marked');

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const renderer = new Marked({
  walkTokens: function (token) {
    if (token.type === 'html' || token.type === 'tag') {
      token.type = 'text';
      token.text = escapeHtml(token.raw);
      token.escaped = true;
      delete token.tokens;
    }
  }
});

function render(source) {
  return String(renderer.parse(String(source || ''), { async: false }));
}

module.exports = { render, escapeHtml };
