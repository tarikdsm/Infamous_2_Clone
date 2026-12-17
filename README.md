# Linha Viva

**[Jogar agora no navegador](https://tarikdsm.github.io/Infamous_2_Clone/)** · [Controles](#controles) · [Executar no computador](#como-jogar-localmente)

![Íris sobre os fios de Porto Âmbar](public/art/porto.webp)

Jogo de ação em terceira pessoa para navegador. Vista a jaqueta de Íris, atravesse os fios de Porto Âmbar, escale fachadas e use descargas elétricas contra máquinas de treinamento.

Este primeiro distrito é uma área livre para testar a movimentação, a câmera e o combate. O cenário, a protagonista e a identidade visual são originais. A campanha fica para uma fase posterior.

## Primeiros passos

- Na cobertura da Gráfica Estrela, siga a faixa amarela para entrar no primeiro cabo. Acelere e aponte para a rua que deseja seguir antes do cruzamento. Solte a direção para parar. Use o impulso na direção do cabo para ganhar velocidade ou aponte para o lado para sair.
- Corra em direção a um prédio ou poste para subir. Mantenha o salto pressionado durante a descida para planar. Para descer sem se prender a novos apoios, segure **C** ou **L1**.
- Abra o mapa, selecione o Largo do Mercado e experimente o combate. Um ataque do alto tem mais alcance e força. A onda elétrica afasta máquinas próximas. Recupere carga nos fios, nos postes ou em uma das 32 caixas elétricas sinalizadas.
- Encontre 20 células, complete três provas cronometradas e vença três arenas. As preferências, células, arenas concluídas e melhores tempos ficam no armazenamento local deste navegador.
- Volte à prova para correr com o fantasma de sua melhor volta. Cada arco mostra a diferença de tempo. Em **Opções → Controles** você pode ocultá-lo. Só ficam gravadas as trajetórias de até três minutos.

## Como jogar localmente

Use um navegador de computador com WebGL 2 e aceleração gráfica. Para construir a partir do código, use Node.js 24 ou posterior com npm.

**Windows com GPU dedicada.** Abra [Jogar.cmd](Jogar.cmd) na pasta do projeto. Na primeira execução ele instala as dependências. A cada partida, prepara a versão portátil e abre o jogo em uma janela do Chrome ou do Edge. O lançador pede a GPU de alto desempenho e usa um perfil do jogo em `%LOCALAPPDATA%\Linha Viva`. Ele mantém o perfil normal e as configurações do Windows intactos. O canto inferior direito do menu inicial identifica a GPU que o navegador disponibilizou e o nível de qualidade. Na GeForce RTX 3070 o modo automático escolhe Ultra.

**Versão portátil.** Use `npm run portable` após `npm ci`. Copie os arquivos `output/Linha-Viva.html` e `output/Jogar-RTX.cmd` juntos. O atalho funciona sem Node e sem servidor. Também dá para abrir somente o HTML em outros sistemas. Marcadores, recordes e preferências podem variar entre perfis, endereços e caminhos de arquivo.

**Versão para servidor local.** Use os comandos abaixo em qualquer sistema com Node.js.

```sh
npm ci
npm run build
npm run check:dist
npm run play
```

O servidor usa apenas a interface local em `127.0.0.1`. Nesse modo, mantenha a janela do terminal aberta durante a sessão. O jogo não exige chaves de API. As músicas, os céus e as fontes são distribuídos com ele.

## Controles

Conecte um controle compatível com o mapeamento padrão de Gamepad e pressione um botão com a aba do jogo em foco. Se o som estiver bloqueado pelo navegador, pressione **U**. A vibração depende do navegador e do driver.

| Ação | Teclado e mouse | PlayStation | Xbox |
| --- | --- | --- | --- |
| Andar, escalar, atravessar fios | WASD | Analógico esquerdo | Analógico esquerdo |
| Câmera | Mouse ou setas | Analógico direito | Analógico direito |
| Correr e acelerar | Segurar Shift | L3 alterna | LS alterna |
| Saltar e planar | Espaço | ✕ | A |
| Soltar ou ignorar apoio | C ou Ctrl | L1 | LB |
| Impulso e esquiva | Q | ○ | B |
| Golpe ou mergulho aéreo | F ou botão central | □ | X |
| Onda elétrica | E | R1 | RB |
| Absorver carga | Segurar R | △ | Y |
| Mirar e disparar | Botões direito e esquerdo | L2 e R2 | LT e RT |
| Fixar ou liberar alvo | X | R3 | RS |
| Trocar alvo fixado | Roda do mouse ou ← → | Toque lateral no analógico direito | Toque lateral no analógico direito |
| Trocar ombro | G | Direcional → | Direcional → |
| Mapa e provas | M ou Tab | Create ou clique no painel tátil | View |
| Iniciar ou encerrar prova | T | Direcional ↑ | Direcional ↑ |
| Recuperar posição | V | Direcional ↓ | Direcional ↓ |
| Ver controles | K | Direcional ← | Direcional ← |
| Pausar | Esc ou P | Options | Menu |

**H** oculta a interface e **F3** mostra estatísticas. Nos menus, use as setas e Enter ou o analógico e o botão de salto. Para alternar abas no mapa e nas opções, use Q e E ou os botões superiores do controle.

## Desenvolvimento

```sh
npm run dev
npm run check
npm test
```

O jogo usa TypeScript, Three.js, WebGL 2 e Web Audio. A simulação avança com passos de 1/120 s. O modo automático escolhe a qualidade de partida e a resolução dinâmica reage ao custo dos quadros. Em **Opções** é possível ajustar o clima, a qualidade, as sensibilidades, a quantidade de tremor e o som.

- [Projeto](docs/projeto.md) e [plano de entrega](docs/superpowers/plans/2026-12-17-linha-viva.md)
- [Cidade](docs/cidade.md), [pedestres e aves](docs/vida.md) e [trânsito](docs/transito.md)
- [Íris](docs/heroina.md), [movimentação](docs/movimento.md) e [máquinas](docs/maquinas.md)
- [Repetição da melhor volta e tempos parciais](docs/fantasma.md)
- [Revisão de combate e câmera](docs/revisao-jogavel.md)
- [Validação dos controles no navegador](docs/qa-controles.md)
- [Origem das imagens e músicas, créditos e licenças](docs/arte.md)

O nome do repositório identifica uma referência de projeto. Linha Viva é uma criação independente, sem afiliação a franquias comerciais.
