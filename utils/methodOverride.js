function methodFromBody(req) {
  if (!req.body || typeof req.body !== 'object' || !Object.prototype.hasOwnProperty.call(req.body, '_method')) {
    return undefined;
  }
  const method = req.body._method;
  delete req.body._method;
  return method;
}

module.exports = { methodFromBody };
