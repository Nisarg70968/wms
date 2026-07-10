const router = require('express').Router();
const ctrl = require('../controllers/geoController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/countries', ctrl.listCountries);
router.post('/countries', requireRole('Employee'), ctrl.createCountry);

router.get('/states', ctrl.listStates);
router.post('/states', requireRole('Employee'), ctrl.createState);

router.get('/cities', ctrl.listCities);
router.post('/cities', requireRole('Employee'), ctrl.createCity);

module.exports = router;
