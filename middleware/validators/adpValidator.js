const path = require('path');
const multer = require('multer');

const PDF_MAGIC_BYTES = Buffer.from('%PDF-', 'utf8');

function buildUnsupportedMediaTypeError(details) {
  const error = new Error('Only valid PDF uploads are supported.');
  error.statusCode = 415;
  error.errorCode = 'UNSUPPORTED_MEDIA_TYPE';
  if (details) {
    error.details = details;
  }
  return error;
}

const uploadAdpPdf = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 20 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isPdfMime = file.mimetype === 'application/pdf';
    const hasPdfExt = ext === '.pdf';

    if (!isPdfMime || !hasPdfExt) {
      return cb(buildUnsupportedMediaTypeError({ mimetype: file.mimetype, extension: ext }));
    }

    return cb(null, true);
  },
}).single('file');

function validateAdpUpload(req, res, next) {
  if (!req.file) {
    return next(buildUnsupportedMediaTypeError({ reason: 'Missing file field: file' }));
  }

  const signature = req.file.buffer ? req.file.buffer.subarray(0, PDF_MAGIC_BYTES.length) : Buffer.alloc(0);
  const isValidPdfSignature = signature.equals(PDF_MAGIC_BYTES);

  if (!isValidPdfSignature) {
    return next(buildUnsupportedMediaTypeError({ reason: 'Invalid PDF signature' }));
  }

  return next();
}

module.exports = {
  uploadAdpPdf,
  validateAdpUpload,
};
