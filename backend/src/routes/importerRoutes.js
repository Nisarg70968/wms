const router = require('express').Router();
const ctrl = require('../controllers/importerController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

// Employees manage importer accounts; importers can view their own record via /auth/me
router.get('/', requireRole('Employee'), ctrl.list);
router.get('/:id', requireRole('Employee'), ctrl.getById);
router.post('/', requireRole('Employee'), ctrl.create);
router.put('/:id', requireRole('Employee', 'Importer'), ctrl.update);
router.delete('/:id', requireRole('Employee'), ctrl.remove);

module.exports = router;
