const router = require('express').Router();
const ctrl = require('../controllers/roleController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('Employee'));

router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

// user_roles assignment, scoped under a role
router.get('/:id/users', ctrl.listUsersForRole);
router.post('/:id/users', ctrl.assignRole);
router.delete('/:id/users/:userRoleId', ctrl.revokeRole);

module.exports = router;
