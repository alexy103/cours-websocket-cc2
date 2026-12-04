import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { Participant } from './types.js';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3001;
export const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

const ROOMS = ['Salle 1', 'Salle 2', 'Salle 3'];

const participants = new Map<string, Participant>();

const io = new Server(server, {
	cors: { origin: '*' },
});

io.use((socket, next) => {
	const pseudo = socket.handshake.auth.pseudo;
	if (!pseudo || pseudo.trim() === '') {
		return next(new Error('Pseudo manquant'));
	}
	for (const [_, participant] of participants) {
		if (participant.pseudo === pseudo) {
			return next(new Error('Pseudo déjà pris'));
		}
	}
	next();
});

io.on('connection', (socket) => {
	console.log('Connecté :', socket.id);

	const participant: Participant = { pseudo: socket.handshake.auth.pseudo, room: null };
	participants.set(socket.id, participant);

	socket.emit('room:list', ROOMS);

	socket.on('room:join', (room: string) => {
		if (!ROOMS.includes(room)) return;
		if (participant.room) socket.leave(participant.room);
		socket.join(room);
		participant.room = room;
	});

	socket.on('disconnect', () => {
		participants.delete(socket.id);
		console.log('Parti :', participant.pseudo);
	});
});
