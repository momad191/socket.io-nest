import {
  WebSocketGateway,
  SubscribeMessage,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';

@WebSocketGateway({ cors: true })
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly authService: AuthService) {}

  // 🔐 Authenticate socket
  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token;
    if (!token) return client.disconnect();

    const user = this.authService.verifyToken(token);
    if (!user) return client.disconnect();

    client.data.user = user;
    console.log(`✅ ${user.username} connected`);
  }

  handleDisconnect(client: Socket) {
    const user = client.data.user;
    if (user) console.log(`❌ ${user.username} disconnected`);
  }

  // 🏠 JOIN ROOM
  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @MessageBody() room: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.join(room);

    this.server.to(room).emit('systemMessage', {
      message: `${client.data.user.username} joined ${room}`,
    });
  }

  // 🚪 LEAVE ROOM
  @SubscribeMessage('leaveRoom')
  handleLeaveRoom(
    @MessageBody() room: string,
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(room);

    this.server.to(room).emit('systemMessage', {
      message: `${client.data.user.username} left ${room}`,
    });
  }

  // 💬 SEND MESSAGE TO ROOM
  @SubscribeMessage('roomMessage')
  handleRoomMessage(
    @MessageBody()
    data: { room: string; message: string },
    @ConnectedSocket() client: Socket,
  ) {
    this.server.to(data.room).emit('newRoomMessage', {
      room: data.room,
      username: client.data.user.username,
      message: data.message,
    });
  }
}
