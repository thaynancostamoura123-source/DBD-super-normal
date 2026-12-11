# Distrito Sombrio

Terror assimétrico 1 × 5 no navegador: 5 sobreviventes consertam geradores e fogem; 1 assassino caça e pendura nos ganchos. Até 6 jogadores por sala; vagas vazias viram bots.

O `servidor.js` é a autoridade da partida (60 passos/s, estado enviado 20×/s): ataques, reparos, testes de habilidade, capturas, resgates, ganchos, janelas, paletes, geradores, armários e portões são decididos no servidor. Os jogadores só enviam intenções.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `Distrito Sombrio.html` | o jogo (cliente) e as regras da partida |
| `servidor.js` | servidor multiplayer em Node.js, sem dependências; lê as regras do HTML |
| `package.json` | diz ao Render que é um projeto Node e como iniciar |
| `render.yaml` | opcional, para criar o serviço como "Blueprint" no Render |

Todos ficam na raiz do repositório (sem pastas).

## 1. Subir para o GitHub (dá para fazer pelo celular)

1. Extraia o `.zip` (no Android: app *Arquivos* › toque no zip › *Extrair*).
2. Entre em [github.com](https://github.com), faça login e toque em **+** › **New repository**.
3. Nome: `distrito-sombrio`. Pode ser público ou privado. **Não** marque "Add a README". Toque em **Create repository**.
4. Na página do repositório vazio, toque em **uploading an existing file**. (Se não aparecer, abra o menu do Chrome e marque *Site para computador*.)
5. Selecione os 5 arquivos extraídos e toque em **Commit changes**.

## 2. Publicar no Render

1. Entre em [render.com](https://render.com) e crie a conta com **GitHub** (já conecta as duas).
2. No painel: **+ New** › **Web Service** › escolha o repositório `distrito-sombrio` (se não aparecer, toque em *Configure GitHub* e libere o acesso a ele).
3. Preencha:
   - **Language:** Node
   - **Branch:** main
   - **Region:** Virginia (US East), a mais perto do Brasil
   - **Build Command:** `npm install`
   - **Start Command:** `node servidor.js`
   - **Instance Type:** Free
4. Toque em **Deploy Web Service** e espere aparecer **Live**. O link do jogo fica no topo, algo como `https://distrito-sombrio.onrender.com`.

(Alternativa: **+ New** › **Blueprint** e escolher o repositório; o `render.yaml` já tem essas configurações.)

## 3. Jogar

1. Todos abrem o link do Render no navegador do celular ou do computador.
2. **Jogar online** › escreva seu nome.
3. Um jogador toca em **Criar sala** e passa o código de 4 letras; os outros digitam o código e tocam em **Entrar na sala**.
4. Cada um escolhe Sobrevivente ou Assassino e o personagem. O anfitrião escolhe a dificuldade dos bots e inicia.

**Jogar contra bots** funciona sem ninguém mais na sala.

## Bom saber (plano gratuito do Render)

- O servidor **dorme depois de 15 minutos sem ninguém conectado**. A primeira pessoa que abrir o link espera cerca de 1 minuto até o jogo carregar. Durante a partida ele não dorme.
- O Render pode reiniciar o serviço gratuito a qualquer momento; se isso acontecer no meio de uma partida, ela é perdida e todos voltam ao menu.
- São 750 horas gratuitas por mês por conta (com o serviço dormindo, as horas não contam).
- Cada jogador recebe cerca de 40 KB/s durante a partida (uns 25 MB a cada 10 minutos). Isso conta no tráfego de saída da conta do Render e no plano de dados de quem joga no 4G.
- Os servidores do Render ficam fora do Brasil: espere um ping de ~120–200 ms. O jogo prevê o seu movimento e compensa o ping nos testes de habilidade, mas os golpes do assassino chegam com esse atraso.

## Atualizar o jogo

Envie a nova versão dos arquivos para o repositório com os mesmos nomes (**Add file** › **Upload files**). O Render publica sozinho em 1–2 minutos.

## Rodar em casa, sem Render

Com Node.js 18+: `node servidor.js` na pasta dos arquivos e abra o endereço `http://IP:8080` que aparece no terminal (todos na mesma rede Wi-Fi).
