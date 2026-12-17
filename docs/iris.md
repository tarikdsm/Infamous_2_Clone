# Íris em movimento

Íris usa uma jaqueta curta de trabalho, sarja grossa, luvas de indução e botas magnéticas. O emblema nas costas permanece livre entre as alças. A faixa sai do ombro esquerdo e a trança alta cai à direita. Essa assimetria deixa as duas silhuetas visíveis na câmera de perseguição.

## Escultura

A personagem, a indumentária e as texturas são autorais. As superfícies são geradas em centímetros, convertidas para metros e ligadas ao esqueleto na criação da personagem.

- `eyes.ts` esculpe a órbita, o arco das sobrancelhas, a bochecha, a ponte do nariz e o pavilhão auricular. A abertura das pálpebras é uma superfície curva. A íris e a pupila acompanham o olhar dentro dela. A borda da pálpebra acompanha o piscar, com influência progressivamente menor até chegar à sobrancelha.
- `portrait.ts` e `headStyles.ts` formam a máscara, o capuz, o lenço e as tranças. Cada mecha principal começa dentro da linha do cabelo. Os fios se orientam pela curva da mecha e acompanham a rotação da cabeça. A aba do capuz fica presa em torno do rosto e a parte de trás tem folga.
- `outfit.ts` usa a mesma função de superfície para o tecido, os acabamentos e o emblema. O relevo começa nas axilas e se concentra junto às alças e à barra. As alças se estendem sobre os vales do tecido.
- `gauntlet.ts` envolve cada antebraço com um condutor helicoidal de cobre entre dois contatos. As falanges distais fecham em ângulos diferentes. Primeiro a base do polegar contorna o indicador. Perto do fim do aperto, a ponta cruza a lateral do punho. A malha da luva distribui a torção ao longo da dobra entre os dois dedos.
- `pants.ts` concentra as pregas atrás do joelho, acima das botas e junto às cintas. O tecido se prende ao quadril na parte superior. A perna assume a deformação abaixo da faixa da coxa.
- `boots.ts` mantém os ressaltos da sola a nove centímetros abaixo da articulação da bota. A biqueira e o arco interno sobem a partir desse plano. O peito do pé, os ilhoses e os cadarços usam a mesma superfície e os mesmos pesos no tornozelo.

## Dinâmica secundária

A cada quadro o jogo define a pose corporal e depois atualiza tranças, tecido e falanges. Esses movimentos só controlam os ossos visuais. Os pontos de apoio e de emissão dos poderes continuam nos pés e nas palmas.

`drape.ts` estima a aceleração pelo desvio entre as velocidades instantânea e suavizada, incluindo a condução em veículo ou barca. Essa diferença é transformada no espaço local da personagem. A velocidade angular é lida no grupo da personagem. Girar a plataforma do provador mantém a roupa em repouso relativo.

A barra, a presilha do cabo e a parte traseira do capuz usam molas amortecidas com solução analítica por quadro. A barra leva em conta a queda da borda inferior sob inclinação, para manter a folga do cinto. O cabo preso à fivela balança para fora do bolso.

A faixa tem seis trechos de nove centímetros. O primeiro segue o nó. Cada ponto livre segue a pose com inércia, arrasto e amortecimento. A integração usa subpassos de até 1/120 de segundo. Duas projeções por subpasso limitam a extensão e afastam o tecido do tronco, do braço esquerdo, do capuz e do chão. O giro mínimo entre a direção de referência e a resolvida preserva a torção da faixa.

Os contatos usam volumes aproximados. Mechas e tecido podem se tocar em poses extremas. A simulação não faz colisão triângulo a triângulo com todo o cenário.

`HeroPose.cut` descarta a velocidade acumulada ao viajar ou trocar de cena, inclusive sem deslocamento e com intervalo zero. Um salto superior a três metros entre amostras também reinicia a faixa. Cada instância tem seu próprio histórico.

## Materiais e integração

A personagem usa quatro lotes com um esqueleto compartilhado. Tecido, ferragens e pele projetam sombras. O quarto lote contém detalhes emissivos. Dois mapas procedurais de 256 × 256 texels empacotam relevo, rugosidade, pigmento e película de água. A chuva altera o brilho do metal, escurece a sarja e destaca gotas na pele e no couro. A luz noturna é regulada separadamente. O brilho fino das mechas acompanha a direção dos fios e perde intensidade com a distância.

A troca de cabeça reutiliza os mesmos buffers, materiais e esqueleto. A região reservada acomoda o maior acessório por lote. O intervalo de desenho inclui apenas a opção ativa. As cores, a máscara de estampa e a iluminação do rosto permanecem independentes. O fantasma compartilha a geometria e monta o mesmo esqueleto por `buildCharacter()`, com pose e material holográfico próprios.

O esqueleto tem 46 articulações. Os índices e atributos dos quatro lotes ocupam cerca de 5,27 MiB. Esse número inclui a reserva para troca de cabeça e exclui mapas, variantes na memória da CPU e recursos temporários da montagem.

| Cabeça | Triângulos visíveis na malha ativa |
| --- | ---: |
| Capuz | 79.958 |
| Tranças | 79.072 |
| Lenço | 77.996 |
| Visor | 79.452 |

Em uma vista com sombra direcional, o capuz leva a 158.858 triângulos submetidos pela personagem, distribuídos em quatro chamadas de desenho e três de sombra.

## Verificação

```powershell
npm run check
node --import tsx --test tests/hero*.test.ts tests/wardrobe*.test.ts tests/ghost*.test.ts
```

Os testes cobrem os quatro estilos, paletas e estampas, altura, índices, pesos, descarte, alinhamento dos dois esqueletos e contatos na escalada, quinas, fio e hidroplanagem. `hero.drape.test.ts` verifica o comprimento dos segmentos a 30, 60 e 120 Hz, a frenagem, a curva, o salto, a volta ao provador com intervalo zero e a independência da plataforma giratória. Para cada mão, 65 amostras do movimento de fechar os dedos verificam a folga entre o polegar e o indicador.

## Medição no computador de teste

O ensaio usou Chrome, WebGL 2 e uma GeForce RTX 3070 Laptop, em 1.920 × 1.080. No perfil Ultra, a câmera ficou na cobertura inicial com a simulação parada. A visibilidade dos quatro lotes alternou em blocos. Cada rodada produziu 144 amostras válidas por condição. A tabela mostra a mediana do tempo de GPU da cena, incluindo as sombras.

| Iluminação e rodada | Íris oculta | Íris visível |
| --- | ---: | ---: |
| Pôr do sol, primeira | 2,272 ms | 2,386 ms |
| Pôr do sol, repetição | 2,219 ms | 2,321 ms |
| Chuva, primeira | 2,297 ms | 2,475 ms |
| Chuva, repetição | 2,233 ms | 2,426 ms |

As diferenças entre as medianas foram de 0,10 a 0,19 ms. O percentil 95 da cena variou de 14,2 a 18,5 ms, com picos nos dois estados de visibilidade. Uma câmera fixa e tempos tão variáveis não permitem estimar a taxa de quadros em combate.

No estúdio isolado, as medianas da atualização da pose foram 16,4 µs em corrida e 13,9 µs no retrato. Cada caso usou doze lotes de mil atualizações de animação.
