# DBD-super-normal

Terror assimétrico 1 × 5 no navegador: 5 sobreviventes consertam geradores e fogem; 1 assassino caça e pendura nos ganchos. Até 6 jogadores por sala; vagas vazias viram bots. O `servidor.js` é a autoridade da partida.

## Estrutura

| Caminho | Para quê |
|---|---|
| `index.html` | página do jogo (telas e menus) |
| `css/estilo.css` | visual da interface |
| `js/*.js` | código do jogo em partes; `js/ordem.json` define a ordem. O servidor junta tudo em `jogo.js` |
| `js/01…07` | regras compartilhadas (mapa, servidor da partida, navegação, bots), entre `/*<<COMPARTILHADO*/` e `/*COMPARTILHADO>>*/` |
| `js/09…16` | renderização e modelos 3D (Ghostface, sobreviventes, Rain, Caçadora, geradores, armários, paletes, ganchos) |
| `js/17…20` | áudio, cliente/controles e online |
| `assets/*.txt` | dados dos modelos 3D e texturas (base64) |
| `servidor.js` | servidor Node.js sem dependências |

## Rodar

`node servidor.js` (porta 8080) ou no Render com Start Command `node servidor.js`. Abra `http://IP:8080`.
