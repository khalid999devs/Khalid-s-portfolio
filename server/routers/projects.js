const {
  getProjects,
  getAllProjects,
  getProjectById,
  createProject,
  editProjectInfos,
  editProjectContents,
  orderProjectContents,
  deleteProjectContents,
  deleteProject,
  reorderProjects,
} = require('../controllers/projects');
const adminValidate = require('../middlewares/adminTokenVerify');
const upload = require('../middlewares/uploadFile');
const validateUploads = require('../middlewares/validateUploads');
const { BadRequestError } = require('../errors');
const parseProjectId = require('../utils/projectId');

const router = require('express').Router();

const mediaFields = upload.fields([
  { name: 'bannerImg', maxCount: 1 },
  { name: 'videos', maxCount: 6 },
  { name: 'thumbnailContents', maxCount: 6 },
  { name: 'sliderContents', maxCount: 10 },
]);

// Digits only, so the id route can never swallow a named one added later.
const numericId = (req, res, next) =>
  /^\d+$/.test(req.params.id) ? next() : next('route');

// On every write, ahead of the upload: a malformed id is refused before a
// byte is stored or a query is made.
const wellFormedId = (req, res, next) => {
  if (parseProjectId(req.params.id) === null) {
    throw new BadRequestError('Please Enter the correct project Id!');
  }
  next();
};

router.post('/', getProjects);
// The same reads as POST with mode 'all' and 'single', minus the CORS preflight.
router.get('/', getAllProjects);
router.get('/:id', numericId, getProjectById);
router.post('/create', adminValidate, createProject);

router.patch('/edit-infos/:id', adminValidate, wellFormedId, editProjectInfos);
router.patch('/order-contents/:id', adminValidate, wellFormedId, orderProjectContents);
router.patch('/reorder', adminValidate, reorderProjects);
router.patch(
  '/edit-contents/:id',
  adminValidate,
  wellFormedId,
  mediaFields,
  validateUploads,
  editProjectContents
);
router.patch(
  '/delete-contents/:id',
  adminValidate,
  wellFormedId,
  deleteProjectContents
);

router.delete('/delete/:id', adminValidate, wellFormedId, deleteProject);

module.exports = router;
