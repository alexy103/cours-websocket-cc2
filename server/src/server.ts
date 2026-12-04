import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { Participant } from './types.js';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3001;
export const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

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
	const participant: Participant = { pseudo: socket.handshake.auth.pseudo, room: null };
	participants.set(socket.id, participant);
	console.log('Connecté :', participant.pseudo);

	socket.on('disconnect', () => {
		participants.delete(socket.id);
		console.log('Parti :', participant.pseudo);
	});
});
