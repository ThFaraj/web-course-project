// Member 1: the last safety net. Any error a route did not handle ends up here
// and is turned into a clean JSON answer with a sensible status code.
module.exports = function errorHandler(err, req, res, next) {
  const message = String(err.message || '');

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON' });
  }
  // Database constraints (see schema.sql)
  if (message.includes('UNIQUE constraint failed')) {
    return res.status(409).json({ error: 'This record already exists' });
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return res.status(409).json({ error: 'This record is still linked to other data' });
  }
  if (message.includes('CHECK constraint failed')) {
    return res.status(400).json({ error: 'One of the values is not allowed' });
  }
  // Business-rule triggers (see the end of schema.sql)
  if (message.includes('one vitrine') || message.includes('status transition')) {
    return res.status(409).json({ error: message });
  }

  console.error(err); // a real bug: print it for the developer
  res.status(500).json({ error: 'Something went wrong on the server' });
};
