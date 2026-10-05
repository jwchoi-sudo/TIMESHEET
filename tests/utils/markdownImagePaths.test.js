const { rewritePdfImagePathsForWeb } = require('../../utils/markdownImagePaths');

describe('rewritePdfImagePathsForWeb', () => {
  it('maps the PDF relative prefix to the site root', () => {
    const source = [
      '<a href="../../public/images/auditmethodology/inventory_example.png">',
      '<img src="../../public/images/auditmethodology/book_closing_procedures.png">',
    ].join('');

    expect(rewritePdfImagePathsForWeb(source)).toBe(
      [
        '<a href="/images/auditmethodology/inventory_example.png">',
        '<img src="/images/auditmethodology/book_closing_procedures.png">',
      ].join(''),
    );
  });

  it('leaves other paths unchanged', () => {
    const source = [
      '/images/caseware/1-caseware_access.png',
      'https://example.com/images/a.png',
      '../../public/other/a.png',
    ].join('\n');

    expect(rewritePdfImagePathsForWeb(source)).toBe(source);
  });
});
