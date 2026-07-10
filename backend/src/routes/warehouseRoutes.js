const router = require('express').Router();
const ctrl = require('../controllers/warehouseController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);
router.use(requireRole('Employee'));

router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

router.get('/:id/access', ctrl.listAccess);
router.post('/:id/access', ctrl.grantAccess);
router.delete('/:id/access/:accessId', ctrl.revokeAccess);

module.exports = router;
