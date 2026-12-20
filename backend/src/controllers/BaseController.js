class BaseController {
  _sendSuccess(res, data, status = 200) {
    return res.status(status).json(data);
  }

  _sendError(res, error, fallbackMessage = 'Terjadi kesalahan server.') {
    if (error && typeof error.statusCode === 'number') {
      const payload = { message: error.message };
      if (error.extra && typeof error.extra === 'object') {
        Object.assign(payload, error.extra);
      }
      return res.status(error.statusCode).json(payload);
    }

    const msg = error?.message || '';
    const prefixMap = [
      ['VALIDATION_ERROR:', 400],
      ['BAD_REQUEST:', 400],
      ['UNAUTHORIZED:', 401],
      ['FORBIDDEN:', 403],
      ['NOT_FOUND:', 404],
      ['CONFLICT:', 409],
      ['SERVER_ERROR:', 500]
    ];

    for (const [prefix, status] of prefixMap) {
      if (msg.startsWith(prefix)) {
        return res.status(status).json({
          message: msg.slice(prefix.length).trim()
        });
      }
    }

    return res.status(500).json({ message: fallbackMessage });
  }

  _getCurrentUserId(req) {
    return req.user?.user_id || req.user?.id || null;
  }

  _isPengurus(req) {
    return ['bendahara', 'ketua', 'admin'].includes(req.user?.role);
  }
}

module.exports = BaseController;
