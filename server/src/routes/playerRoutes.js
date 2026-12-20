import { Router } from 'express';
import * as playerController from '../controllers/playerController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

router.get('/traits', asyncHandler(playerController.listTraits));
router.post('/characters', asyncHandler(playerController.createCharacter));
router.get('/characters/:id/deck', asyncHandler(playerController.getCharacterDeck));
router.patch(
  '/characters/:id/cards/:cardId',
  asyncHandler(playerController.updateCharacterCard),
);

export default router;
