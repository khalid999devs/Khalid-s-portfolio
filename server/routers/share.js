'use strict';

const express = require('express');
const { getWanted, getCover, putPicture } = require('../controllers/share');
const adminValidate = require('../middlewares/adminTokenVerify');

const router = express.Router();

const isPrivate = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

router.use(isPrivate, adminValidate);
router.get('/', getWanted);
router.get('/:name/cover', getCover);
router.put('/:name', express.raw({ type: 'image/jpeg', limit: '320kb' }), putPicture);

module.exports = router;
