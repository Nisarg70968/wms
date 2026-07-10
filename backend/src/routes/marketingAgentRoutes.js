const router = require('express').Router();
const ctrl = require('../controllers/marketingAgentController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', requireRole('Employee', 'Importer'), ctrl.list);
router.get('/:id', requireRole('Employee', 'Importer'), ctrl.getById);
router.post('/', requireRole('Employee', 'Importer'), ctrl.create);
router.put('/:id', requireRole('Employee', 'Importer'), ctrl.update);
router.delete('/:id', requireRole('Employee', 'Importer'), ctrl.remove);

module.exports = router;
