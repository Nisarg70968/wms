const router = require('express').Router();
const ctrl = require('../controllers/permissionController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('Employee'));

router.get('/actions', ctrl.listActions);
router.post('/actions', ctrl.createAction);
router.put('/actions/:id', ctrl.updateAction);
router.delete('/actions/:id', ctrl.removeAction);

router.get('/', ctrl.listPermissions);
router.post('/', ctrl.createPermission);
router.delete('/:id', ctrl.removePermission);

router.get('/roles/:roleId/matrix', ctrl.getRoleMatrix);
router.post('/roles/:roleId/matrix', ctrl.setRolePermission);

module.exports = router;
