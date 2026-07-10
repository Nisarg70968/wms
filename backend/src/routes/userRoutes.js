const router = require('express').Router();
const ctrl = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/search', requireRole('Employee'), ctrl.search);

module.exports = router;
