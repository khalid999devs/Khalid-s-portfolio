const router = require('express').Router();
const {
  getThings,
  getAllForAdmin,
  createThing,
  updateThing,
  orderThings,
  uploadPicture,
  removePicture,
  deleteThing,
  findThing,
} = require('../controllers/lab');
const adminValidate = require('../middlewares/adminTokenVerify');
const uploadPost = require('../middlewares/uploadPost');
const validateUploads = require('../middlewares/validateUploads');
const { BadRequestError } = require('../errors');
const { LAB_PICTURE_FIELD } = require('../utils/mediaTypes');
const parseId = require('../utils/projectId');

// What is hidden: never kept by a browser or a proxy.
const isPrivate = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

const wellFormedId = (req, res, next) => {
  if (parseId(req.params.id) === null) throw new BadRequestError('A valid id is required.');
  next();
};

// Ahead of an upload: nothing is stored for a thing that is not there.
const existing = async (req, res, next) => {
  await findThing(req.params.id);
  next();
};

const admin = [isPrivate, adminValidate];
const one = [...admin, wellFormedId];

router.get('/', getThings);
router.get('/admin', admin, getAllForAdmin);

router.post('/', admin, createThing);
router.patch('/order', admin, orderThings);
router.patch('/:id', one, updateThing);
router.delete('/:id', one, deleteThing);
router.post('/:id/picture', one, existing, uploadPost(LAB_PICTURE_FIELD, 1, 'lab'), validateUploads, uploadPicture);
router.delete('/:id/picture', one, removePicture);

module.exports = router;
