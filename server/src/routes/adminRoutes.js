import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

router.get('/cards', asyncHandler(adminController.listCards));
router.get('/cards/:id', asyncHandler(adminController.getCard));
router.post('/cards', asyncHandler(adminController.createCard));
router.put('/cards/:id', asyncHandler(adminController.updateCard));
router.delete('/cards/:id', asyncHandler(adminController.deleteCard));

router.get('/traits', asyncHandler(adminController.listTraits));
router.post('/traits', asyncHandler(adminController.createTrait));
router.put('/traits/:id', asyncHandler(adminController.updateTrait));
router.delete('/traits/:id', asyncHandler(adminController.deleteTrait));

router.get('/links', asyncHandler(adminController.listLinks));
router.post('/links', asyncHandler(adminController.createLink));
router.delete('/links/:id', asyncHandler(adminController.deleteLink));

router.put('/translations', asyncHandler(adminController.upsertTranslations));

export default router;
