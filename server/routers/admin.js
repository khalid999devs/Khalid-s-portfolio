const router = require('express').Router();
const {
  adminLogin,
  isAdminValidated,
  adminLogout,
  listAdmins,
  changeOwnPassword,
  createAdmin,
  removeAdmin,
} = require('../controllers/admin');
const adminValidate = require('../middlewares/adminTokenVerify');
const { adminAccountLimiter } = require('../middlewares/rateLimiters');

// Every change of an account needs a session and that administrator's own
// password, so a stolen cookie alone cannot add a second way in. There is no
// route for the first account: `npm run admin:bootstrap` creates it.
router.post('/login', adminLogin);
router.get('/logout', adminLogout);
router.get('/auth', adminValidate, isAdminValidated);

router.get('/accounts', adminValidate, listAdmins);

// Rate limited on their own bucket, not the login one. Each verifies a
// password, so they are password oracles if left unthrottled, but sharing the
// login counter would let anyone who can reach /login exhaust it and lock the
// real administrator out of changing their own password.
router.patch('/password', adminAccountLimiter, adminValidate, changeOwnPassword);
router.post('/accounts', adminAccountLimiter, adminValidate, createAdmin);
router.delete('/accounts/:id', adminAccountLimiter, adminValidate, removeAdmin);

module.exports = router;
