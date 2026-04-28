/* eslint-env worker */
self.onmessage = async (event) => {
  const file = event.data;
  if (!file) {
    self.postMessage({ error: 'No file selected.' });
    return;
  }

  try {
    self.postMessage({ progress: 10 });
    const buffer = await file.arrayBuffer();
    self.postMessage({ progress: 70 });
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    self.postMessage({ progress: 95 });

    const hashArray = Array.from(new Uint8Array(digest));
    const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    self.postMessage({ progress: 100, hash: hashHex });
  } catch (error) {
    self.postMessage({ error: error.message || 'Failed to calculate hash.' });
  }
};
