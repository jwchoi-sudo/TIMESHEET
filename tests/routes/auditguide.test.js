jest.mock('../../controllers/middlewares', () => ({
  isAuthenticated: (req, res, next) => next(),
}));

const router = require('../../routes/auditguide');

function handle(routePath) {
  const layer = router.stack.find((candidate) => candidate.route && candidate.route.path === routePath);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

function render(routePath) {
  let rendered;
  handle(routePath)(
    {},
    {
      render(view, data) {
        rendered = { view, data };
      },
    },
  );
  return rendered;
}

describe('audit guide routes', () => {
  it('serves documentation images from the site root', () => {
    const rendered = render('/');

    expect(rendered.view).toBe('markdown');
    expect(rendered.data.markdownContent).toContain(
      'src="/images/auditmethodology/inventory_example.png"',
    );
    expect(rendered.data.markdownContent).toContain(
      'src="/images/auditmethodology/book_closing_procedures.png"',
    );
    expect(rendered.data.markdownContent).not.toContain('../../public/images/');
  });

  it('leaves caseware image paths on the site root', () => {
    const rendered = render('/caseware');

    expect(rendered.data.markdownContent).toContain('/images/caseware/1-caseware_access.png');
    expect(rendered.data.markdownContent).not.toContain('../../public/images/');
  });
});
