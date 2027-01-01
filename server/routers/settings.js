const {
  addSettings,
  editSettings,
  getSettings,
  downloadResume,
  uploadResumeFile,
  deleteResume,
} = require('../controllers/settings');
const adminValidate = require('../middlewares/adminTokenVerify');
const uploadResume = require('../middlewares/uploadResume');
const validateUploads = require('../middlewares/validateUploads');
const { RESUME_FIELD } = require('../utils/mediaTypes');

const router = require('express').Router();

router.get('/', getSettings);

router.post('/add', adminValidate, addSettings);
router.patch('/edit/:id', adminValidate, editSettings);

router.get('/download-resume', downloadResume);

/**
 * Resume, admin only:
 *
 *   adminValidate    rejects before a single byte is accepted
 *   uploadResume     writes to uploads/assets under a random `.upload` name
 *   validateUploads  reads the header, requires a real PDF, renames to `.pdf`
 *
 * The error handler removes the file of a request that fails later.
 */
router.patch(
  '/resume',
  adminValidate,
  uploadResume.single(RESUME_FIELD),
  validateUploads,
  uploadResumeFile
);

router.delete('/resume', adminValidate, deleteResume);

module.exports = router;
