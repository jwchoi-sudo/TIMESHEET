const express = require('express');
const router = express.Router();
router.use(express.json());

const fs = require('fs');
const markdownIt = require('markdown-it')({
  html: true,
  linkify: true,
  typographer: true
});
// Controllers
const {isAuthenticated} = require('../controllers/middlewares'); // Adjust the path as needed

// Documentation Lead
router.get('/', isAuthenticated, (req, res) => {
  // Read the Markdown file
  const markdownContent = fs.readFileSync('./assets/markdown/documentation.md', 'utf-8');

  // Data to be passed to the EJS template
  const data = {
      markdown: true,
      markdownContent: markdownIt.render(markdownContent),
  };

  // Render the EJS template and send it as the response
  res.render('markdown', data);
});

// Documentation Lead
router.get('/caseware', isAuthenticated, (req, res) => {
  // Read the Markdown file
  const markdownContent = fs.readFileSync('./assets/markdown/caseware.md', 'utf-8');

  // Data to be passed to the EJS template
  const data = {     
      markdown: true,
      markdownContent: markdownIt.render(markdownContent),
  };

  // Render the EJS template and send it as the response
  res.render('markdown', data);
});

module.exports = router;
