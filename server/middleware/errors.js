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
    return res.status(409).json({ error: 'This record already exists' });
  }

  // Mongoose schema rules (required, enum, min ...)
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors)[0];
    return res.status(400).json({ error: first ? first.message : 'One of the values is not allowed' });
  }

  // A badly formed id in the URL, such as /api/products/abc
  if (err.name === 'CastError') {
    return res.status(404).json({ error: 'Not found' });
  }

  console.error(err); // a real bug: print it for the developer
  res.status(500).json({ error: 'Something went wrong on the server' });
};
