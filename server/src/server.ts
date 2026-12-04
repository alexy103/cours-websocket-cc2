import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3001;
export const server = app.listen(PORT, () => {
	console.log(`Server is running on port ${PORT}`);
});

const io = new Server(server, {
	cors: { origin: '*' },
});

io.on('connection', (socket) => {
	console.log('Connecté :', socket.id);

	socket.on('disconnect', () => {
		console.log('Parti :', socket.id);
	});
});
