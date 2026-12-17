# Locomoção de Íris

O controlador está em `src/motion/`. O jogo cria um `CollisionWorld` com a planta da cidade e um `MotionController` com esse mundo. A entrada é uma intenção em coordenadas globais, projetada no plano XZ.

## Referencial e simulação

- Uma unidade vale um metro. O eixo Y aponta para cima. A posição do corpo representa o centro dos pés. O vetor horizontal inicial é (0, 0, −1).
- O jogo acumula tempo e avança em passos de 1/120 s. Ao retomar uma aba oculta, descarta o intervalo em que o jogo ficou suspenso. A câmera e o modelo podem interpolar as duas últimas poses. A simulação usa apenas a pose atual.
- A entrada entrega o movimento já orientado pela câmera, com intensidade de 0 a 1, e uma direção horizontal de referência para ações em repouso. O jogo retém toques até o primeiro passo que os consumir. Os passos seguintes recebem somente os botões mantidos. A tolerância temporal para pular pertence ao controlador.
- O estado público expõe pés, velocidade em m/s, frente, modo e dados de contato. O controlador produz eventos pontuais para salto, impulso, aterrissagem e impacto no solo. O jogo resolve efeitos, consumo de recursos, dano e reaparecimento. Reposicionar limpa vínculos, tempos pendentes e pose anterior.

## Superfícies e consultas

A cidade fornece caixas alinhadas aos eixos, postes verticais e fios com identificadores estáveis. O modelo visual e a colisão compartilham os extremos, a altura e a flecha de cada fio. Para uma flecha positiva em metros, o ponto de parâmetro t interpola os extremos e reduz Y em 4 × flecha × t × (1 − t). O parâmetro vai de 0 a 1. A tangente vem da derivada da mesma curva.

Uma grade no plano XZ indexa os volumes estáticos e os segmentos de linha. A simulação do trânsito atualiza os volumes dos veículos próximos em `world.dynamic`. Toda consulta elimina candidatos repetidos e verifica a geometria em 3D. O menor identificador desempata contatos equivalentes. O solo pode ser formado por várias caixas, deixando passagens reais para a água.

| Consulta | Resultado e uso |
| --- | --- |
| Raio de origem, direção e alcance em metros | Primeiro bloqueio, distância, ponto, normal e identificador. Serve para visibilidade e mira. |
| Raio com margem | Distância livre para o centro da câmera, incluindo sua folga nas quinas. Uma origem no interior de um bloqueio retorna distância zero. |
| Apoio abaixo de XZ com teto de busca | Maior altura válida sob os pés e identificador, ou ausência de apoio. Serve para quedas, spawns e sombras. |
| Espaço livre para o corpo | Valida uma posição com raio e altura, incluindo a folga até o teto. |
| Deslocamento com colisão | Resolve o caminho do corpo e os contatos. Inimigos podem reutilizar esta operação sem acessar os estados acrobáticos. |

Os fios são guias de movimento. Não bloqueiam disparos nem a câmera. Os postes compartilham a altura de conexão com a malha. O topo do fuste sólido termina 15 cm abaixo nos postes de rua e até 60 cm abaixo nos mastros altos, deixando espaço para a curvatura junto ao isolador.

## Resolução do movimento

1. Atualizar temporizadores e avaliar toques. Priorizar o impacto aéreo e o impulso sobre a captura automática. Ao saltar, impedir a recaptura imediata do apoio abandonado.
2. Aplicar aceleração, frenagem e gravidade de acordo com a superfície ativa. Preservar a intensidade do analógico e parte do embalo aéreo. Em terra, aceitar um salto cerca de 100 ms após sair da borda e guardar o comando por cerca de 130 ms antes de pousar.
3. Buscar o primeiro contato ao longo de todo o deslocamento com o volume do corpo. Avançar até uma pequena folga do obstáculo, retirar a componente da velocidade contra a normal e continuar o restante do percurso. Limitar iterações por passo. Resolver sobreposições iniciais de forma determinística.
4. Confirmar piso, teto e faces laterais. Corrigir pequenas diferenças de calçada somente quando houver apoio e espaço acima. Durante o salto ascendente, suspender a correção para baixo. Uma transição acrobática também verifica todo o caminho e o volume de destino.
5. Publicar a pose e disparar eventos de transição uma única vez. Ao tocar o chão, zerar a componente vertical.

## Transições e controle

| Situação | Entrada e comportamento esperado | Condição de saída |
| --- | --- | --- |
| Corrida e salto | Acelerar na direção desejada. Manter o salto durante a queda ativa o planeio elétrico depois de uma espera curta. | Soltar encerra o planeio. Pousar restaura as ações aéreas. |
| Ascensão elétrica | Segurar Absorver perto de uma fonte, sobre um fio ou em um poste e tocar Salto. Soltar a direção permite subir na vertical. | Manter Salto até o ápice para planar. A direção continua disponível durante o voo. |
| Parede | Com intenção contra uma face escalável, projetar a entrada no plano da parede. O comando para dentro sobe, o lateral percorre a fachada. Reter a face por uma tolerância curta nas juntas. | Saltar afasta da face. Direção oposta solta. No alto, só transpor com espaço para o corpo inteiro. |
| Poste | Manter a direção de aproximação para subir, mesmo ao tocar fora do eixo. O comando lateral gira o corpo ao redor do poste. | Saltar, afastar ou alcançar o topo. Na conexão, escolher a linha pela direção. |
| Fio | Ao passar perto dos pés em descida ou ao sair de uma conexão, verificar distância real à curva e caminho livre. Projetar a intenção na tangente, com zona morta para parar, marcha analógica e deslizamento rápido. | Saltar preserva embalo. Em cruzamentos, escolher a saída alinhada ao comando. Sem saída, manter um apoio válido ou sair com a velocidade atual. |
| Impulso | Usar a direção desejada ou a frente de referência se estiver parado. No cabo, um comando alinhado segue a curva. | Termina por tempo ou bloqueio frontal. Apontar para o lado permite sair do cabo. |
| Impacto aéreo | Suspender vínculos, acelerar para baixo e bloquear recaptura e planeio. | O primeiro piso, inclusive a superfície da baía, gera um impacto único. |

No fio, o avanço de t usa o comprimento da derivada no meio do passo para manter a velocidade em metros por segundo. A rede só conecta cruzamentos com distância **tridimensional** inferior a 8 cm. Linhas sobrepostas em planta com alturas distintas continuam independentes. Nos 3,3 m próximos a um nó, uma direção lateral alinhada com outro cabo conduz Íris à junção. Se ela acabou de passar pelo poste, o controlador freia para retornar. O trecho de chegada fica fora da seleção no instante da troca. Na saída da rede para o telhado, o controlador aguarda 160 ms antes de permitir nova captura.

Para ganhar velocidade, manter a direção do cabo e tocar **Q**, **B** ou **círculo**. O impulso acompanha a subida, a descida e a passagem pelo poste. Antes de uma curva, completar a mudança de fio e só então acelerar outra vez. Apontar para o lado e tocar o impulso lança Íris para fora. Soltar o cabo com **C** ou **Ctrl** durante o impulso elimina a velocidade extra. Sem direção, o impulso segue a vista.

Na física, o incremento segue o fio quando a intensidade direcional supera 20% após a zona morta e o ângulo com a projeção horizontal da tangente é inferior a cerca de 24° em qualquer dos dois sentidos. Nesse intervalo, `mode` vale `dash`, mas `wireId` e `support` continuam disponíveis. Ao saltar com mais de 14 m/s, desvios pequenos de rumo recebem menos aceleração lateral. Isso preserva o embalo se a câmera ainda estiver acompanhando uma curva. Virar deliberadamente ou planar devolve o controle normal. A captura na descida continua limitada a 58 cm no plano horizontal.

### Escalada contínua e travessia do porto

- **Quinas externas.** Na parede, mantenha a direção lateral para contornar a esquina sem perder altura. A câmera acompanha a curva gradualmente. Mover o mouse ou o analógico direito assume o giro da câmera sem que Íris solte a parede. Para subir na nova face, aponte para ela. Soltar a direção ou mudar o comando em mais de 28° encerra a referência da face anterior. Na quina interna, empurrar diretamente contra a segunda parede transfere o apoio. Uma diagonal equilibrada mantém a face atual.
- **De uma parede para outra.** Aponte para fora da parede e toque **Salto**. A saída preserva o impulso da parede ou do poste por 110 ms se a direção chegar primeiro. Usar **Soltar**, mergulhar ou usar o impulso cancela essa tolerância.
- **Salto encadeado.** Ao transpor uma borda, toque **Salto** para sair assim que os pés chegarem ao telhado ou ao fio. Apenas um novo toque fica guardado. Manter o salto da aproximação não provoca outro salto. Soltar o apoio durante a manobra cancela o pedido.
- **Juntas e frisos.** Continue avançando para passar de uma face à seguinte, inclusive no recuo estreito do hotel. Ao encontrar uma saliência física de até 80 cm, Íris alcança a borda por fora se o caminho estiver livre. O controlador testa os dois trechos antes de começar e repete a varredura a cada passo. É possível saltar ou soltar durante essa passagem. Diante de uma marquise mais profunda, mova-se de lado até uma saída.
- **Toldos e marquises.** Mantenha a direção da parede para passar pela borda e continuar subindo. Solte a direção quando os pés chegarem à altura da superfície para parar sobre ela. Também é possível saltar no toldo a partir de outro apoio. Sob a cobertura, Íris anda normalmente e um salto encontra o forro.
- **Troncos e palmeiras.** Mantenha a direção de frente por cerca de 90 ms no contato ou segure o salto durante a aproximação. Raspar o tronco na diagonal permite continuar correndo pela rua. Na subida, o comando mantém a referência da aproximação até o apoio no centro do topo. Os troncos e mastros não fornecem energia.
- **Baía.** A queda termina sobre a água, 10 cm acima do nível de referência. É possível frear, fazer curvas, saltar e usar impulso. Continue na direção do paredão para voltar à ilha pelo cais. Para escalar um guindaste, alinhe-se com uma das duas bases compridas sob os pilares e avance pelo lado estreito da base. Ao alcançar a passarela, procure o mastro no centro para subir até a antena.
- **Cabos do porto.** Siga a rampa até o fim. Nos cinco guindastes, Íris sai do isolador e pousa na passarela ou alcança a cabine. No cargueiro Sul, mantém o equilíbrio sobre o mastro. Use **C** ou **Ctrl** para descer ao próprio mastro, salte para o convés ou inverta a direção para voltar. As rampas mais fortes chegam a cerca de 51,35°. Ao entrar em subida com a direção bem alinhada, a captura procura o contato mais próximo na curva em três dimensões. Em descida íngreme, a velocidade de chegada leva em conta a queda.

Um percurso contínuo de teste começa no telhado da Gráfica com a vista voltada para o norte. Mantenha a corrida. Siga para o norte até o último cruzamento antes do mar, vire à direita para cruzar dois vãos e vire novamente para o norte. Continue até sair do cabo, atravessar a passarela do primeiro guindaste e cair no píer. Vire para o sul e mantenha o rumo para cruzar a água e subir de volta à ilha. O teste usa somente direções no espaço do mundo e corrida, sem reposicionamento depois da partida.

### Ascensão elétrica

Em exploração livre, segure **R** e toque **Espaço** quando estiver em pé ao alcance de uma fonte, equilibrando-se no fio ou subindo um poste. Solte a direção para voltar ao mesmo fio na descida. Para alcançar outra cobertura, mantenha a corrida na direção do cabo e segure **Espaço** até começar a planar. Em uma fachada alta, continue apontando para a parede se quiser agarrá-la no alto.

O jogo verifica a fonte, a energia e a disponibilidade da ação antes de enviar `launchPressed`. A física aceita um toque por vez com apoio em `ground`, `wire` ou `pole`. Ela verifica se o piso continua sob os pés e se o corpo inteiro pode subir os primeiros 1,20 m. Um teto imediato bloqueia a saída. O pedido consome o toque de salto do mesmo passo, sem guardar outro salto para o pouso. Um pedido de impacto aéreo ou impulso disponível tem prioridade. Só o evento `launch` confirma a saída e autoriza o gasto de energia.

A subida usa o modo `air` e as colisões normais do cilindro. Sem direção, Íris elimina o deslocamento lateral da saída, inclusive sobre o teto de um veículo. Com direção, ela mantém a componente de velocidade alinhada e começa a manobrar desde o primeiro passo. O contato lateral permite deslizar pela parede sem iniciar uma escalada. Um teto mais alto interrompe a subida no ponto de contato. Os apoios voltam a aceitar captura assim que a velocidade vertical deixa de ser positiva. O ponto mais alto continua valendo para calcular a força de um mergulho.

## Ajustes em uso

| Grandeza | Valor |
| --- | --- |
| Cilindro vertical de Íris | 32 cm de raio e 1,78 m de altura |
| Velocidade normal e acelerada | 6,5 e 10,8 m/s no chão, 5,5 e 8 m/s na fachada, 8 e 17,5 m/s no cabo |
| Hidroplanagem | 10,5 e 22 m/s, aceleração de 38 m/s², frenagem de 43 m/s² ao soltar |
| Salto | 10,7 m/s para cima, gravidade de 26 m/s², tolerâncias de 110 ms depois da borda e 135 ms antes do pouso |
| Ascensão | 29 m/s para cima. Ganho de 16,05 m em 133 passos, cerca de 1,11 s em espaço livre |
| Planeio | Limite de 2,65 m/s de queda e até 14 m/s horizontais |
| Calçada e transposição | Passo automático de até 30 cm. Transpor a partir de 1,12 m da borda, em 310 ms ou cerca de 224 ms numa corrida frontal contra um objeto de menos de 1,70 m |
| Esquiva | 4 m em 160 ms, 420 ms de intervalo e uma carga aérea |
| Impacto no solo | 30 m/s para baixo, evento `slam` apenas no contato |

## Validação

Executar `node --import tsx --test tests/motion*.test.ts`. São 72 casos. A travessia mantendo a direção norte parte da gráfica, entra no cabo no passo 111 e passa pelos dois primeiros postes nos passos 166 e 767. Com corrida, os mesmos eventos ocorrem nos passos 73, 103 e 378. A bateria cobre desvios laterais de 8% na entrada, o retorno à gráfica, os 158 cabos nos dois sentidos e as 324 aproximações aos 81 postes da planta. O teste do impulso também percorre o centro dos 150 vãos com pelo menos 10 m nos dois sentidos. A sequência de comandos indexada por passo reproduziu a mesma trajetória agrupando o trabalho em quadros de 30, 60 e 144 Hz.

Em `tests/motion.bends.test.ts`, o percurso da viela em (−140, −140) parte do chão, sobe a primeira parede e salta para a parede oposta. Antecipar a direção de saída por até seis quadros de 60 Hz ainda permite o salto. Sete quadros já ultrapassam a janela. O teste usa também o analógico nos 81 postes. Para conferir a câmera, a bateria contorna duas quinas seguidas em cada sentido nos 85 edifícios que partem do chão. Antes do acompanhamento, a câmera terminava a cerca de 8 cm de Íris. Na medição após o ajuste, 400 ms depois da segunda curva, a distância média ficou em 3,69 m para a direita e 3,79 m para a esquerda. Outro teste usa simultaneamente os dois analógicos a 30, 60 e 120 Hz.

Os 14 casos de `node --import tsx --test tests/motion.launch.test.ts` testam a física após a autorização da Ascensão. Incluem saída por todos os 81 postes, ida e volta nos 158 cabos e nas 32 caixas da planta, liberação do furgão em movimento, teto lateral baixo e colisão com uma viga de 1 mm. Outros casos conferem a prioridade das ações, o bloqueio de reativação no ar, o planeio, o mergulho e a transição para um telhado ou parede.

Medição local isolada em Node 26.12.1 com corrida para o norte desde a gráfica. Após 100 lotes de aquecimento, 250 lotes de 1.024 passos custaram 0,756 ms de mediana por lote e 1,159 ms no percentil 95. Esta medição exclui renderização, trânsito, combate, câmera e coleta de entrada.

### Auditoria da cidade e do porto

Execute `node --import tsx tools/motion/climb.ts` para repetir a inspeção por CPU. A planta usada tinha 1.400 volumes, 93 corpos de edifícios, 597 objetos urbanos, 81 postes e 158 vãos. O roteiro mede cada aproximação separadamente. Entre casos, posiciona Íris no início da amostra e então usa comandos de movimento a 120 Hz. A varredura frontal verifica diretamente um deslocamento maior que toda a espessura do objeto. As travessias contínuas estão em `tests/motion.explore.test.ts`, `tests/routes.test.ts` e `tools/motion/cells.ts`.

Foram 14.724 verificações válidas e nenhuma falha. Outras 704 posições de partida propostas não tinham espaço livre ou piso adequado, incluindo 677 pontos de varredura. Essas posições ficam na coluna `noStart` e não entram nas aprovações. Os resultados cobrem as aproximações amostradas. Uma forma diferente de chegar, a câmera e veículos em movimento podem mudar a experiência.

| Verificação | Casos aprovados | Partidas descartadas |
| --- | ---: | ---: |
| Varredura frontal dos volumes | 4.903 | 677 |
| Subida das quatro faces dos edifícios | 372 | 0 |
| Quinas externas no sentido lateral, acima das vitrines | 744 | 0 |
| Subida pela quina da rua até 5 m, sete ângulos de aproximação | 2.380 | 0 |
| Relógio, Mirante, Farol e hotel desde a rua | 16 | 0 |
| Objetos do telhado | 1.050 | 2 |
| Árvores e palmeiras | 559 | 1 |
| Mobiliário urbano e veículos estacionados | 767 | 9 |
| Toldos e marquises, frente e extremidades | 468 e 931 | 0 e 5 |
| Andar embaixo, saltar contra o forro e parar em cima | 936, 468 e 468 | 0 |
| Postes até o fio | 324 | 0 |
| Água até a ilha e água até os píeres | 166 e 11 | 2 e 1 |
| Cascos e cabines dos cargueiros | 6 e 6 | 0 |
| Silos e pilhas de carga | 23 e 32 | 1 e 0 |
| Passarelas dos guindastes desde a base e desde a água | 20 e 14 | 0 e 6 |
| Quinas dos pilares e subida dos mastros dos guindastes | 40 e 20 | 0 |

**Contato nas vitrines.** Os 416 toldos de lojas avançam 70 cm sobre a calçada. As 52 marquises de hotéis e escritórios avançam 74 cm. O teste das extremidades posiciona o centro do corpo 15 cm para fora de cada lateral. Antes do ajuste, o ombro encontrava o forro e o centro perdia a borda. O movimento agora procura a extremidade reta mais próxima, com correção lateral de no máximo um raio do corpo e verificação do percurso. As passagens entre parede e toldo cobrem quase o dobro da distância de uma subida plana. A aceleração local compensa o trajeto extra e evita dois ciclos separados de escalada. O corredor central da loja em (−100, −100) fica livre para a chegada do Mirante. Os testes de prova e o trajeto das 20 células usam a planta com o toldo já deslocado.

**Detalhes visuais.** A auditoria mede a maior projeção de vértices além da caixa principal do prédio em cada camada visual. Na planta atual foram 28,2 cm em `solid`, 74,6 cm em `nearby` e 67,8 cm em `detail`. As duas últimas medidas incluem coberturas e seus suportes, agora representados por uma caixa comum. As 104 placas comerciais perpendiculares, antes com haste de até 1,187 m, ficaram paralelas à parede, com moldura de até 20,2 cm.

**Limites.** As folhas, floreiras, grades de janela, bandeirolas, arandelas e aparelhos de ar-condicionado continuam sem apoio individual. Partes do corpo podem cruzar esses detalhes na escalada. Ao subir em linha reta, os pontos de referência da cabeça e do peito do modelo ficam a aproximadamente 35 e 37 cm da parede. Uma floreira de até 39,4 cm pode atingir o tronco. Grades de 24,5 cm e aparelhos de 28 cm afetam principalmente braços e pernas. Essas distâncias vêm da geometria e dos pontos da pose medidos por CPU. O contorno exato das mãos e dos tecidos varia com a animação. Para esses objetos rasos, priorizar ajustes de pose e de profundidade visual evita uma sequência de pequenos obstáculos em cada andar.

### Revisão no Chrome

Executar `node tools/motion/review.mjs`. O roteiro inicia o Vite em 127.0.0.1 na porta 5251, abre o laboratório sem HUD e mantém W + Shift desde a gráfica. Depois, cada sequência curta começa com uma posição de teste e avança o jogo em quadros de 1/60 s, com tráfego, câmera e animação. As imagens ficam em `tools/motion/output/`. O teste local anterior à extensão do porto usou Chrome em 960 × 540 com GeForce RTX 3070 Laptop e um controle virtual. Naquela planta, as ruas eram planas e as tangentes dos cabos chegavam a 8,25°.

| Cenário | Resultado observado |
| --- | --- |
| Poste da gráfica | Entrando 22 cm fora do eixo, Íris antes girava e voltava ao chão. Agora sobe até o fio mantendo W + Shift. O teste analógico repetiu a subida com desvio de 23 cm. |
| Salto após o primeiro poste | Em 400 ms, o avanço para o norte com W + Shift passou de 5,12 para 6,69 m. Sem direção foi de 6,54 m. Ao soltar o salto, Íris pousou de volta no fio. |
| Banco e esquina | A velocidade 43 quadros após a partida junto ao banco passou de 2,13 para 10,8 m/s. Raspar a esquina da gráfica manteve a corrida no chão. |
| Cabo sul | O impulso em subida acompanhou a curva a 25 m/s e terminou no fio a 17,5 m/s. |
| Trânsito | Íris atravessou o teto do carro estacionado a 1,50 m de altura, desceu à rua e, em outra sequência, pousou na cabine de uma van e saltou para o lado. |

## Provas completas em Porto Âmbar

Executar `tsx --test tests/routes.test.ts` para reproduzir os onze testes de integração. Cada prova começa na posição fornecida por `Activities.start`. A partir daí, apenas os comandos de teclado ou de um controle simulado conduzem a personagem. A prova usa o mapa real, a câmera de seguimento, a colisão e o registro de recordes. A mira assistida e a trava de alvo ficam desligadas. A captura normal dos fios continua ativa. A câmera começa apontando para o norte e o jogador não gira a vista manualmente.

| Prova | Tempo aproximado | Sequência de comandos |
| --- | ---: | --- |
| Reta da Maré | 12,12 s | Manter Shift + W até o sexto arco. |
| Circuito do Porto | 23,57 s | Manter Shift. Usar W até o arco 2, D até o 4, W até o 6, A até o 8 e S até o 11. |
| Circuito com reação de 242 ms em cada curva | 25,49 s | Mesma sequência, mudando de tecla 29 passos após cada arco indicado. |
| Circuito sem correr | 51,13 s | Mesma sequência, soltando Shift desde o início. |
| Voo do Farol | 10,91 s | Correr pela laje, saltar no cabo diagonal, saltar novamente e planar até a base. |
| Voo do Farol com controle virtual | 10,79 s | Chegar ao cabo transversal sem pular, seguir à direita e planar do segundo arco para a torre. |
| Voo do Farol sem correr | 17,97 s | Descer à rua, escalar a primeira cobertura e saltar do ramal diagonal para a base. |

Os tempos de ouro continuam acessíveis com esses comandos. Em uma medição extra da Reta, tocar Q pela primeira vez 1,33 s depois de começar e repetir a cada 450 ms reduziu o tempo para 10,79 s. No Circuito, com mudança de direção imediata ao passar pelos arcos, a mesma cadência chegou a 21,09 s. O tempo do Circuito depende da posição ao acionar o impulso. Se a direção já apontar para a próxima saída e Íris ainda estiver no cabo anterior, ela vai saltar para o lado. A melhor margem de controle está nos trechos retos.

### Voo do Farol com teclado

Os tempos a seguir contam desde o primeiro comando. O relógio da prova começa um pouco depois, quando a personagem percorre os primeiros 16 cm.

1. Manter Shift + W durante toda a prova. A corrida desde o mirante permite cair na primeira cobertura. Em velocidade baixa, uma queda curta pode terminar na rua. Nesse caso, continuar avançando para subir a fachada.
2. No centro da laje, cerca de 3,70 s depois da partida, acrescentar D para correr na diagonal. O primeiro arco já terá sido registrado cerca de 0,35 s antes.
3. Aos 4,80 s, tocar Espaço por cerca de 0,20 s. Íris salta até o ramal e passa pelo poste. Na mesma trajetória, os saltos iniciados em todos os passos de 538 a 595 pousaram direto no cabo. Essa janela de cerca de 0,48 s depende da direção de aproximação. A bateria repete nove amostras entre 4,50 e 4,90 s.
4. Aos 5,80 s, segurar Espaço para saltar e planar. Aos 7,50 s, soltar D e Espaço juntos. Manter Shift + W para alcançar a borda da base e subir a torre. Soltar D muito tarde pode levar a personagem para a direita do farol. Se necessário, corrigir o rumo mirando o centro da fachada.

O teste confirmou o mesmo percurso com a câmera a 30, 60 e 120 Hz. A chegada é registrada no fim da transposição. Após completar a animação, os pés ficam no piso a 21 m.

Também é possível fazer todo o Voo do Farol sem correr. Manter W permite descer à rua e escalar a primeira cobertura em linha reta. O primeiro arco é validado em 7,42 s. Acrescentar D aos 8,10 s, segurar Espaço aos 10,80 s já no ramal, soltar D aos 14 s e soltar Espaço aos 14,30 s. Continuar com W até o topo.

### Controle analógico e cruzamentos

Na rota alternativa do farol, ativar a corrida com L3 e avançar até chegar ao cabo transversal além da primeira cobertura. Virar à direita, manter essa direção até passar pelo segundo arco e saltar em diagonal para a frente e à direita. Segurar o salto durante cerca de 2,17 s e terminar com o analógico para a frente. A simulação considera 250 ms de reação ao chegar ao cabo e ao passar pelo arco.

Com inclinação de 22% para a frente, o teste mediu cerca de 0,54 m/s no piso e 0,66 m/s no fio sem corrida. Após a frenagem, oscilações dentro da zona morta de 15% mantiveram a posição inalterada durante três segundos em cada superfície. Os valores são de um controle virtual. A precisão e o desgaste de um dispositivo físico podem variar.

No Circuito, mudar de direção assim que o arco acende permite pegar a saída mesmo andando. Se a mudança acontecer tarde demais, soltar a direção, voltar ao poste e escolher a saída desejada. A 17,5 m/s, uma demora de 300 ms após o arco já pode levar Íris além do alcance da correção.

## Subidas e desembarques na ponte e na Estação das Marés

Ao subir um fio inclinado, tocar Salto e continuar na direção do cabo permite voltar a ele. O passo encurta na saída para dar folga aos pés. A velocidade vertical de saída conserva o maior valor entre o salto comum e a subida anterior, com teto de 13,75 m/s. A personagem pode reencontrar a mesma rampa antes do ápice quando o fio sobe mais depressa que os pés. Essa captura exige proximidade vertical de 4 cm e vale também numa emenda reta e contínua. Saltar de lado, soltar o apoio ou usar a Ascensão mantém a saída livre.

Para sair na galeria, chegar à ponta do fio e apontar de lado para a plataforma. A verificação ocorre nos últimos 50 cm do trecho, quando o piso já está sob os pés e a menos de um degrau de altura. Íris testa o espaço para descer e avançar 45 cm. Um ramal na direção escolhida tem prioridade. Sem direção ela continua equilibrada no fio.

Na borda dos terraços e guarda-corpos escalonados, o ombro pode encostar num degrau mais alto que o apoio dos pés. A transposição agora verifica a altura do degrau vizinho quando as faces estão alinhadas. O limite de alcance e as duas varreduras do corpo continuam valendo. Na ancoragem norte da ponte, o bloco atrás do parapeito pode ocupar o espaço do pouso. Deslocar-se de lado antes de subir evita o bloqueio.

Execute `node --import tsx --test tests/motion.heights.test.ts` para conferir rampas nos dois sentidos da malha, emendas, saídas laterais, guarda-corpos, tetos baixos e transições de degraus.

## Passo lento e descida

Na exploração livre, segure **Z** para caminhar. No controle, pressione primeiro **L2** e depois **L1** no PlayStation ou **LT** e depois **LB** no Xbox. Mantenha os dois pressionados. Ao se aproximar de uma beirada aberta, Íris gira, apoia as palmas e passa os pés para o lado de fora. Solte a direção durante a virada. Continue segurando o comando para descer ou solte para ficar na fachada. O mesmo comando também desce de um poste durante a escalada. Para soltar o apoio, pressione **C**, **L1** ou **LB** separadamente.

- O passo limita a velocidade no piso a 1,64 m/s e reduz a velocidade no fio. Com o analógico ainda dá para andar mais devagar. A manobra fica disponível a 28 cm da beirada e exige espaço no mesmo plano para as duas mãos. A verificação exclui carros, árvores, volumes móveis, vãos bloqueados e degraus baixos.
- O giro leva cerca de 0,23 s. A transferência da laje para a parede percorre a trajetória de subida em sentido inverso durante 0,38 s. Duas varreduras consecutivas mantêm o corpo fora da quina. Se for preciso passar de um trecho ao outro dentro do mesmo passo de simulação, as varreduras continuam separadas. A descida a 3,3 m/s termina no primeiro piso, inclusive varandas e marquises.
- A câmera procura espaço dos dois lados quando precisa dar meia-volta. Um comando de giro manual interrompe a órbita. A direção mantida desde o início é medida em relação à câmera e só volta a comandar a escalada depois de voltar ao centro ou mudar de rumo. Isso evita que a rotação mande Íris subir de volta. O botão de descida também precisa ser solto depois de uma pausa antes de servir para largar o fio ou a parede.

`node --import tsx tools/motion/descent.ts --all` examina 372 faces em cinco posições com os dois ombros de câmera. Das 3.720 tentativas, seis não tinham espaço de partida ou passagem. As 3.714 restantes chegaram a um piso. A cápsula ficou livre a cada passo de 1/120 s. Em 315.210 quadros de câmera a 60 Hz durante as transições, a menor distância foi 0,911 m. A personagem fica oculta abaixo de 0,70 m. A verificação mede a distância do braço da câmera e a colisão do corpo. Uma fachada decorativa ainda pode encobrir parte do enquadramento.

`npm run test:descent` executa no navegador uma descida, parada e salto na Gráfica com teclado e dois controles simulados. As imagens ficam em `output/qa-descent`. `tests/game.input.test.ts` verifica também a ordem de soltura dos botões e a retomada depois de pausar.

## Riscos e testes de aceitação

- **Entrada perdida ou repetida.** Reproduzir a mesma sequência cronometrada a 30, 60 e 144 quadros por segundo. Conferir posição, número de saltos e número de impactos. Incluir um toque inteiro entre dois passos.
- **Atravessar superfícies.** Contra muros finos e lajes, testar avanço diagonal, impulso, subida sob um teto, queda rápida e impacto. Verificar também quinas simultâneas e deslocamento tangente.
- **Agarre involuntário.** Passar paralelamente a paredes e postes, pular para longe e planar abaixo de um fio. Testar um salto logo antes do pouso e outro logo depois de perder apoio.
- **Transposição bloqueada.** Comparar uma borda livre, uma sob marquise e uma com volume recuado. Evitar empurrar a personagem para dentro de uma caixa ao concluir ou cancelar a subida.
- **Linhas concorrentes.** Percorrer nos dois sentidos, parar na flecha, inverter, saltar, trocar numa bifurcação, passar sob um viaduto e atravessar um cruzamento de alturas diferentes. Medir a variação de velocidade em cada trecho.
- **Câmera e inimigos.** Verificar raios paralelos às faces, origem interna, linha de visão bloqueada, câmera com margem, caminhada em calçadas, vãos sobre água e piso de telhado acima de um abrigo.
- **Recuperação.** Interromper cada modo com um deslocamento externo ou reaparecimento. A primeira pose deve estar livre de contatos e comandos antigos.
