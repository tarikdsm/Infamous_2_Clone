# Cais da ilha de Porto Âmbar

O módulo `src/city/quay.ts` desenha os quatro paredões na construção da cidade. A chamada `seawall(layers, x, z)` precede `blockSurface` e só acrescenta geometria nos 28 setores da borda. Os quatro cantos recebem dois lados unidos em meia-esquadria. O remate chanfrado fecha os 8 cm entre o topo da fundação e o piso.

## Leitura a partir da água

As juntas espaçadas a cada 8 m delimitam os painéis de concreto. A altura da linha de maré usa uma coordenada contínua ao longo dos 1.344 m da ilha, inclusive na passagem de um setor ao seguinte. O sal, as manchas junto às saídas de água e a oxidação sob os parafusos variam com uma semente fixa.

Cada lado tem 14 placas espaçadas a cada 24 m. A numeração segue do norte para oeste, sul e leste, de 01 a 56. Escadas e réguas de maré se alternam junto às placas. As faces norte e leste têm defensas verticais de borracha com nervuras e pintura de segurança. A oeste e a sul, pneus vazados suspensos por cabos têm altura e quantidade variáveis.

Os elementos são visuais. A escalada continua usando a superfície de colisão da ilha, sem uma ação especial para escadas. A maior saliência mede 16,4 cm em direção à água. A pintura no calçadão fica 9 mm acima do piso e avança até 49,5 cm para dentro da ilha.

## Renderização

A geometria é original e procedural. Todos os acabamentos usam o atlas e o material existentes na cidade. As placas usam segmentos geométricos e a mesma resposta das luminárias ao clima. No modo com reflexão da baía, os números e luminárias entram na imagem refletida através de `solid`. As cordas, os pneus e degraus individuais seguem o recorte de distância de `nearby` e ficam fora desse passe. O módulo não faz trabalho por quadro e não cria luzes dinâmicas.

Medições locais em Node 26.12.1 para a ilha inteira, com os três níveis presentes simultaneamente.

| Camada | Triângulos | Vértices | Bytes dos atributos e índices |
| --- | ---: | ---: | ---: |
| `solid` | 5.558 | 11.116 | 322.364 |
| `nearby` | 19.088 | 31.604 | 936.232 |
| `detail` | 4.880 | 9.760 | 283.040 |
| Total | 29.526 | 52.480 | 1.541.636 |

O comparativo em CPU montou os 28 setores da orla com ruas, construções, mobiliário, postes e fios, uma vez sem e outra com o cais. Os lotes permaneceram em 84, todos com índices de 16 bits. O total nesses setores passou de 277.496 para 307.022 triângulos. A quantidade de lotes existentes desenhados em cada quadro depende do enquadramento e da qualidade.

Em uma medição isolada de construção e conversão dos lotes do cais para buffers, a mediana foi 13,3 ms e o percentil 95 foi 19,1 ms em 30 repetições após seis de aquecimento. Essas medições avaliam o carregamento em CPU. O tempo de GPU e o FPS do jogo completo não foram medidos aqui.

## Verificação

Os dois testes de `node_modules/.bin/tsx.cmd --test tests/city.quay.test.ts` passaram. Eles cobrem o limite de saliência, o encaixe nos setores, os lotes existentes, o orçamento de geometria, a continuidade do remate e a distribuição das luzes refletidas. Para verificar também os outros componentes da cidade, execute `npm run check` e `node_modules/.bin/tsx.cmd --test tests/city*.test.ts`.

Na revisão visual foram usadas as capturas integradas de 1.600 × 900 em `output/qa-livre`. A vista sul em `parede.jpg` e `longitudinal.jpg` mostra a escada, as fixações dos pneus e a transição entre concreto seco e molhado. A vista em `escuro.jpg` confirma a placa 36 acesa e refletida. A vista em `leste.jpg` mostra o número 50, uma defensa e o reflexo diurno. As capturas são evidências locais de revisão.
