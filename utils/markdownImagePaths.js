function rewritePdfImagePathsForWeb(markdown) {
  return markdown.split('../../public/images/').join('/images/');
}

module.exports = {
  rewritePdfImagePathsForWeb,
};
