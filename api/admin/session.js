const auth = require('../_lib/auth');
const { methodNotAllowed } = require('../_lib/http');

// Нужна админке, чтобы понять, показывать форму входа или редактор.
module.exports = async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  return res.status(200).json({
    ok: true,
    authorised: auth.isAuthorised(req),
    configured: auth.configured()
  });
};
