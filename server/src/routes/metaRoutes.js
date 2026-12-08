import { Router } from 'express';
import { getMeta, getPublicStats } from '../controllers/metaController.js';

const router = Router();

router.get('/meta', getMeta);
router.get('/stats/public', getPublicStats);

export default router;
