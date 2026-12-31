const router = require('express').Router();
const {
  getPosts,
  getPostBySlug,
  getFeed,
  getSitemap,
  getAllForAdmin,
  getForAdmin,
  createPost,
  copyPost,
  renameTag,
  getVersions,
  getVersion,
  updatePost,
  deletePost,
  uploadCover,
  uploadPictures,
  findPost,
} = require('../controllers/posts');
const adminValidate = require('../middlewares/adminTokenVerify');
const uploadPost = require('../middlewares/uploadPost');
const validateUploads = require('../middlewares/validateUploads');
const { BadRequestError } = require('../errors');
const { POST_COVER_FIELD, POST_PICTURE_FIELD } = require('../utils/mediaTypes');
const parsePostId = require('../utils/projectId');

// Drafts: never kept by a browser or a proxy.
const isPrivate = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

const wellFormedId = (req, res, next) => {
  if (parsePostId(req.params.id) === null) throw new BadRequestError('A valid post id is required.');
  next();
};

// Ahead of an upload: nothing is stored for a post that is not there.
const existing = async (req, res, next) => {
  await findPost(req.params.id);
  next();
};

const admin = [isPrivate, adminValidate];
const one = [...admin, wellFormedId];

// Named routes first, a slug could swallow them.
router.get('/', getPosts);
router.get('/feed.xml', getFeed);
router.get('/sitemap.xml', getSitemap);
router.get('/admin', admin, getAllForAdmin);
router.get('/admin/:id', one, getForAdmin);
router.get('/admin/:id/versions', one, getVersions);
router.get('/admin/:id/versions/:version', one, getVersion);
router.get('/:slug', getPostBySlug);

router.post('/', admin, createPost);
router.post('/:id/copy', one, copyPost);
router.patch('/tags', admin, renameTag);
router.patch('/:id', one, updatePost);
router.delete('/:id', one, deletePost);
router.post('/:id/cover', one, existing, uploadPost(POST_COVER_FIELD, 1), validateUploads, uploadCover);
router.post(
  '/:id/pictures',
  one,
  existing,
  uploadPost(POST_PICTURE_FIELD, 12),
  validateUploads,
  uploadPictures
);

module.exports = router;
