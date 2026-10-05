const fs = require('fs');
const path = require('path');
const { rewritePdfImagePathsForWeb } = require('../../utils/markdownImagePaths');

const markdownPath = path.join(__dirname, '../../assets/markdown/documentation.md');
const casewarePath = path.join(__dirname, '../../assets/markdown/caseware.md');

function imageOnDisk(name) {
  return path.resolve(
    path.join(__dirname, '../../assets/markdown'),
    '../../public/images/auditmethodology',
    name,
  );
}

describe('documentation.md figures', () => {
  it('uses PDF-relative paths that the web rewrite restores', () => {
    const source = fs.readFileSync(markdownPath, 'utf8');

    expect(source).toContain(
      'href="../../public/images/auditmethodology/inventory_example.png"',
    );
    expect(source).toContain(
      'src="../../public/images/auditmethodology/inventory_example.png" alt="재고실사 예시" style="max-width:100%;height:auto;width:500px"',
    );
    expect(source).toContain(
      'href="../../public/images/auditmethodology/book_closing_procedures.png"',
    );
    expect(source).toContain(
      'src="../../public/images/auditmethodology/book_closing_procedures.png" alt="장부 마감 절차" style="max-width:100%;height:auto;width:500px"',
    );
    expect(source).not.toContain('width="500px"');
    expect(source).not.toContain('src="/images/auditmethodology/');

    const web = rewritePdfImagePathsForWeb(source);
    expect(web).toContain('src="/images/auditmethodology/inventory_example.png"');
    expect(web).toContain('src="/images/auditmethodology/book_closing_procedures.png"');
    expect(web).not.toContain('../../public/images/');
  });

  it('resolves both figures to files on disk', () => {
    expect(fs.existsSync(imageOnDisk('inventory_example.png'))).toBe(true);
    expect(fs.existsSync(imageOnDisk('book_closing_procedures.png'))).toBe(true);
  });

  it('leaves caseware image URLs on the site root', () => {
    const source = fs.readFileSync(casewarePath, 'utf8');
    expect(source).toContain('](/images/caseware/1-caseware_access.png)');
    expect(source).not.toContain('../../public/images/');
  });
});
