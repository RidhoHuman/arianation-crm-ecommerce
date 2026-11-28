const express = require('express');
const router = express.Router();
const { getSignedUrl } = require('../controllers/uploadController');
const { authenticate } = require('../middleware/auth');
const { uploadProductImage } = require('../middleware/upload');

// General authenticated image upload (e.g., product review photo)
router.post('/', authenticate, uploadProductImage, (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'File gambar wajib diunggah',
    });
  }
  return res.status(200).json({
    success: true,
    url: req.file.url,
    filename: req.file.filename,
  });
});

// Generate signed URL for private files (authenticated)
router.get('/signed-url', authenticate, getSignedUrl);

module.exports = router;
