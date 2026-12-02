// Member 1: the last safety net. Any error a route did not handle ends up here
// and is turned into a clean JSON answer with a sensible status code.
module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON' });
  }

  // MongoDB unique index broken (same email, same category name, same favorite ...)
  if (err.code === 11000) {
    const payload = { error: 'This record already exists' };
    if (err.errorCode || err.customCode) payload.code = err.errorCode || err.customCode;
    return res.status(409).json(payload);
  }

  // Mongoose schema rules (required, enum, min ...)
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors)[0];
    const payload = {
      error: first ? first.message : 'One of the values is not allowed',
    };
    if (err.code && typeof err.code === 'string') payload.code = err.code;
    return res.status(400).json(payload);
  }

  // A badly formed id in the URL, such as /api/products/abc
  if (err.name === 'CastError') {
    const payload = { error: 'Not found' };
    if (err.code && typeof err.code === 'string') payload.code = err.code;
    return res.status(404).json(payload);
  }

  // Explicit not-found or HTTP status errors passed via next(err)
  const status = err.status || err.statusCode;
  if (status === 404) {
    const payload = { error: err.message || 'Not found' };
    if (err.code) payload.code = err.code;
    return res.status(404).json(payload);
  }

  if (status && status >= 400 && status < 500) {
    const payload = { error: err.message || 'Request failed' };
    if (err.code) payload.code = err.code;
    return res.status(status).json(payload);
  }

  console.error(err); // a real bug: print it for the developer
  const payload = { error: 'Something went wrong on the server' };
  if (err.code && typeof err.code === 'string') payload.code = err.code;
  res.status(500).json(payload);
};
