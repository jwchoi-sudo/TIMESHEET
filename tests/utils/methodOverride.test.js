const express = require('express');
const http = require('http');
const methodOverride = require('method-override');
const { methodFromBody } = require('../../utils/methodOverride');

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}

function post(server, body) {
  return new Promise((resolve, reject) => {
    const { port } = server.address();
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: '/admin/employees/emp-1',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
      },
    }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

describe('method override from the form body', () => {
  it('turns a POST with _method=PUT into the employee update route', async () => {
    const app = express();
    app.use(express.urlencoded({ extended: false }));
    app.use(methodOverride(methodFromBody));
    app.put('/admin/employees/:id', (req, res) => {
      res.status(200).send(req.params.id);
    });

    const server = await listen(app);
    try {
      const status = await post(server, '_method=PUT&employeeCode=CKP&rank=2');
      expect(status).toBe(200);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
