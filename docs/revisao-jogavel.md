# Revisão jogável de Linha Viva

Em 17 de dezembro de 2026, o roteiro de combate concluiu as sete ondas de Porto Âmbar nas 18 combinações de arena, dispositivo e frequência da câmera. O teste percorre os comandos de entrada, a câmera, o controlador de movimento, a colisão e o combate. O ensaio no Chrome também passou pelas pausas de impacto, pelo reaparecimento e pelo registro da vitória.

## Exploração livre e treino em movimento

Na cidade, use **B** para chamar ou dispensar máquinas. Com teclado ou controle, também é possível abrir **Pausa** e escolher **Chamar máquinas** ou **Dispensar máquinas**. O treino acompanha Íris enquanto ela explora, sem cronômetro, ondas obrigatórias ou registro de vitória. Dispensar o grupo retira os projéteis e a trava de mira e conserva posição, carga e vida.

Na rua ou numa cobertura com espaço há um Rastreador e uma Vespa. Após uma baixa terrestre, o próximo adversário no chão alterna entre o Bastião e o Rastreador. Nos cabos e sobre a água, duas Vespas podem acompanhar Íris. Ao mudar de altura ou bairro, o sistema procura uma nova posição com espaço livre e linha de visão. A reposição conserva a fração de vida restante quando o adversário anterior ainda estava vivo. Se os dois forem destruídos, há pelo menos quatro segundos para se recuperar.

As opções de carga ilimitada e invulnerabilidade são independentes e começam desligadas em cada sessão. A primeira mantém a carga em 100% e conserva a cadência de tiro e o intervalo da onda. A segunda mantém a vida em 100% e conserva a direção do dano, a reação ao impacto e o recuo. Ambas ficam suspensas nas provas e arenas e voltam a valer na exploração.

Os três desafios de arena começam por escolha no mapa. Cruzar uma praça durante a exploração não ativa combate. Vencer, dispensar as máquinas ou ficar a mais de 35 m do centro por mais de 5 s encerra o desafio. Para repeti-lo, escolha a arena no mapa novamente.

### Verificação em CPU

Execute `node --import tsx --test tests/combat.sparring.test.ts`. Foram 15 testes a 120 Hz. As 692 combinações de posição e orientação cobriram os 14 destinos, os pontos médios dos 158 cabos e a baía em quatro direções. Houve dois adversários com espaço e linha de visão em cada configuração. Uma travessia de mais de 100 m nos fios verificou o deslocamento dos mesmos adversários entre passos. Os outros cenários cobriram veículos reais do jogo, paredes, bordas de cobertura, recuperação, troca de alvo, absorção, Ascensão, opções de treino e encerramento das arenas. Esta rodada verificou a simulação e não mediu o desempenho gráfico.

## Correções verificadas

| Prioridade | Reprodução e efeito | Verificação |
| --- | --- | --- |
| Alta | Girar a câmera e disparar no mesmo quadro combinava a direção nova com a posição antiga. No Mercado, um giro de 0,30 rad sem assistência ou 0,50 rad com assistência consumia 9 de carga e deixava o Rastreador com 66 de vida, a cerca de 1 pixel do centro em 1280 × 720. | `src/camera.ts:76–125` e `Game.advance` calculam o raio do passo atual usando a mesma geometria e colisão do desenho. No Chrome, os giros de 0, 0,16, 0,30 e 0,50 rad acertaram nas duas configurações de assistência. Cada tiro deixou o alvo com 42 de vida. |
| Alta | Sair da arena por mais de 5 s a mais de 35 m podia conservar a mira em uma máquina removida. Em (−4, 0, 52), travar e atirar no primeiro Rastreador do Mercado iniciava o combate. Após a expiração, o disparo seguinte podia acertar a unidade antiga e deixar as novas com 66, 66 e 45 de vida. | `Combat.targetAt` e `Combat.step` invalidam referências descartadas. O teste confirma que a trava cai ao expirar e que o próximo acerto pertence à nova onda. |
| Média | Uma parede atrás de Íris reduzia a distância da câmera sem compensar a posição lateral usada pela trava. Com alvo a 4 m, o desvio horizontal chegou a 240, 173 e 76 pixels em 1920 × 1080, para paredes a 0,321, 0,70 e 1,40 m. | `src/camera.ts:144,162` usa o afastamento lateral medido. Após 1 s de estabilização com zoom e sem trepidação, o erro ficou abaixo de 0,1 pixel nos dois ombros. |

O raio de combate usa a orientação escolhida pelo jogador antes da trepidação visual. Vários passos no mesmo quadro consultam o estado previsto sem avançar novamente o zoom e a suavização. Um teste gira de lado para uma parede, consulta quatro raios a 120 Hz e compara o último com a posição exibida a 30 Hz.

## Combate e dificuldade

Para repetir os 35 casos de integração, execute `node --import tsx --test tests/battle.integration.test.ts`. A simulação avança a 120 Hz. No roteiro das ondas, a câmera recebe atualização a 30, 60 ou 120 Hz. Cada arena começa na posição de viagem rápida. Após a partida, só os controles conduzem a personagem. O roteiro gira procurando uma máquina, tenta travar a cada 100 ms, avança até 2 m, dispara a partir de 3,3 m e tenta um golpe a cada 200 ms de perto. No controle virtual, R3 trava, R2 é pressionado a 57% e o botão quadrado aplica o golpe.

| Arena | Ondas | Rastreadores / Vespas / Bastiões | Cronômetro no teste Node | Menor vida antes da vitória | Tempo até derrota sem agir |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mercado | 2 | 4 / 2 / 0 | 7,18–7,91 s | 90 | 8,33 s |
| Docas | 2 | 2 / 3 / 1 | 8,71–9,52 s | 90 | 11,88 s |
| Usina | 3 | 4 / 3 / 3 | 15,82–17,52 s | 42,5 | 8,68 s |

Os tempos descrevem uma sequência automatizada com reações rápidas. A Usina foi a única arena em que esse roteiro chegou a menos da metade da vida. Ficar parado nas Docas dá mais tempo para reagir do que no Mercado. Duas Vespas e só um Rastreador entram na primeira onda das Docas.

## Aproximação e contato no corpo a corpo

O comando `node --import tsx --test tests/combat.lunge.test.ts` reproduz o combo do Mercado sem renderização. A câmera começa em 0,52 rad. Segure W e Shift até 0,52 s e pressione F em 0,50, 0,87 e 1,27 s. No teste de física a 120 Hz, cada entrada vale no primeiro passo em que seu tempo foi alcançado, sem contar a pausa visual nos impactos.

Antes do ajuste, Íris já estava a 29 cm do centro do Rastreador no primeiro soco. A corrida continuava por inércia. No passo 64, os centros chegaram a 3,8 cm e trocaram de lado. `Combat.blockRun` agora freia apenas a componente de velocidade que aproxima Íris das máquinas terrestres. A distância frontal mínima ficou em 93,8 cm. Os golpes continuaram causando 29, 29 e 8 de dano nos passos 78, 123 e 178.

Uma segunda tentativa soltou a corrida logo após o primeiro soco, aos 0,25 s. Antes, o avanço imediato de 1,09 m somava-se à corrida e deslocava Íris 1,18 m em um só passo. `Combat.lunge` distribui o avanço até os 42% da animação em que há contato. O deslocamento máximo caiu para 11,7 cm por passo, com até 8,9 cm de avanço automático nessa tentativa. A direção é definida no início do golpe. O avanço encurta quando o alvo se aproxima e para diante de obstáculos ou na beira da laje.

Os nove testes incluem deslocamento lateral, recuo, perda de contato com o chão, barreira baixa, teto, interrupção e encadeamento dos três golpes. O roteiro das arenas manteve as 18 vitórias. O tempo médio das seis combinações por arena passou de 7,74 s para 7,56 s no Mercado, permaneceu em 9,21 s nas Docas e passou de 16,37 s para 16,62 s na Usina.

## Ensaio no Chrome

O Playwright abriu `/tools/lab.html` em Chrome sem janela, com área de 1280 × 720. O laboratório expõe a simulação e a cena. A interface final fica fora desse ensaio.

- Com eventos de teclado e mouse no navegador, Shift + W levou Íris da gráfica até o cabo. Soltar as teclas permitiu parar. Pausar com P, soltar W e retomar manteve a posição. A mira, o tiro, a liberação do ponteiro na pausa e o salto seguido de F funcionaram. O console não registrou erros.
- Para acelerar os confrontos, o ensaio chamou `Game.frame` com intervalos controlados e suspendeu apenas `Game.draw` durante os lotes. As 18 combinações terminaram com vitória. O relógio da arena marcou 7,49–7,88 s no Mercado, 8,78–10,48 s nas Docas e 15,46–18,06 s na Usina. As diferenças em relação ao teste Node incluem as pausas curtas após impactos e a sequência de ações nos quadros seguintes. Essas medições não avaliam o desempenho da GPU.
- Nas três derrotas por inatividade, Íris voltou após 2,25 s ao centro da arena com vida e carga em 100, sem trava, projéteis ou golpes pendentes. Durante a derrota, manter W, F e o botão de disparo pressionados não injetou comandos na volta.
- O teste de pausa alternou F e botão central do mouse, passou para um controle virtual e soltou os gatilhos durante a pausa. A retomada não repetiu a entrada e o mouse voltou a disparar. A conexão, os gatilhos e os eixos do DualSense foram simulados. Vibração e comportamento do dispositivo físico continuam sem validação.

## Troca de alvo e direção dos ataques

Com a mira travada por X ou R3, use as setas horizontais, a roda do mouse ou uma puxada lateral do analógico direito. Rolar para cima escolhe a esquerda e para baixo escolhe a direita. Volte o analógico ao centro para trocar novamente. Ao destravar, o analógico e as setas voltam a girar a câmera.

Em `Combat.adjacentTarget`, o jogo escolhe a máquina viva da mesma arena mais próxima na direção horizontal pedida, pela perspectiva da câmera. A seleção inclui as laterais fora do enquadramento, dentro de 58 m e com linha de visão livre desde a câmera e o peito de Íris. Sem candidato, o alvo atual permanece. Se a troca coincidir com um tiro, ele já sai para o novo alvo. Destravar tem prioridade sobre trocar.

O teste do Mercado cobre as duas direções, as três entradas e cinco frequências de imagem simuladas (30, 60, 120, 144 e 240 Hz). As 30 combinações confirmaram uma única troca e a retomada do giro livre. Em Chrome com `/?qa`, X travou o Rastreador à frente, a roda para cima selecionou a Vespa, a seta direita voltou ao Rastreador e a alavanca direita mantida por 40 quadros escolheu o outro Rastreador uma vez. R3 desfez a trava.

Um projétil que chegava exatamente ao centro da personagem podia perder a direção de recuo. Em `Combat.updateShots`, o vetor de chegada agora usa um ponto 4 m antes do contato na trajetória. As faíscas permanecem no contato real. O teste em `tests/combat.test.ts` verifica o recuo forte em dois eixos e na diagonal, com 5,5 m/s na horizontal e 3 m/s para cima.

Com Íris parada no Mercado por 5,025 s, os avisos mostraram o Rastreador a 130,6° à direita e a Vespa a 135° à esquerda, medidos a partir do topo da tela. As duas posições coincidiram com os ângulos das máquinas em relação à câmera. Aos 5,942 s o marcador vermelho apontou para o golpe do Rastreador a 130,6°. A leitura veio da posição dos indicadores no navegador, com conferência visual das capturas.

## Câmera perto de paredes

Em (−18, 0, 46,2), olhando para o Mercado e travando com X sem zoom, o ombro cobria o Rastreador mesmo com a mira centrada. Em `src/camera.ts:92–121`, a câmera tenta preservar o afastamento lateral, desliza até encontrar espaço livre e verifica o trajeto até Íris. A distância lateral passou de 20 para 49 cm no cenário testado. O Chrome mostrou a máquina inteira no centro da tela. As capturas locais são `output/review/08-parede.png` e `output/review/08-parede-ajuste.png`.

Em uma quina apertada, a colisão limita o deslocamento. O teste em `tests/camera.test.ts` gira a câmera em incrementos de 0,01 rad diante de uma parede a 1,20 m e verifica que nenhum passo move o olho mais de 10 cm ou atravessa a parede.

## Potência do impacto aéreo

Antes do ajuste, tocar Espaço e pressionar F no passo seguinte eliminava ambas as Vespas e deixava os dois Rastreadores com 9 de vida na primeira onda da Usina. Agora, `src/motion/controller.ts:123–128,269` mede a descida desde o ponto mais alto do salto. Planeio e esquiva aérea preservam a medição. Uma nova superfície de apoio, um fio ou um teleporte inicia outra medição. O valor só fica disponível no passo do contato.

Em `src/combat/index.ts`, a potência sobe com a raiz quadrada da altura e alcança o máximo aos 8 m. A altura altera raio, dano, empurrão, atordoamento, vibração, trepidação e duração da pausa de impacto. A onda elétrica acionada por E tem ajuste próprio.

| Queda medida na Usina | Potência | Raio | Vida de cada Rastreador | Vida de cada Vespa |
| --- | ---: | ---: | ---: | ---: |
| 8,74 cm | 24% | 2,92 m | 66 | 45 |
| 2,16 m | 59% | 5,39 m | 25 | 45 |
| 9 m | 100% | 8,25 m | 5 | 0 |

O Chrome mediu as três situações a partir do centro da arena. Os inimigos se aproximam durante o salto. Os testes de movimento também verificam que uma queda interrompida pelo cabo a 7,90 m inicia outra descida a partir desse cabo e que o teleporte cancela a altura anterior.

## Partidas nas três arenas com a interface final

Execute `node tools/combat/arenas.mjs` na raiz do projeto. O roteiro abre o Chrome com `--force-high-performance-gpu` em um perfil temporário e um servidor Vite exclusivo na porta 5257, sem monitoramento de arquivos. O endereço `/?qa` expõe a instância de `Game` da aplicação. Cada tentativa começa pela mesma viagem rápida do mapa. Depois disso, o roteiro só envia entradas de jogador. Os eventos de combate fornecem as contagens de acertos, golpes e disparos. A vida mínima é medida ao longo da partida porque concluir uma arena restaura a vida.

| Opção | Uso |
| --- | --- |
| Sem opções | 12 estratégias nas três arenas, com intervalos de quadro de 1/60 s e física a 120 Hz. Mantém animação, trânsito, colisões, pausas de impacto e HUD. Pula apenas o envio final de cada quadro à GPU. |
| `--no-assist` | Desliga a assistência no menu de controles antes da viagem. A trava manual continua disponível. |
| `--pulse` | Compara E parado, E com aproximação e E combinado com tiros e golpes. |
| `--live` | Joga a sequência mista no ciclo de quadros e na renderização normais do navegador. Acrescente `--pulse` para incluir a onda elétrica. |
| `--edge` | Corre para a esquerda com Shift + A por 3 s e então trava e dispara sem caminhar. |

O roteiro misto procura a máquina com a trava do jogo. A cada 200 ms, estima a distância ao alvo travado arredondando-a para metros inteiros. Avança se a distância ultrapassa 2 m, mira e atira acima de 3 m e tenta golpes de perto. O roteiro lento decide a cada 400 ms. O roteiro com a onda usa E na abertura e volta a usá-lo com a habilidade pronta no HUD e o alvo a até 6 m. Nenhum deles consulta o tempo restante do ataque inimigo. As Vespas usam o relógio contínuo da sessão para sua órbita. Compare os resultados de cada opção na ordem indicada.

| Estratégia na série completa | Largo do Mercado | Pátio das Docas | Praça da Usina |
| --- | ---: | ---: | ---: |
| Mista, teclado e mouse | 8,68 s | 11,39 s | 19,05 s |
| Mista, DualSense virtual | 8,08 s | 9,39 s | 18,02 s |
| Mista, resposta de 400 ms | 10,63 s | 11,38 s | 22,47 s |
| Tiro com trava, sem andar | 11,50 s | 16,39 s | Derrota na 2ª onda |
| Tiro com trava e passo lateral | 11,70 s | 14,82 s | Derrota na 3ª onda |
| Avanço e golpes, sem atirar | 18,88 s | 19,54 s | Derrota na 3ª onda |

Ao passar de 200 a 400 ms no teclado, a vida mínima caiu de 100 para 74,3 no Mercado, de 80 para 46,1 nas Docas e de 60,1 para 41,7 na Usina. O roteiro misto completou as sete ondas e eliminou as 22 máquinas em ambos os ritmos. Com renderização normal e a onda elétrica, o Chrome registrou 10,18 s, 9,75 s e 19,43 s. O trecho de combate de `tools/qa-controls.mjs` também passou isoladamente no Mercado em 7,16 s, com disparos e golpes nas duas ondas.

### Onda elétrica

O raio de 7,6 m atingia as Vespas mesmo depois de voltarem à órbita de 7,4 m. O raio de 7,2 m ainda atinge e atordoa todo o grupo inicial a 6,8 m. Para acertar de novo as Vespas que recuaram, é preciso se aproximar ou disparar. A onda continua custando 35 e preserva dano, empurrão e intervalo de 1,9 s. Durante esse intervalo, a recuperação passiva espera. Um golpe que acerta devolve 12, a absorção da caixa fornece 27 em meio segundo e o cabo continua fornecendo 36 por segundo.

| Ensaio `--pulse` | Mercado | Docas | Usina |
| --- | ---: | ---: | ---: |
| Antes, só E parado | Vitória em 13,91 s | Vitória em 20,91 s | Derrota na 3ª onda |
| Depois, só E parado | Derrota na 1ª onda | Derrota na 1ª onda | Derrota na 1ª onda |
| Depois, E com avanço | Vitória em 25,11 s | Derrota na 2ª onda | Derrota na 2ª onda |
| Antes, onda com tiros e golpes | 9,65 s | 9,34 s | 18,66 s |
| Depois, onda com tiros e golpes | 8,82 s | 9,74 s | 19,43 s |
| Menor vida nessa última sequência | 100 | 90 | 57,9 |

Os dois estados da assistência deram os mesmos resultados nessa tabela. A combinação conservou o Mercado acessível e exigiu mais ação na Usina, com 12 contatos de golpes e cinco ondas elétricas. Os testes em `tests/battle.integration.test.ts` e `tests/combat.test.ts` cobrem o grupo inicial, a retirada das Vespas, a espera após um tiro e a recuperação por golpe, cabo e absorção.

### Usar a onda durante um disparo

Com o disparo mantido, um toque de 100 ms em E ou R1 durante a animação do tiro se perdia. A 120 Hz, apenas o toque iniciado no 25º passo após o disparo funcionava, embora o indicador da onda mostrasse carga suficiente e a recarga concluída nos 25 passos.

Agora `Combat.handleInput` guarda um único pedido válido até o disparo atual terminar. A onda tem prioridade sobre o próximo tiro e sobre a absorção mantida. O golpe corpo a corpo tem prioridade sobre a onda. A energia só é debitada quando a onda sai. Um toque sem carga ou durante a recarga não fica pendente. Dano leve preserva o disparo em andamento. Pausar, entrar em prova, viajar, perder o confronto, usar um impulso, mergulhar ou transpor uma borda cancela os pedidos pendentes.

Execute `node --import tsx --test tests/combat.pulse.test.ts` para repetir a verificação sem GPU. Nas 25 posições do toque no teclado e nas 25 do DualSense virtual, o primeiro tiro saiu no passo 0, a onda no 25 e o disparo seguinte no 88. O teste com dois toques durante o mesmo disparo confirmou uma única onda mesmo após o fim da recarga.

### Assistência, avisos e distância

Nas duas séries completas de 36 partidas, os resultados só divergiram no roteiro sem trava. Esse roteiro gira apenas na horizontal e dispara quando a mira indica alvo. Com assistência venceu Mercado e Docas e caiu na terceira onda da Usina. Sem assistência, deixou as Vespas vivas nas três primeiras ondas. Essa limitação do roteiro evidencia a importância de corrigir a altura da mira ao jogar sem ajuda.

O HUD indicou corretamente as ondas e manteve ocultos o fantasma e a diferença de tempo das provas. Dos 407 impactos recebidos nas 72 partidas, todos tiveram pelo menos uma exclamação de ataque ou um arco de aviso nos 400 ms anteriores. A contagem mede presença de aviso e pode incluir outro atacante. Todos os 381 impactos não fatais exibiram a indicação vermelha. A conferência de ângulos no Mercado está descrita acima.

No ensaio `--edge`, Íris chegou a 28,9 m do centro. Venceu em 11,52 s, 16,82 s e 43,91 s, com vida mínima de 100, 70 e 80. A patrulha fica a até 12 m do centro e os Bastiões atacam a até 14 m. Nessa distância, só as Vespas podiam revidar. Mantivemos o limite de saída de 35 m e os 5 s de tolerância para permitir o combate de longo alcance. Na Usina, a estratégia levou mais do dobro do tempo da sequência mista.
