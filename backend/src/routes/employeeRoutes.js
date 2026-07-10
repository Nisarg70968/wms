const router = require('express').Router();
const ctrl = require('../controllers/employeeController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', requireRole('Employee'), ctrl.list);
router.get('/:id', requireRole('Employee'), ctrl.getById);
router.post('/', requireRole('Employee'), ctrl.create);
router.put('/:id', requireRole('Employee'), ctrl.update);
router.delete('/:id', requireRole('Employee'), ctrl.remove);

module.exports = router;
