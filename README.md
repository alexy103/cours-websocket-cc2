Lien du dépôt : https://github.com/alexy103/cours-websocket-cc2

### Lancement

```bash
cp .env.example .env

(remplir le .env)

docker compose up --build -d
```

- Page participant : http://localhost:3000
- Page animateur : http://localhost:3000/animator.html
- Serveur socket.io : http://localhost:3001

Token de test de l'animateur : **TOKEN** (variable `ADMIN_TOKEN` du .env).

#### Namespace `/` (participants)

| Événement      | Sens             | Données                                    | Description                                                                           |
| -------------- | ---------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| `room:list`    | serveur → client | `string[]`                                 | Liste des salles, envoyée à la connexion                                              |
| `room:join`    | client → serveur | `room: string`                             | Rejoint une salle et quitte l'ancienne                                                |
| `room:members` | serveur → salle  | `string[]`                                 | Pseudos des présents, à chaque arrivée, départ ou déconnexion                         |
| `poll:new`     | serveur → salle  | `Poll`                                     | Sondage ouvert, aussi envoyé à un arrivant si un sondage est ouvert                   |
| `poll:vote`    | client → serveur | `{ pollId: number, choice: string }` + ack | Vote, refusé si sondage inconnu ou clos, choix inconnu, hors de la salle ou déjà voté |
| `poll:results` | serveur → salle  | `{ pollId: number, results }`              | Résultats après chaque vote, aussi envoyés à un arrivant                              |
| `poll:closed`  | serveur → salle  | `{ pollId: number, results }`              | Sondage clos, résultats finaux                                                        |

#### Namespace `/admin` (animateur)

Connexion : `io(url + '/admin', { auth: { token } })`. Refus par `connect_error` : `Unauthorized`.

| Événement      | Sens            | Données                                                       | Description                                                                                       |
| -------------- | --------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `room:list`    | serveur → admin | `string[]`                                                    | Liste des salles, envoyée à la connexion                                                          |
| `poll:open`    | admin → serveur | `{ room: string, question: string, choices: string[] }` + ack | Ouvre un sondage, refusé si salle inconnue, question vide, pas 2 à 4 choix ou sondage déjà ouvert |
| `poll:close`   | admin → serveur | `pollId: number`                                              | Clôt un sondage                                                                                   |
| `poll:new`     | serveur → admin | `Poll`                                                        | Un sondage vient d'être ouvert                                                                    |
| `poll:results` | serveur → admin | `{ pollId: number, results }`                                 | Résultats après chaque vote                                                                       |
| `poll:closed`  | serveur → admin | `{ pollId: number, results }`                                 | Un sondage vient d'être clos, résultats finaux                                                    |
