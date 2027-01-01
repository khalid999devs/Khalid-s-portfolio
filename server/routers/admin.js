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
router.post('/logout', adminLogout);
router.get('/auth', adminValidate, isAdminValidated);

router.get('/accounts', adminValidate, listAdmins);

// Each checks a password, so they have a limit of their own, apart from login.
router.patch('/password', adminAccountLimiter, adminValidate, changeOwnPassword);
router.post('/accounts', adminAccountLimiter, adminValidate, createAdmin);
router.delete('/accounts/:id', adminAccountLimiter, adminValidate, removeAdmin);

module.exports = router;
