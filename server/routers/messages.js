const router = require('express').Router();
const {
  createMessage,
  listMessages,
  updateMessage,
  mailAgain,
  deleteMessage,
} = require('../controllers/messages');
const adminValidate = require('../middlewares/adminTokenVerify');
const { messageLimiter } = require('../middlewares/rateLimiters');

// Public. Everything below it reads or changes what strangers wrote to me.
router.post('/', messageLimiter, createMessage);

router.get('/', adminValidate, listMessages);
router.patch('/:id', adminValidate, updateMessage);
router.post('/:id/mail', adminValidate, mailAgain);
router.delete('/:id', adminValidate, deleteMessage);

module.exports = router;
