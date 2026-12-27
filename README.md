# Rise of Kael

RPG de ação com visão de cima, feito em JavaScript puro e canvas, sem nenhuma biblioteca. Roda no navegador do computador e do celular e pode ser instalado como app (PWA), funcionando até sem internet.

> A escuridão tomou Aurin. Kael, o último portador da lanterna, precisa libertar os quatro guardiões corrompidos e descobrir o que respira no fundo do Abismo.

## O jogo

- **5 zonas:** Floresta Maldita, Caverna Sombria, Deserto das Cinzas e Castelo Sombrio, cada uma com seu chefe. Depois de zerar, vem o **Abismo Infinito**, com andares sem fim, e o **Modo Pesadelo**.
- **Chefes com duas fases:** na metade da vida, o chefe chama reforços e o cenário reage (pedras caindo, tempestade de cinzas...).
- **Combate:** combo de 3 golpes, esquiva que cancela o golpe, esquiva perfeita (câmera lenta e contra-ataque) e inimigos que avisam antes de atacar. Também há críticos, elites com modificadores e o Gnomo Ladrão.
- **Itens:** quatro raridades (comum, raro, épico, lendário), afixos, poderes lendários e encaixes de gemas. A aparência do Kael muda conforme a armadura.
- **Ferreiro Brom:** desmonta itens em minério, reforja afixos, encaixa gemas e funde 3 itens num de raridade maior.
- **Habilidades e talentos:** aprendidos com Fragmentos de Técnica e pontos de talento. Cada ramo termina em talentos especiais que mudam o jeito de jogar.
- **Missões:** as principais, mais missões extras por zona (relíquias, caçada a um inimigo com nome, escolta, defesa de santuário), desafios diários e semanais e conquistas.
- **Floresta aberta:** um mapa grande e fixo com nove lugares para descobrir (toca de lobos, cemitério, cabana, torre...), a masmorra Cripta das Raízes e o covil do Rei Slime. Você escolhe quando enfrentar o chefe.
- **Fogueiras:** curam, servem para viajar e são onde o Kael acorda se cair. Em troca, os inimigos comuns da região voltam.
- **Casa do Kael:** baú próprio, cama (escolha sair de dia ou de noite), parede com os chefes vencidos e seis melhorias.
- **Exploração:**
  - um marco feito à mão por zona (lago, ponte sobre o abismo, oásis, sala do trono);
  - um baú secreto escondido em cada zona;
  - mapa grande que se revela conforme você anda e fica guardado no save (na Floresta).
- **Mundo vivo:**
  - dia e noite na vila e na Floresta (de noite: mais perigo e mais recompensa) e clima nas zonas;
  - moradores que aparecem conforme você progride;
  - a vila muda a cada chefe vencido.
- **Extras:** bestiário, 3 espaços de save, música própria para cada zona e cada chefe (gerada na hora, sem arquivos de áudio), e opções de acessibilidade (tremor de tela, flashes, vibração).

## Controles

| Ação | Computador | Celular |
|---|---|---|
| Andar | WASD ou setas | Joystick (lado esquerdo da tela) |
| Atacar | Clique | Tocar no lado direito (mira automática) |
| Esquivar | Espaço, Shift ou botão direito | Botão de esquiva |
| Habilidades | 1, 2, 3, 4 | Botões de habilidade |
| Poção | Q | Botão de poção |
| Falar, usar, descansar | E | Tocar no personagem ou no aviso |
| Mapa grande | M | Tocar no minimapa |
| Inventário, atributos, missões | I, C, J | Botões no topo |
| Talentos, conquistas, bestiário | T, K, B | Menu de pausa |
| Pausa e som | Esc ou P, N | Botão de pausa |

## Rodar no próprio computador

O jogo precisa ser aberto por um servidor local. Abrir o `index.html` direto (com dois cliques) não funciona por causa do modo offline. Qualquer uma destas opções serve:

```bash
# Com Python
python -m http.server 8765
# depois abra http://localhost:8765
```

```bash
# Com Node.js
npx serve .
```

Ou use a extensão **Live Server** do VS Code.

## Publicar no Netlify

1. Suba esta pasta para um repositório no GitHub.
2. No Netlify, escolha **Add new site → Import an existing project** e selecione o repositório.
3. Deixe **Build command** vazio e **Publish directory** como `.` (a raiz).
4. Pronto. Não precisa de nenhum arquivo de configuração.

Também funciona no **GitHub Pages**: em *Settings → Pages*, escolha a branch `main` e a pasta `/ (root)`.

## Publicar uma atualização

O jogo guarda os arquivos no aparelho para funcionar offline. Para os jogadores receberem a versão nova:

1. Em `sw.js`, aumente o número do cache (`kael-v11` → `kael-v12`).
2. Em `index.html`, aumente o `?v=` dos arquivos (`?v=18` → `?v=19`).
3. Se criar um arquivo novo em `js/`, coloque-o também na lista `FILES` do `sw.js`.

Ao mudar o formato do save, aumente `SAVE_VERSION` em `js/config.js` e trate a conversão em `migrateSave` (`js/progress.js`), para ninguém perder o progresso.

## Estrutura

```
index.html            página do jogo
style.css             visual das janelas e menus
sw.js                 modo offline (service worker)
manifest.webmanifest  instalação como app
fonts/                fontes Cinzel e Alegreya + licenças
icons/                ícones do app
js/
  config.js       números do jogo: inimigos, itens, zonas, missões, falas
  icons.js        ícones desenhados em SVG
  progress.js     save, nível, itens, talentos, habilidades
  audio.js        efeitos sonoros e música gerados na hora
  world.js        zonas, câmera, colisão, portais
  entities.js     Kael, inimigos, chefes, combate
  events.js       eventos aleatórios das zonas
  story.js        história, falas, tutorial, conquistas
  render.js       desenho do mundo, personagens e HUD
  scenery.js      chão pintado, casas, objetos e marcos das zonas
  smith.js        ferreiro Brom
  quests.js       missões extras, desafios, 2ª fase dos chefes, moradores
  atmos.js        dia e noite, clima, névoa do mapa, baús secretos, bestiário
  moves.js        esquiva perfeita, talentos especiais e inimigos com truques
  open.js         zonas abertas: lugares, fogueiras, covil, mapa grande e masmorra
  home.js         casa do Kael e suas melhorias
  titlescene.js   cenário da tela inicial
  ui.js           janelas (inventário, loja, talentos...) e tela inicial
  input.js        teclado, mouse, toque e joystick
  main.js         laço principal do jogo
```

## Créditos

- Fonte **Cinzel**: © 2020 The Cinzel Project Authors, sob a [SIL Open Font License 1.1](fonts/OFL-Cinzel.txt).
- Fonte **Alegreya**: © 2011 The Alegreya Project Authors, sob a [SIL Open Font License 1.1](fonts/OFL-Alegreya.txt).
- Todo o resto (código, desenhos, sons e música) é gerado pelo próprio jogo, sem arquivos de terceiros.
