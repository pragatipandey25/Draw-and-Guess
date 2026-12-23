import { Router } from 'express'
import {
  createRoomHandler,
  getRoomHandler,
  joinRoomHandler,
  startRoomHandler,
  updateReadyHandler,
} from '../controllers/room.controller'

const roomRouter = Router()

roomRouter.post('/', createRoomHandler)
roomRouter.post('/join', joinRoomHandler)
roomRouter.get('/:code', getRoomHandler)
roomRouter.post('/:code/start', startRoomHandler)
roomRouter.patch('/:code/ready', updateReadyHandler)

export default roomRouter
