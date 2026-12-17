# Íris • LINHA VIVA

O [modelo atual](iris.md) reúne a revisão de rosto, cabelo, roupas, manoplas e articulações. A seção de desempenho abaixo registra o modelo da primeira versão para comparação.

## Leitura da personagem

Íris é uma mensageira eletricista adulta de Porto Âmbar. A câmera habitual mostra a personagem de costas, por isso o capuz de açafrão, o símbolo da jaqueta e as mãos precisam continuar identificáveis quando a personagem ocupa só 150 px de altura. A silhueta deve ser assimétrica mesmo em sombra. A gola alta enrola na nuca, uma ponta curta de tecido laranja sai à esquerda e o antebraço direito leva um condutor maior.

As proporções partem de uma adulta atlética de aproximadamente 1,76 m com botas e capuz. O tecido principal é carvão, com painéis âmbar e reforços escuros. O raio que atravessa um anel aberto fica entre as escápulas, abaixo da borda do capuz. A faixa evita o centro das costas. O rosto de pele morena tem sobrancelhas e olhos definidos, nariz com volume, tranças curtas nas têmporas e uma meia máscara de trabalho. Ciano emissivo fica reservado aos elementos elétricos. A luz dourada do cenário deve preservar os tons médios da pele e o contraste do desenho.

## Estratégia de construção

Produzir geometria e movimentos autorais. Construir a malha uma vez, em coordenadas locais, por seções elípticas assimétricas e curvas suavizadas com controle de volume. Esculpir as silhuetas do capuz, ombros, cintura, joelhos, panturrilhas, biqueiras e punhos em vistas de frente, perfil e costas. Usar superfícies orgânicas contínuas para a roupa, com mistura de pesos no cotovelo e no joelho. Reservar as peças rígidas para fivelas, solado, condutores e placas. Vincular costuras, bolsos, cabelo, emblema e tiras ao segmento correspondente. Agrupar por material quando isso reduzir chamadas de desenho sem prejudicar a movimentação.

A geometria, as animações e as duas texturas de 256 × 256 pixels são autorais e geradas localmente em `src/hero/`. Uma textura representa a sarja e a outra, o metal escovado. Cada uma controla cor, relevo e rugosidade do respectivo material. O modelo usa um único esqueleto com quatro superfícies agrupadas por material. A geração síncrona em Three.js permite a troca de paleta sem buscar arquivos externos.

As presilhas passam sobre as dobras do tecido. O zíper e os bolsos seguem o relevo da jaqueta, com fechos de cobre e costuras em relevo. As manoplas têm grades de proteção sobre as bobinas e placas no dorso das mãos. O tecido do capuz reage à velocidade e às viradas, enquanto a borda junto ao rosto acompanha a cabeça. Os olhos acompanham a curvatura das pálpebras, com pequenas mudanças de olhar em repouso, piscadas e reação das sobrancelhas à mira. A franja do lenço acompanha os seis segmentos da faixa.

## Integração

O ponto de entrada é `createHero()` de `src/hero/index.ts`. O retorno implementa `Hero` de `src/contracts.ts`.

| Membro | Uso |
| --- | --- |
| `root` | Grupo Three.js transformado pelo controle. Origem no piso sob a personagem, Y positivo para cima, −Z à frente, escala 1 em metros. |
| `sockets` | Objetos de referência `leftHand`, `rightHand`, `leftFoot`, `rightFoot`, `chest` e `head`. Mãos no centro das palmas e pés na sola. Lados anatômicos. |
| `update(dt, pose)` | Aplicar a pose após atualizar posição e rotação do grupo. Tempo em segundos. O controle pode consultar `getWorldPosition()` dos pontos de referência em seguida. |
| `setPalette(id)` | Alterar tecido e acabamentos sem recriar geometria nem reiniciar o movimento. Aceita `ambar`, `mare`, `brasa` e `nevoa`. |
| `dispose()` | Liberar materiais, geometrias e demais recursos próprios ao desmontar a personagem. |

O controle detém a colisão, a trajetória, o contato com piso e paredes, os temporizadores de ações e a aplicação de dano. A animação move a pelve e o esqueleto dentro do grupo. O deslocamento do grupo pertence exclusivamente ao controle.

| Entrada na pose | Convenção |
| --- | --- |
| `mode` | `ground`, `air`, `glide`, `wire`, `climb`, `pole`, `mantle`, `dash`, `slam` ou `down`. Velocidade vertical separa salto e queda. |
| `cut` | Primeiro quadro após viagem, recuperação ou reabertura do estúdio. Descarta o estado de inércia, inclusive em pausa. |
| `terrain` | Consulta o apoio do pé no mundo e comunica o contato do calcanhar ao áudio. |
| `rest` | Permite conferir a luva no modo livre ou reproduzir o gesto sob comando no estúdio. |
| `velocity` | Vetor de velocidade em coordenadas de mundo, m/s. Projetar nos eixos locais para corrida, recuo e deslocamento lateral. |
| `skimming` | Em `ground`, sinaliza que as botas estão sobre a baía. O controle posiciona o grupo na altura de apoio. |
| `launch` | Tempo em segundos desde o impulso da Ascensão. Omitir no salto comum. A pose só atua em `air`, enquanto Íris sobe. |
| `aim` | Direção de mira em coordenadas de mundo, opcional. Com mira ativa, orientar tronco, olhar e braço condutor. |
| `action` e `progress` | Ação opcional e progresso de 0 a 1 sincronizados pelo jogo. Prever disparo, golpe, aterrissagem, reação e subida da borda. |
| `side` | Lado anatômico opcional da ação, para alternância de golpes e definição da mão que produz o arco. |
| `charge` | Fração elétrica de 0 a 1 usada na emissão dos elementos condutores. |
| `support` | Direção opcional do fio ou normal exterior da parede, em coordenadas de mundo, caso o controlador disponha desse dado. |
| `approach` | Prévia opcional do primeiro apoio à frente dos pés, para preparar o corpo durante o último passo no chão. |
| `grip` | Colisor de apoio na escalada, poste ou transposição. A pose lê os limites em coordenadas de mundo, o raio e a categoria. |
| `link` | Direção unitária da Tração até o ponto visado no fio, em coordenadas de mundo. Disponível durante o avanço em `dash`. |

A palma direita dispara no primeiro quadro de `shoot`. O contato de `punch` e `kick` ocorre em 0,42 da ação, com punhos alternados e pé direito. As duas mãos participam de `drain` e `pulse`. A origem visual de cada arco vem da mão já animada.

### Ascensão

O controle conta os segundos desde o impulso. Nos primeiros 0,05 s, Íris se encolhe e fecha o punho direito. A pelve inicia o impulso antes dos ombros. O joelho esquerdo sobe enquanto a perna direita se estende. A mão esquerda recua para equilibrar o tronco e a palma direita abre para lançar o arco por volta de 0,20 s. Nesse instante, `rightHand` fica a aproximadamente 2,02 m da base do grupo e 0,43 m acima de `head`.

O gesto começa a relaxar aos 0,23 s e se mistura com o salto comum entre 0,49 e 0,89 s. Se a subida for interrompida, o punho contorna o capuz na transição para a nova pose, em até 0,17 s. Um disparo usa a palma imediatamente e encerra o gesto pelo restante da subida. O tempo do efeito pode continuar avançando depois disso. A animação preserva o deslocamento, a direção e os pontos de referência do controle.

### Escalada, quinas e beiradas

A passada nasce em [footwork.ts](../src/hero/footwork.ts). Cada pé tem uma fase de apoio e outra de recuperação. Durante o apoio, o alvo da bota compensa a translação e a rotação do corpo. Numa curva apertada o desvio tem um limite para respeitar o comprimento da perna. A compensação volta gradualmente a zero durante o balanço. Em deslocamento lateral os pés passam por linhas separadas, um mais à frente, outro mais atrás. Quando o corpo gira parado, a bota mais leve sai do chão e busca uma nova direção.

Cada sola consulta o nível à sua frente, incluindo a ponta. A pelve absorve as mudanças de degrau, o impacto, a frenagem e o impulso para arrancar. Em uma superfície móvel, desconta-se a velocidade do apoio. No provador, sem a cidade, o deslocamento virtual vem da velocidade da passada. A partida de cada contato dispara `AudioEngine.footstep`. O som varia com a velocidade, o lado, a chuva, o metal e o convés. Os passos durante a corrida na parede continuam sincronizados com a distância percorrida.

[Flight](../src/hero/flight.ts) escolhe a perna que vai à frente no salto com base no último apoio. O braço contrário sobe primeiro. Na descida, a pose consulta o piso diante da trajetória e prepara a aterrissagem. A água tem sua própria transição para o surfe. A alteração da direção de voo inclina os braços e o tronco ao planar.

Em um intervalo tranquilo do jogo livre, Íris pode conferir a bobina e olhar à volta. O gesto usa relógio local e não consome energia. Mira e golpes interrompem a inspeção no mesmo quadro. O movimento automático fica suspenso durante combates, atividades e com redução de movimento ligada.

O combate de perto segue o relógio em [timing.ts](../src/combat/timing.ts). A guarda sobe durante a preparação e só começa a baixar quando a sequência termina. O primeiro soco segue uma linha mais direta e o segundo descreve um arco lateral. O quadril antecipa a mão. O chute carrega a perna esquerda, ergue o joelho direito, estende a perna e a recolhe antes de tocar o chão. Pé e punhos alcançam a extensão aos 42% da duração de cada golpe, quando a simulação aplica o dano. O joelho recebe uma referência de dobra para impedir que a canela inverta no fim da extensão. A perna de apoio preserva a postura própria da água e das rampas dos veículos.

[O provador](../src/ui/rehearsal.ts) mantém uma cópia independente com relógio próprio. A rotação pertence à plataforma. Assim, quando a pessoa pausa em um quadro para olhar detalhes, girar o modelo preserva a posição local da roupa e de cada articulação. A prévia de salto usa o mesmo impulso e gravidade do jogo, e a de combate usa os tempos reais. `npm run test:preview` percorre os oito movimentos com entradas reais de teclado e ponteiro e dois controles simulados. `tests/hero.striking.test.ts` mede continuidade e alcance de 30 a 165 Hz.

Na corrida em direção à parede, `src/hero/approach.ts` consulta o primeiro apoio com uma varredura curta sobre cópias da posição e do deslocamento. A consulta só ocorre em avanço frontal a partir de 0,5 m/s. Repouso, recuo e deslocamento lateral ficam de fora. Uma parede escalável a menos de 92,5 cm faz Íris encurtar o passo, afastar os joelhos, girar os ombros e abrir as luvas. A transformação se aplica depois do cálculo da passada. Se a escalada começar, ela aproveita a posição das mãos. Se o jogador saltar, mirar, atacar ou mudar de apoio, a animação recupera a passada original antes da transição.

Em `src/hero/grip.ts`, o deslocamento ao longo da parede governa a alternância de uma mão e do pé oposto. Durante o apoio, a animação compensa a subida da raiz para manter os pontos de contato parados. A luva se afasta da superfície na recuperação e procura a próxima pega. Os alvos usam a posição apresentada na tela e a orientação do colisor. Assim, os dedos podem acompanhar a próxima face antes que o corpo termine de girar.

Na quina interna, Íris recolhe o cotovelo e o joelho próximos da face que acabou de deixar. Nas quinas externas, cada mão procura sua própria face. Num poste, os punhos se orientam pela circunferência e os pés se aproximam do eixo. Ao saltar, as mãos preservam uma folga da última superfície durante 0,12 s.

Na beirada, as palmas giram e pressionam o topo real do apoio. Íris adianta a bota direita e libera as mãos em sequência. Se houver um toldo no caminho da subida, essa bota recebe o peso enquanto as mãos procuram a parede acima. A passagem do poste para o fio aproveita a diferença de altura entre a tampa e o cabo.

### Tração e cabos

A Tração usa o progresso do avanço e a direção de `link`. No primeiro quadro, a mão direita alcança o alvo, enquanto a esquerda recua para equilibrar o corpo. O feixe sai de `rightHand`. No último terço da viagem, a personagem recolhe as pernas. Ao tocar o cabo, os joelhos absorvem a chegada durante 0,145 s. O avanço comum permanece disponível quando `link` está ausente ou zerado.

As botas acompanham a tangente completa do fio. Nos trechos mais íngremes, Íris passa a deslizar com as duas solas apoiadas mesmo antes de atingir a velocidade máxima. O cálculo compensa o giro da bota e a distância entre o tornozelo e o ponto de apoio na sola.

### Surfe elétrico

Na água, Íris se equilibra com a bota esquerda à frente e a direita atravessada atrás. Ao acelerar de 10,5 para 22 m/s, ela afasta as botas, abaixa a pelve e inclina o peito. Ao frear, transfere o peso para a perna de trás. Em repouso, os pés voltam para perto da linha dos ombros e os joelhos acompanham a ondulação. As solas permanecem no plano de apoio, exceto durante um salto ou quando o pé direito chuta.

O módulo `src/hero/surf.ts` calcula a aceleração lateral pela variação do vetor de velocidade no mundo. O filtro suaviza a transferência de peso e evita que girar a câmera para mirar cause uma inclinação de curva. A mão do lado de dentro baixa, enquanto a oposta equilibra o corpo. A pelve acompanha os disparos laterais para limitar a torção da coluna. A direita já aponta na direção do tiro no primeiro quadro.

No salto sobre a baía, a postura de surfe dá lugar à pose aérea em 0,164 s. Na descida, Íris começa a alinhar as botas ao se aproximar da altura de onde saltou. A animação usa a última altura conhecida da superfície, sem fazer novas consultas de colisão. Ao tocar a água, os joelhos amortecem o impacto. A onda, o brilho e o rastro são efeitos da cena.

## Verificação local

O comando `node --import tsx --test tests/hero*.test.ts` verifica dimensões da malha animada, pesos de todos os vértices, posições de contato, transições, regularidade em taxas diferentes de atualização, resposta do tecido e do olhar, paletas e descarte. Os 35 testes passaram. A Ascensão foi verificada a 30, 60 e 120 Hz, com saídas do chão, de um cabo e de um poste e interrupções por disparo, queda, planeio, repouso e derrota. A estatura medida na pose de repouso foi de aproximadamente 1,758 m.

Os dez testes em `tests/hero.grip.test.ts` verificam a aproximação e suas interrupções, a escalada a 30, 60 e 120 Hz, a malha deformada entre duas faces e entre toldos vizinhos, a saída lateral, os apoios no topo, as rampas de até 0,9 radiano e a Tração até um fio transversal. O comando `node tools/hero/studio.mjs grip link` grava em `output/hero/` as folhas `wall.png`, `vault.png`, `post.png`, `awning.png`, `corners.png`, `link.png` e `cable.png`.

Na revisão local a 60 Hz, 1.151 quadros de escalada, transposição, salto lateral e passagem para o fio tinham superfícies próximas da malha. A maior interseção observada nos membros passou de 14,4 cm para 3,5 mm. Na primeira parte da transposição, a superfície das luvas permaneceu a cerca de 1 cm do topo. Em 848 quadros acima de 13 m/s nos seis cabos do porto, o erro vertical dos pontos das solas em relação à tangente ficou abaixo de 1 mm.

O teste da última passada inspeciona a malha em seis arrancadas frontais e diagonais. Com a prévia, os dedos deixaram de atravessar a parede nos dois quadros que antecedem o apoio na partida a 50 cm da fachada. Em sete séries locais de 20 mil chamadas no Node, a mediana da consulta foi de 0,24 microssegundo em espaço aberto e 0,36 microssegundo perto da Gráfica. Esse ensaio mede apenas a consulta em CPU. Detalhes decorativos fora dos volumes físicos, como ferragens dos postes, ainda podem atravessar a roupa.

Os cinco testes em `tests/hero.surf.test.ts` verificam apoio, curvas, salto, combate e disparos laterais. O teste de combate mede o ponto mais baixo da malha animada, incluindo o contato do pé de apoio no chute. Para conferir a silhueta, `node tools/hero/studio.mjs surf` grava as folhas `surf.png`, `carve.png`, `surf-jump.png` e `surf-actions.png` em `output/hero/`.

Com Chrome instalado, `node tools/hero/studio.mjs body face palettes modes run fight turn gait details game` rende as folhas de referência em `output/hero/` e encerra o servidor local. O estúdio usa Vite na porta 5192 com observação de arquivos e atualização automática desligadas. O argumento `game` abre `tools/hero/review.html`, que usa as classes reais do jogo e da personalização, qualidade ultra e intervalos de 1/60 s. A sequência envia W, Shift e Espaço para verificar a saída do telhado, a troca de cabo, o deslizamento, a impulsão e a flutuação.

Os argumentos opcionais `before` e `after` selecionam subpastas para comparar versões. As capturas gravadas em 17 de dezembro de 2026 incluem os mesmos enquadramentos em `output/hero/before/` e `output/hero/after/`. Entre os dois ensaios, o movimento do jogo recebeu atualizações independentes. Os pontos coincidem até o deslizamento. O salto e a flutuação ficam em posições diferentes na cidade. A geometria e as poses no estúdio podem ser comparadas diretamente.

O modelo passou de 29.834 para 39.882 triângulos e manteve quatro chamadas de desenho. O passe de sombras adiciona três chamadas e 38.870 triângulos. O piso do estúdio adiciona dois triângulos e uma chamada quando visível. Em 15 medições de 10 mil repetições no Chrome sem janela, a mediana da atualização isolada da corrida foi de 10,59 microssegundos por pose. O intervalo observado foi de 8,65 a 21,88 microssegundos, excluindo renderização, sombras e cena.

O teste de passada mede o deslocamento de cada sola em relação ao piso enquanto o ponto de referência permanece a menos de 3 mm dele. Na caminhada e na corrida de frente, a 120 Hz, o limite médio é 0,4 mm por quadro para as cinco velocidades testadas de 1 a 10,8 m/s. O teste de cabo usa tangentes inclinadas nos dois sentidos, com a personagem ainda virada em relação ao fio. O desvio lateral do apoio deve ficar abaixo de 9 mm. Em repouso e a 17,5 m/s as duas solas permaneceram apoiadas nos 240 quadros de cada ensaio.

## Direção de movimento

- **Repouso e corrida.** Respiração, transferência discreta de peso, rotação contrária de ombros e quadris, impulsão do pé de trás e aterrissagem com o joelho flexionado. Integrar a fase pelo deslocamento no chão e ajustar o comprimento da passada. Limitar a cadência nas velocidades altas.
- **Salto, queda e flutuação.** Separar as pernas na impulsão, recolher os joelhos no ápice e estender para a aterrissagem. Na flutuação, deslocar o peso para a frente e levar as palmas para baixo e para trás.
- **Fio.** Apoiar cada pé no eixo estreito, baixar a pelve, abrir os braços para equilibrar e acompanhar a inclinação da linha. Diferenciar a silhueta de flutuação.
- **Escalada e borda.** Alternar mão e pé opostos, manter joelhos afastados e respeitar a distância até a fachada. Na borda, plantar as mãos, puxar o peito e colocar o joelho acima do parapeito.
- **Combate.** Somar mira ao movimento das pernas. Fazer a antecipação começar no quadril, projetar o ombro e estender o antebraço no contato. Recolher a mão antes de voltar à guarda. Preservar a legibilidade do lado que golpeia.
- **Movimento secundário.** Usar inércia amortecida no tecido e cabelo, com limites de comprimento e de curvatura. Tratar pausa, reinício, teleporte e quadros demorados para evitar impulsos artificiais.

## Critérios de revisão

1. Comparar frente, perfil, costas e três quartos na luz do cenário e em fundo neutro. Verificar leitura do rosto, capuz, símbolo e manoplas a 150 e 350 px de altura.
2. Examinar os extremos de cada ação e as transições a 30, 60 e 120 quadros por segundo. Procurar interseções, pés que escorregam ou atravessam o chão, braços que atravessam o tronco e intervalos visíveis nas juntas.
3. Conferir a trajetória das mãos em relação ao alvo e a posição de cada ponto de referência com o grupo transladado e girado. Testar mira alta e baixa, corrida lateral, troca de sentido, subida e pausa.
4. Medir triângulos, chamadas de desenho e custo de atualização no jogo completo. Reaproveitar vetores temporários, materiais e geometria. Não adicionar luzes ou pós-processamento à personagem. O cenário e os efeitos são responsabilidade da integração.
5. Verificar todas as paletas na iluminação final, inclusive sombras fortes. Conferir criação e descarte repetidos e registrar a procedência dos recursos efetivamente utilizados.

## Provador

As quatro cores combinam com cinco estampas. Abra **Personagem** e alterne entre **Cor do traje** e **Estampa**. A prévia também mostra desenhos bloqueados. Confirmar aplica a combinação à partida e ao próximo carregamento. Voltar sem confirmar descarta a prévia.

| Estampa | Como obter |
| --- | --- |
| Original e Rastro | Disponíveis desde o início |
| Mosaico | Encontre todas as células de energia |
| Sentinela | Vença todas as arenas |
| Aurora | Alcance o tempo de ouro nas três provas |

Cada conquista depende dos IDs de locais e tempos já salvos. Uma nova instalação do código reconhece o progresso anterior se o navegador mantiver os dados na mesma origem. Os desenhos são cosméticos. Nenhuma escolha altera dano ou movimento.

Em `src/hero/pattern.ts` a posição anterior à animação serve de molde. Um atributo de um byte seleciona as partes tingidas da jaqueta e do capuz, deixando o rosto, a faixa e os acessórios intactos. A estampa acompanha os ossos, preserva um campo liso atrás do emblema e mantém os quatro grupos de desenho. A seleção muda um parâmetro do material. O teste `node tools/qa-wardrobe.mjs` verifica a combinação, o bloqueio de uma amostra, os recordes necessários para equipar Aurora e a persistência depois de recarregar.

Na carona, o movimento relativo determina a passada. A velocidade do apoio determina a pressão do vento e a transferência lateral do peso. A figura flexiona os joelhos e afasta os pés em repouso. A cinemática inversa mantém os pés plantados, inclusive nas curvas.

Ao subir pela lateral de um veículo, a normal da porta acompanha a curva. A pressão das mãos usa o plano da cabine e continua através da junção das duas seções do teto. Em carros baixos, Íris flexiona mais o quadril e o tronco até apoiar o pé direito. Os testes em `tests/hero.boarding.test.ts` medem o contato a 30, 60, 120 e 165 Hz.

## Pouso

O controlador registra o módulo da velocidade vertical antes de zerar a queda no contato. A pose recebe esse valor uma vez, mesmo quando um único quadro da tela engloba vários passos de física. O som e a vibração usam a mesma medida. O provador e o fantasma usam a última amostra da descida.

Ao aterrissar durante a corrida, Íris volta à passada com o pé que estava à frente no ar. Durante o planeio ela estende as pernas ao se aproximar de uma superfície firme. O quadril baixa depois do contato e o movimento dos ombros acompanha com um pequeno atraso. Na água, a postura de surfe trata a entrada. O mergulho de combate mantém sua própria animação de impacto.

Em `tests/hero.landing.test.ts`, a 30, 60, 120 e 165 Hz, a queda vertical sem avanço de 2,65 m/s produziu cerca de 5 cm de flexão do quadril em relação ao repouso. Um salto de 10,7 m/s produziu de 14 a 15 cm e a queda de 22 m/s, de 24 a 26 cm. A resposta satura nas grandes quedas sem alterar a aceleração da personagem nem a fila dos comandos.

## Equilíbrio nos fios

Em **Personagem**, passe de **Luva** para **Fio** para observar a passada, o deslize e o impulso sobre um trecho de cabo na plataforma. No jogo livre, aponte para a próxima rua ainda no fio. Íris antecipa a saída com o olhar nos últimos 220 ms, limitada a 3,3 metros do poste. A decisão de movimento usa o comando atual até a travessia. Na curva, um braço sobe e o outro baixa. A cintura acompanha a troca de apoio. Ao inverter a direção, o pé de trás vira o da frente antes de a ponta da bota completar o giro.

Para testar a diferença, use o impulso na direção do cabo e depois para fora dele. No primeiro caso as duas solas continuam no fio e Íris recolhe os braços e abaixa o tronco. No segundo, ela sai da rede em voo. As novas gravações de fantasma preservam essa distinção no formato que já existia.

A faísca acompanha a projeção da sola apoiada. Durante o deslize, fica na bota de trás. O rastro usa as últimas 22 posições da simulação a 120 Hz e acompanha o caminho do cabo nos cruzamentos. A opção de efeitos reduzidos conserva a linha e remove os arcos secundários. A câmera de foto pode percorrer a curva com o tempo parado.

## Cabeça, rosto e acessórios

Na tela **Personagem**, abra **Cabeça**. O provador aproxima a câmera do rosto e lembra a distância usada para a roupa ao voltar de aba. Use o mouse, A e D ou o analógico direito para girar. **F**, **□** ou **X** no controle Xbox alterna o zoom. Em **Rosto** dá para usar máscara, deixar o rosto descoberto ou vestir um respirador. Confirmar aplica a cor, a estampa disponível, o cabelo e o rosto de uma vez. Voltar descarta as mudanças. Todos os acessórios ficam disponíveis desde o início.

| Opção | Característica |
| --- | --- |
| Capuz | Gola alta e detalhes na cor do traje |
| Tranças | Fecho de cobre e cabelo que responde a curvas e velocidade |
| Lenço | Coque trançado e nó na lateral da faixa |
| Visor | Lentes azul-petróleo, hastes e rebites metálicos |

Veja as [contagens por combinação de rosto e cabelo](iris.md).

A malha mantém quatro materiais. A parte variável de cada conjunto de vértices e índices é atualizada pela seleção, sem desmontar o esqueleto nem mudar os apoios, a altura de colisão ou o alcance. Cada conjunto reserva espaço para a maior opção daquele material. Íris e o fantasma usam a mesma geometria e a mesma ordem de articulações, com animações independentes.

O teste `node tools/qa-style.mjs` entra pelo menu, toca cada opção, troca cor e estampa, recarrega, desfaz uma troca e percorre a fachada leste com teclado e dois controles simulados. `node tools/qa-wall.mjs` registra as poses do salto entre paredes e da passagem da Gráfica para o fio.
