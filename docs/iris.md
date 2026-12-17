# Íris em movimento

Íris usa uma jaqueta curta de trabalho, sarja grossa, luvas de indução e botas magnéticas. O emblema nas costas permanece livre entre as alças. A faixa sai do ombro esquerdo e a trança alta cai à direita. Essa assimetria deixa as duas silhuetas visíveis na câmera de perseguição.

## Escultura

A personagem, a indumentária e as texturas são autorais. As superfícies são geradas em centímetros, convertidas para metros e ligadas ao esqueleto na criação da personagem.

- `eyes.ts` esculpe a órbita, o arco das sobrancelhas, a bochecha, a ponte do nariz e o pavilhão auricular. A abertura das pálpebras é uma superfície curva. A íris e a pupila acompanham o olhar dentro dela. A borda da pálpebra acompanha o piscar, com influência progressivamente menor até chegar à sobrancelha.
- `portrait.ts` e `headStyles.ts` formam a máscara, o capuz, o lenço e as tranças. Cada mecha principal começa dentro da linha do cabelo. Os fios se orientam pela curva da mecha e acompanham a rotação da cabeça. A aba do capuz fica presa em torno do rosto e a parte de trás tem folga.
- `outfit.ts` usa a mesma função de superfície para o tecido, os acabamentos e o emblema. O relevo começa nas axilas e se concentra junto às alças e à barra. As alças se estendem sobre os vales do tecido.
- `limbs.ts` distribui a deformação da copa da manga entre o braço e uma clavícula visual. A parte interna acompanha mais o ombro. A faixa preta e a ferramenta acompanham o braço. A borda da manga enrolada e seus pespontos seguem as mesmas pregas, inclusive quando o antebraço empurra o tecido para cima.
- `gauntlet.ts` envolve cada antebraço com um condutor helicoidal de cobre entre dois contatos. As falanges distais fecham em ângulos diferentes. Primeiro a base do polegar contorna o indicador. Perto do fim do aperto, a ponta cruza a lateral do punho. A malha da luva distribui a torção ao longo da dobra entre os dois dedos.
- `pants.ts` concentra as pregas atrás do joelho, acima das botas e junto às cintas. O tecido se prende ao quadril na parte superior. A costura externa contorna o joelho. A joelheira tem uma placa rígida sobre uma base de couro que cede nas extremidades.
- `boots.ts` mantém os ressaltos da sola a nove centímetros abaixo da articulação da bota. A biqueira e o arco interno sobem a partir desse plano. O peito do pé, os ilhoses e os cadarços usam a mesma superfície e os mesmos pesos no tornozelo.

## Rosto e expressão

`hero.setFaceStyle` controla o rosto independentemente do cabelo e do capuz. A máscara de tecido continua selecionada por padrão. O respirador de oficina usa um casco central e dois filtros de cobre, levemente virados para fora para não encobrir os olhos.

Em `face.ts`, a face descoberta é uma superfície contínua do queixo à testa. As seções do nariz descrevem a ponta, as abas e a base das narinas. Cada narina segue a inclinação dos triângulos sob ela. A curvatura das bochechas varia mais devagar para que as dobras do nariz terminem junto às abas. Os lábios têm bordas independentes em torno de uma cavidade escura. Os incisivos ficam presos à cabeça enquanto o lábio superior sobe.

`expression.ts` acrescenta quatro articulações para a mandíbula, o lábio superior e os dois cantos da boca. O movimento parte de uma respiração discreta em repouso. A frequência e a amplitude crescem com o esforço e voltam ao normal aos poucos. O impacto desloca um dos cantos da boca enquanto a mandíbula gira em torno de um eixo abaixo das orelhas. O amortecimento crítico controla a abertura, a tensão e o recuo. Um corte de cena limpa o histórico inclusive com intervalo zero.

Com qualquer uma das duas coberturas, o jogo troca a face descoberta por uma superfície recuada e mantém os olhos, as sobrancelhas e as orelhas. Não há lábios animados sob o tecido. Nesse estado, o controlador de expressão acompanha apenas o relógio da respiração.

## Dinâmica secundária

A cada quadro o jogo define a pose corporal e depois atualiza tranças, tecido e falanges. Esses movimentos só controlam os ossos visuais. Os pontos de apoio e de emissão dos poderes continuam nos pés e nas palmas.

`drape.ts` estima a aceleração pelo desvio entre as velocidades instantânea e suavizada, incluindo a condução em veículo ou barca. Essa diferença é transformada no espaço local da personagem. A velocidade angular é lida no grupo da personagem. Girar a plataforma do provador mantém a roupa em repouso relativo.

Cada clavícula acompanha a direção do cotovelo no espaço do tórax. A manga sobe ao levantar o braço e avança ou recua junto com o golpe ou a passada. Girar o braço em torno do seu comprimento preserva a posição da clavícula. As duas articulações ficam fora da cadeia que resolve o contato das mãos. A pose correspondente do fantasma usa a mesma função.

`flex.ts` usa a pose final dos braços e das pernas. A cada lado, dois ossos giram até a metade da flexão do cotovelo e do joelho. Na face externa, a pele e a sarja permanecem próximas desse arco. Na parte interna, os pesos transferem a influência mais cedo para o antebraço ou a perna e formam a dobra. Um terceiro osso levanta e comprime o punho da manga onde o antebraço se aproxima. A borda junto ao tríceps recua menos. As três correções são geométricas e acompanham o gesto mesmo ao pausar, saltar para outro instante da corrida ou mudar o traje.

Em `headBraid.ts`, as três mechas da trança se cruzam com variações graduais de espessura e espaçamento. Os núcleos se sobrepõem nas curvas. A ponta se alinha progressivamente com a corrente de ar em velocidade. A trança alta tem quatro trechos articulados. As mechas da têmpora e da nuca convergem no fecho de cobre.

A barra, a presilha do cabo, a gola e o capuz usam molas amortecidas com solução analítica por quadro. A barra estima sua aproximação do cinto projetando a elipse da bainha no plano da pelve. Ao dobrar o tronco, o tecido gira em torno da borda inferior, alarga e sobe até liberar a fivela. Os pesos das costuras e do zíper distribuem essa flexão pela cintura. O cabo preso à fivela balança para fora do bolso.

A frente da gola cede sob o queixo e as pontas das tranças. A borda superior desliza para a frente, enquanto a prega inferior conserva o volume. A gola volta devagar quando a cabeça se ergue. O capuz recolhido tem uma articulação separada na nuca. Com o capuz levantado, uma flexão profunda comprime o forro e vira a primeira dobra da faixa para passar pela costura traseira.

A faixa tem seis trechos de nove centímetros. O primeiro segue o nó. Cada ponto livre segue a pose com inércia, arrasto e amortecimento. A integração usa subpassos de até 1/120 de segundo. Duas projeções por subpasso limitam a extensão e afastam o tecido do tronco, da manga esquerda até o cotovelo, do capuz e do chão. O giro mínimo entre a direção de referência e a resolvida preserva a torção da faixa.

O fluxo de ar relativo é transformado para os eixos do tórax, inclusive durante mergulhos e curvas. Ao subir, a faixa pende para baixo contra o impulso. Ao descer, levanta. A chuva reduz a ondulação e retarda a resposta de cada trecho, dando mais peso à ponta solta e ao capuz.

Os contatos usam volumes aproximados. Mechas e tecido podem se tocar em poses extremas. A simulação não faz colisão triângulo a triângulo com todo o cenário.

`HeroPose.cut` descarta a velocidade acumulada ao viajar ou trocar de cena, inclusive sem deslocamento e com intervalo zero. Um salto superior a três metros entre amostras também reinicia a faixa. Cada instância tem seu próprio histórico.

## Materiais e integração

A personagem usa quatro lotes com um esqueleto compartilhado. Tecido, ferragens e pele projetam sombras. O quarto lote contém detalhes emissivos. Dois mapas procedurais de 256 × 256 texels empacotam relevo, rugosidade, pigmento e película de água. A chuva altera o brilho do metal, escurece a sarja e destaca gotas na pele e no couro. A luz noturna é regulada separadamente. O brilho fino das mechas acompanha a direção dos fios e perde intensidade com a distância.

A troca de cabeça e rosto reutiliza os mesmos buffers, materiais e esqueleto. Duas regiões reservadas em cada lote acomodam os acessórios. Os índices da combinação ativa ficam lado a lado em um único intervalo de desenho. As cores, a máscara de estampa e a iluminação do rosto permanecem independentes. O fantasma compartilha a geometria e monta o mesmo esqueleto por `buildCharacter()`, com pose e material holográfico próprios.

O esqueleto tem 60 articulações. Os índices e atributos dos quatro lotes ocupam cerca de 5,42 MiB. Esse número inclui a reserva para as trocas e exclui mapas, variantes na memória da CPU e recursos temporários da montagem. Os índices reservam espaço para 83.928 triângulos. A tabela mostra a contagem de triângulos em uso por combinação.

| Cabeça | Máscara | Sem máscara | Respirador |
| --- | ---: | ---: | ---: |
| Capuz | 79.966 | 80.334 | 80.350 |
| Tranças | 80.156 | 80.524 | 80.540 |
| Lenço | 78.004 | 78.372 | 78.388 |
| Visor | 79.460 | 79.828 | 79.844 |

Em uma vista com sombra direcional, o capuz com máscara de tecido leva a 158.874 triângulos submetidos pela personagem, distribuídos em quatro chamadas de desenho e três de sombra.

## Verificação

```powershell
npm run check
node --import tsx --test tests/hero*.test.ts tests/wardrobe*.test.ts tests/ghost*.test.ts
```

Os testes cobrem os quatro estilos, paletas e estampas, altura, índices, pesos, descarte, alinhamento dos dois esqueletos e contatos na escalada, quinas, fio e hidroplanagem. `hero.drape.test.ts` verifica o comprimento dos segmentos a 30, 60 e 120 Hz, a frenagem, a curva, o salto, a volta ao provador com intervalo zero e a independência da plataforma giratória. Para cada mão, 65 amostras do movimento de fechar os dedos verificam a folga entre o polegar e o indicador.

`hero.face.test.ts` mede a distância entre os vértices internos dos lábios de 30 a 165 Hz. O teste também verifica as doze combinações, os índices de cada acessório, a troca de paleta e a remoção das superfícies móveis sob as coberturas.

`hero.drape.test.ts` também compara a altura da ponta da faixa na subida e na descida, o percurso em chuva e tempo seco e o movimento do capuz recolhido. Nos gestos de avanço, planeio, mergulho, decolagem, aterrissagem e impacto, o teste transforma vértices da gola e da barra para os espaços locais da cabeça e da pelve.

`hero.shoulder.test.ts` percorre 49 ângulos por braço. Verifica o deslocamento contínuo da clavícula, o contato da mão e os pesos da manga, do tronco e da braçadeira. `hero.head.test.ts` projeta oito raios a partir do centro de cada uma de 40 seções da trança durante o equilíbrio no fio. Em cada direção deve haver cabelo além de 4,5 mm. Das 320 medições, nove falhavam em `750e512`. Todas passaram após a revisão da trama.

`hero.flex.test.ts` percorre 82 ângulos por lado com os pés e as mãos sob controle da cinemática original. Nas poses de repouso, pouso, chute, corrida, fio e escalada, verifica a espessura externa do cotovelo e do joelho. Três raios por joelho verificam a sobreposição da sarja, do couro e da placa.

O teste de pesponto lança raios para fora da manga a partir do centro de cada triângulo da linha. Nos dois braços, em repouso e na escalada, o tecido deve ficar sob a linha a menos de 1,5 mm de distância. Em ensaio separado, 35 dos 102 triângulos por manga da versão `13cb6c7` ficavam encobertos pela sarja em extensão. Após ajustar o traçado à dobra, os 108 triângulos por lado ficaram expostos nas sete flexões ensaiadas, de 0 a 145°.

Em uma medição separada com flexões fixas, um raio pelo eixo central de cada articulação mediu a distância do pivô até a superfície externa. Com o cotovelo direito a 140°, a pele passou de 18,3 mm em `13cb6c7` para 50,5 mm. Com o joelho direito a 160°, a sarja passou de 12,7 para 75,8 mm. Em extensão, as mesmas medidas variaram em até 1,1 mm entre as versões. Os valores descrevem essas seções da malha. A compressão interna é uma aproximação por pesos de vértice.

Em estúdio, 19 sequências a 60 Hz foram comparadas com a versão `14a1a08`, com leituras da malha a 12 ou 30 Hz conforme a duração. O levantamento cobriu parada, corrida, curva, fio, surfe, impulso, salto, queda, planeio, mergulho, avanço, corrida nos dois lados da parede, escalada, impacto, aterrissagem, tiro, soco e frenagem. Em tempo seco, o maior avanço vertical medido da ponta do queixo para dentro da gola passou de 48 mm para menos de 1 mm. A projeção usa vértices da face descoberta e o corte vertical dos triângulos da gola. A parte de trás da cabeça pode encostar nas pregas da nuca. Essas medidas valem para os instantes amostrados.

## Medição no computador de teste

O ensaio da versão com capuz e máscara, anterior à opção de rosto descoberto, usou Chrome, WebGL 2 e uma GeForce RTX 3070 Laptop em 1.920 × 1.080. No perfil Ultra, a câmera ficou na cobertura inicial com a simulação parada. A visibilidade dos quatro lotes alternou em blocos. Cada rodada produziu 144 amostras válidas por condição. A tabela mostra a mediana do tempo de GPU da cena, incluindo as sombras.

| Iluminação e rodada | Íris oculta | Íris visível |
| --- | ---: | ---: |
| Pôr do sol, primeira | 2,272 ms | 2,386 ms |
| Pôr do sol, repetição | 2,219 ms | 2,321 ms |
| Chuva, primeira | 2,297 ms | 2,475 ms |
| Chuva, repetição | 2,233 ms | 2,426 ms |

As diferenças entre as medianas foram de 0,10 a 0,19 ms. O percentil 95 da cena variou de 14,2 a 18,5 ms, com picos nos dois estados de visibilidade. Uma câmera fixa e tempos tão variáveis não permitem estimar a taxa de quadros em combate.

No estúdio isolado, as medianas da atualização da pose foram 16,4 µs em corrida e 13,9 µs no retrato. Cada caso usou doze lotes de mil atualizações de animação.

O controlador de expressão da versão seguinte foi medido separadamente no Node.js em vinte lotes de 120 mil atualizações por estilo, com velocidade de 6,5 m/s. A mediana ficou em 0,33 µs com o rosto descoberto e 0,013 µs com a máscara. Esse ensaio isolado exclui o desenho e a atualização dos outros ossos.

Em um ensaio separado de CPU no Node.js, a dinâmica da roupa em corrida a 10,8 m/s, com mudança de direção e passo de 1/60 s, levou 4,9 µs em tempo seco e 4,7 µs com chuva. Na versão `14a1a08` foram 3,0 e 2,9 µs. As medianas usam doze lotes de 12 mil atualizações por condição após três lotes de aquecimento. A preparação da pose foi medida à parte e descontada. O ensaio exclui renderização, animação primária e física da personagem.

Na revisão das clavículas e tranças, o estúdio comparou o desenho da personagem em equilíbrio no fio com `750e512`. O Chrome usou WebGL 2 em 1.600 × 900, com sombras, tranças e rosto descoberto. Em 120 leituras válidas por versão, a mediana de GPU foi de 0,252 ms antes e 0,253 ms depois. O percentil 90 passou de 0,422 para 0,449 ms.

No jogo, um percurso curto foi gravado em memória e reproduzido com o fantasma. O tempo de CPU da pose de Íris no fio passou de 23,57 para 23,21 µs. O da leitura e animação do fantasma passou de 20,75 para 21,32 µs. As medianas usam dez lotes de 1.400 atualizações por condição após dois lotes de aquecimento. As diferenças são pequenas diante da variação entre execuções e não estimam o desempenho de uma partida inteira.

### Flexão dos cotovelos e joelhos

O ensaio de estúdio comparou a personagem de `13cb6c7` com a revisão das mangas e joelheiras. O Chrome usou WebGL 2 na GeForce RTX 3070 Laptop, em 1.600 × 900 com sombras, tranças e rosto descoberto. Cada rodada alternou as duas versões e reuniu 120 leituras válidas de GPU por versão, após aquecimento.

| Rodada | Mediana anterior | Mediana revista | P90 anterior | P90 revisto |
| --- | ---: | ---: | ---: | ---: |
| Primeira | 0,255 ms | 0,255 ms | 0,278 ms | 0,276 ms |
| Segunda | 0,255 ms | 0,256 ms | 0,432 ms | 0,354 ms |

No jogo, cada versão percorreu o início do trajeto e gravou uma corrida na memória para reprodução com o fantasma. As duas rodadas inverteram a ordem das versões. As medianas de CPU em dez lotes de 1.400 atualizações, após dois lotes de aquecimento, ficaram entre 21,86 e 22,61 µs para a pose anterior de Íris no fio e entre 23,36 e 23,39 µs para a revista. A leitura e atualização do fantasma variaram de 19,57 a 21,43 µs antes e de 19,36 a 20,04 µs depois. O jogo usa a mesma geometria e dois esqueletos independentes de 60 articulações. Esses tempos medem a pose completa, incluindo as demais mudanças de animação desde a referência.
