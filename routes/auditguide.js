const express = require('express');
const router = express.Router();
router.use(express.json());

const fs = require('fs');
const markdownIt = require('markdown-it')({
  html: true,
  linkify: true,
  typographer: true,
});
const { isAuthenticated } = require('../controllers/middlewares');
const { rewritePdfImagePathsForWeb } = require('../utils/markdownImagePaths');

router.get('/', isAuthenticated, (req, res) => {
  const markdownContent = fs.readFileSync('./assets/markdown/documentation.md', 'utf-8');

  const data = {
    markdown: true,
    markdownContent: markdownIt.render(rewritePdfImagePathsForWeb(markdownContent)),
  };

  res.render('markdown', data);
});

router.get('/caseware', isAuthenticated, (req, res) => {
  const markdownContent = fs.readFileSync('./assets/markdown/caseware.md', 'utf-8');

  const data = {
    markdown: true,
    markdownContent: markdownIt.render(markdownContent),
  };

  res.render('markdown', data);
});

module.exports = router;
