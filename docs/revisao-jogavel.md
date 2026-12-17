# Revisão jogável de Linha Viva

Em 17 de dezembro de 2026, o roteiro de combate concluiu as sete ondas de Porto Âmbar nas 18 combinações de arena, dispositivo e frequência da câmera. O teste percorre os comandos de entrada, a câmera, o controlador de movimento, a colisão e o combate. O ensaio no Chrome também passou pelas pausas de impacto, pelo reaparecimento e pelo registro da vitória.

## Correções verificadas

| Prioridade | Reprodução e efeito | Verificação |
| --- | --- | --- |
| Alta | Girar a câmera e disparar no mesmo quadro combinava a direção nova com a posição antiga. No Mercado, um giro de 0,30 rad sem assistência ou 0,50 rad com assistência consumia 9 de carga e deixava o Rastreador com 66 de vida, a cerca de 1 pixel do centro em 1280 × 720. | `src/camera.ts:76–125` e `Game.advance` calculam o raio do passo atual usando a mesma geometria e colisão do desenho. No Chrome, os giros de 0, 0,16, 0,30 e 0,50 rad acertaram nas duas configurações de assistência. Cada tiro deixou o alvo com 42 de vida. |
| Alta | Sair da arena por mais de 5 s a mais de 35 m podia conservar a mira em uma máquina removida. Em (−4, 0, 52), travar e atirar no primeiro Rastreador do Mercado iniciava o combate. Após a expiração, o disparo seguinte podia acertar a unidade antiga e deixar as novas com 66, 66 e 45 de vida. | `src/combat/index.ts:211,434` invalida referências descartadas. O teste confirma que a trava cai ao expirar e que o próximo acerto pertence à nova onda. |
| Média | Uma parede atrás de Íris reduzia a distância da câmera sem compensar a posição lateral usada pela trava. Com alvo a 4 m, o desvio horizontal chegou a 240, 173 e 76 pixels em 1920 × 1080, para paredes a 0,321, 0,70 e 1,40 m. | `src/camera.ts:144,162` usa o afastamento lateral medido. Após 1 s de estabilização com zoom e sem trepidação, o erro ficou abaixo de 0,1 pixel nos dois ombros. |

O raio de combate usa a orientação escolhida pelo jogador antes da trepidação visual. Vários passos no mesmo quadro consultam o estado previsto sem avançar novamente o zoom e a suavização. Um teste gira de lado para uma parede, consulta quatro raios a 120 Hz e compara o último com a posição exibida a 30 Hz.

## Combate e dificuldade

Para repetir os 31 casos de integração, execute `node --import tsx --test tests/battle.integration.test.ts`. A simulação avança a 120 Hz. No roteiro das ondas, a câmera recebe atualização a 30, 60 ou 120 Hz. Cada arena começa na posição de viagem rápida. Após a partida, só os controles conduzem a personagem. O roteiro gira procurando uma máquina, tenta travar a cada 100 ms, avança até 2 m, dispara a partir de 3,3 m e tenta um golpe a cada 200 ms de perto. No controle virtual, R3 trava, R2 é pressionado a 57% e o botão quadrado aplica o golpe.

| Arena | Ondas | Rastreadores / Vespas / Bastiões | Cronômetro no teste Node | Menor vida antes da vitória | Tempo até derrota sem agir |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mercado | 2 | 4 / 2 / 0 | 7,27–7,91 s | 90 | 8,33 s |
| Docas | 2 | 2 / 3 / 1 | 8,71–9,52 s | 90 | 11,88 s |
| Usina | 3 | 4 / 3 / 3 | 15,82–17,22 s | 38,7 | 8,68 s |

Os tempos descrevem uma sequência automatizada com reações rápidas. A Usina foi a única arena em que esse roteiro chegou a menos da metade da vida. Ficar parado nas Docas dá mais tempo para reagir do que no Mercado. Duas Vespas e só um Rastreador entram na primeira onda das Docas.

## Ensaio no Chrome

O Playwright abriu `/tools/lab.html` em Chrome sem janela, com área de 1280 × 720. O laboratório expõe a simulação e a cena. A interface final fica fora desse ensaio.

- Com eventos de teclado e mouse no navegador, Shift + W levou Íris da gráfica até o cabo. Soltar as teclas permitiu parar. Pausar com P, soltar W e retomar manteve a posição. A mira, o tiro, a liberação do ponteiro na pausa e o salto seguido de F funcionaram. O console não registrou erros.
- Para acelerar os confrontos, o ensaio chamou `Game.frame` com intervalos controlados e suspendeu apenas `Game.draw` durante os lotes. As 18 combinações terminaram com vitória. O relógio da arena marcou 7,49–7,88 s no Mercado, 8,78–10,48 s nas Docas e 15,46–18,06 s na Usina. As diferenças em relação ao teste Node incluem as pausas curtas após impactos e a sequência de ações nos quadros seguintes. Essas medições não avaliam o desempenho da GPU.
- Nas três derrotas por inatividade, Íris voltou após 2,25 s ao centro da arena com vida e carga em 100, sem trava, projéteis ou golpes pendentes. Durante a derrota, manter W, F e o botão de disparo pressionados não injetou comandos na volta.
- O teste de pausa alternou F e botão central do mouse, passou para um controle virtual e soltou os gatilhos durante a pausa. A retomada não repetiu a entrada e o mouse voltou a disparar. A conexão, os gatilhos e os eixos do DualSense foram simulados. Vibração e comportamento do dispositivo físico continuam sem validação.

## Troca de alvo e direção dos ataques

Com a mira travada por X ou R3, use as setas horizontais, a roda do mouse ou uma puxada lateral do analógico direito. Rolar para cima escolhe a esquerda e para baixo escolhe a direita. Volte o analógico ao centro para trocar novamente. Ao destravar, o analógico e as setas voltam a girar a câmera.

Em `src/combat/index.ts:186–215`, o jogo escolhe a máquina viva da mesma arena mais próxima na direção horizontal pedida, pela perspectiva da câmera. A seleção inclui as laterais fora do enquadramento, dentro de 58 m e com linha de visão livre desde a câmera e o peito de Íris. Sem candidato, o alvo atual permanece. Se a troca coincidir com um tiro, ele já sai para o novo alvo. Destravar tem prioridade sobre trocar.

O teste do Mercado cobre as duas direções, as três entradas e cinco frequências de imagem simuladas (30, 60, 120, 144 e 240 Hz). As 30 combinações confirmaram uma única troca e a retomada do giro livre. Em Chrome com `/?qa`, X travou o Rastreador à frente, a roda para cima selecionou a Vespa, a seta direita voltou ao Rastreador e a alavanca direita mantida por 40 quadros escolheu o outro Rastreador uma vez. R3 desfez a trava.

Um projétil que chegava exatamente ao centro da personagem podia perder a direção de recuo. Em `src/combat/index.ts:382–383`, o vetor de chegada agora usa um ponto 4 m antes do contato na trajetória. As faíscas permanecem no contato real. O teste em `tests/combat.test.ts` verifica o recuo forte em dois eixos e na diagonal, com 5,5 m/s na horizontal e 3 m/s para cima.

Com Íris parada no Mercado por 5,025 s, os avisos mostraram o Rastreador a 130,6° à direita e a Vespa a 135° à esquerda, medidos a partir do topo da tela. As duas posições coincidiram com os ângulos das máquinas em relação à câmera. Aos 5,942 s o marcador vermelho apontou para o golpe do Rastreador a 130,6°. A leitura veio da posição dos indicadores no navegador, com conferência visual das capturas.

## Câmera perto de paredes

Em (−18, 0, 46,2), olhando para o Mercado e travando com X sem zoom, o ombro cobria o Rastreador mesmo com a mira centrada. Em `src/camera.ts:92–121`, a câmera tenta preservar o afastamento lateral, desliza até encontrar espaço livre e verifica o trajeto até Íris. A distância lateral passou de 20 para 49 cm no cenário testado. O Chrome mostrou a máquina inteira no centro da tela. As capturas locais são `output/review/08-parede.png` e `output/review/08-parede-ajuste.png`.

Em uma quina apertada, a colisão limita o deslocamento. O teste em `tests/camera.test.ts` gira a câmera em incrementos de 0,01 rad diante de uma parede a 1,20 m e verifica que nenhum passo move o olho mais de 10 cm ou atravessa a parede.

## Potência do impacto aéreo

Antes do ajuste, tocar Espaço e pressionar F no passo seguinte eliminava ambas as Vespas e deixava os dois Rastreadores com 9 de vida na primeira onda da Usina. Agora, `src/motion/controller.ts:123–128,269` mede a descida desde o ponto mais alto do salto. Planeio e esquiva aérea preservam a medição. Uma nova superfície de apoio, um fio ou um teleporte inicia outra medição. O valor só fica disponível no passo do contato.

Em `src/combat/index.ts:282–293`, a potência sobe com a raiz quadrada da altura e alcança o máximo aos 8 m. A altura altera raio, dano, empurrão, atordoamento, vibração, trepidação e duração da pausa de impacto. A onda de choque acionada por E mantém o alcance e o custo anteriores.

| Queda medida na Usina | Potência | Raio | Vida de cada Rastreador | Vida de cada Vespa |
| --- | ---: | ---: | ---: | ---: |
| 8,74 cm | 24% | 2,92 m | 66 | 45 |
| 2,16 m | 59% | 5,39 m | 25 | 45 |
| 9 m | 100% | 8,25 m | 5 | 0 |

O Chrome mediu as três situações a partir do centro da arena. Os inimigos se aproximam durante o salto. Os testes de movimento também verificam que uma queda interrompida pelo cabo a 7,90 m inicia outra descida a partir desse cabo e que o teleporte cancela a altura anterior.
