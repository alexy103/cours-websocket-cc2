import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { Participant, Poll, Vote } from './types.js';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3001;
export const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

const ROOMS = ['Salle 1', 'Salle 2', 'Salle 3'];

const participants = new Map<string, Participant>();
const polls: Poll[] = [];
const votes: Vote[] = [];

function getResults(poll: Poll) {
	const results: Record<string, number> = {};
	for (const choice of poll.choices) {
		let count = 0;
		for (const vote of votes) {
			if (vote.pollId === poll.id && vote.choice === choice) count++;
		}
		results[choice] = count;
	}
	return results;
}

function sendMembers(room: string) {
	const members: string[] = [];
	for (const [_, participant] of participants) {
		if (participant.room === room) members.push(participant.pseudo);
	}
	io.to(room).emit('room:members', members);
}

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
		if (participant.room) {
			const oldRoom = participant.room;
			socket.leave(oldRoom);
			participant.room = null;
			sendMembers(oldRoom);
		}
		socket.join(room);
		participant.room = room;
		sendMembers(room);

		for (const poll of polls) {
			if (poll.room === room && poll.open) {
				socket.emit('poll:new', poll);
				socket.emit('poll:results', { pollId: poll.id, results: getResults(poll) });
			}
		}
	});

	socket.on('poll:vote', ({ pollId, choice }: { pollId: number; choice: string }, ack: (response: { ok: boolean; reason?: string }) => void) => {
		const poll = polls.find((poll) => poll.id === pollId);
		if (!poll) return ack({ ok: false, reason: 'Sondage inconnu' });
		if (!poll.open) return ack({ ok: false, reason: 'Sondage clos' });
		if (!poll.choices.includes(choice)) return ack({ ok: false, reason: 'Choix inconnu' });
		if (participant.room !== poll.room) return ack({ ok: false, reason: "Vous n'êtes pas dans la salle" });
		for (const vote of votes) {
			if (vote.pollId === poll.id && vote.pseudo === participant.pseudo) {
				return ack({ ok: false, reason: 'Vous avez déjà voté' });
			}
		}

		votes.push({ pollId: poll.id, pseudo: participant.pseudo, choice });
		ack({ ok: true });

		const data = { pollId: poll.id, results: getResults(poll) };
		io.to(poll.room).emit('poll:results', data);
		admin.emit('poll:results', data);
	});

	socket.on('disconnect', () => {
		participants.delete(socket.id);
		if (participant.room) sendMembers(participant.room);
		console.log('Parti :', participant.pseudo);
	});
});

const admin = io.of('/admin');

admin.use((socket, next) => {
	const token = socket.handshake.auth.token;
	if (!token || token !== process.env.ADMIN_TOKEN) {
		return next(new Error('Unauthorized'));
	}
	next();
});

admin.on('connection', (socket) => {
	console.log('Animateur connecté :', socket.id);

	socket.emit('room:list', ROOMS);

	socket.on('poll:open', ({ room, question, choices }: { room: string; question: string; choices: string[] }, ack: (response: { ok: boolean; reason?: string }) => void) => {
		if (!ROOMS.includes(room)) return ack({ ok: false, reason: 'Salle inconnue' });
		if (!question || question.trim() === '') return ack({ ok: false, reason: 'Question vide' });
		if (choices.length < 2 || choices.length > 4) {
			return ack({ ok: false, reason: 'Il faut entre 2 et 4 choix' });
		}
		for (const poll of polls) {
			if (poll.room === room && poll.open) {
				return ack({ ok: false, reason: 'Un sondage est déjà ouvert dans cette salle' });
			}
		}

		const poll: Poll = { id: polls.length + 1, room, question, choices, open: true };
		polls.push(poll);
		ack({ ok: true });
		io.to(room).emit('poll:new', poll);
		admin.emit('poll:new', poll);
	});

	socket.on('poll:close', (pollId: number) => {
		const poll = polls.find((poll) => poll.id === pollId);
		if (!poll || !poll.open) return;

		poll.open = false;
		const data = { pollId: poll.id, results: getResults(poll) };
		io.to(poll.room).emit('poll:closed', data);
		admin.emit('poll:closed', data);
	});
});
