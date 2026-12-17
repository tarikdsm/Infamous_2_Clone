# Estação das Marés

A antiga gare de barcas de Porto Âmbar ocupa 76 × 48 m na baía sul. A escadaria prolonga a avenida em X = 80 e liga o cais à praça coberta. O salão, o canal e as coberturas ficam no mesmo mundo aberto da cidade, sem troca de cena.

A planta, as lajes escalonadas, as nervuras, os letreiros vetoriais e os mosaicos são autorais. As superfícies usam o atlas municipal existente. Não há modelos, fontes ou texturas externos. As duas alas têm estrutura de concreto com bordas de cobre, madeira no teto, cerâmica azul e frisos luminosos. A abertura central deixa entrar o sol da tarde sobre o mostrador de latão da galeria sul.

## Exploração

| Acesso | Percurso |
| --- | --- |
| Avenida | Atravesse a orla em `(80, 0, 168)` e suba os 24 degraus até a praça, em Y = 4,68 m. |
| Passarelas | Os eixos X = 54 e 104 ligam os dois lados da praça por cima da água. |
| Mezanino | Da entrada, siga à esquerda para o primeiro lance da ala leste em X = 110,3. Chegando a Y = 10,92 m, vire para a escada paralela, em X = 114,75. |
| Coberturas | A segunda escada desemboca em Y = 17,16 m. As duas abas sobem até 22,62 e 20,28 m. Os degraus da rota a pé têm 19,5 cm de altura. |
| Plataformas suspensas | A oeste, alinhe-se com X = 45,5 e avance ao sul desde Z = 186. Seis saltos normais levam ao mezanino. A diferença de altura é de 1,04 m por salto. |
| Torre | Em `(54, 186)` no plano da baía, as quatro faces sobem desde o salão até o mirante a 31,2 m. O mastro dá acesso ao fio a 37,6 m. |
| Canal | Entre por leste ou oeste em Z = 204. Há 14 m entre margens, com 13,62 m livres onde ficam as escadas de resgate. Sob as passarelas há 6,44 m até o fundo da laje a partir da superfície de surfe. |
| Saída da água | Em X = 63 ou 87, avance para qualquer margem e suba pela escada. Outra opção é usar a Ascensão em `(71, −2.5, 204)` com corrida em direção ao norte para alcançar o mezanino. |
| Abertura central | A claraboia mede 28 × 20 m. A partir de `(92, 4.68, 196)`, use a Ascensão na vertical e direcione a corrida para leste perto do topo do salto para alcançar a cobertura da ala leste. |

O marco `estacao`, de tipo `port`, fica em `(94, 4.68, 219)`. A chegada usa rotação horizontal de −0,88 rad e inclinação de +0,14 rad. A torre, os condutores e o céu aparecem sob o arco. O teste verifica o caminho da luz entre a posição de chegada e o sol a partir do piso, dos olhos e da câmera. A torre e os letreiros ficam a sudeste da Gráfica, em sentido oposto ao poente.

## Rede e estrutura

A linha alta liga os postes X = 34,5 e 154,5 de Z = 165,5. Ela passa pelo relógio e por dois mastros no teto, com quatro vãos. A linha interna liga os postes X = 74,5 e 114,5 da mesma orla, contorna o canal pelo mezanino e cruza a água duas vezes em cinco vãos. Dá para sair a pé do mezanino norte diretamente para os condutores em X = 74,5 ou 102, na altura de Z = 192. Os nove vãos admitem travessia nos dois sentidos.

Os três círculos azuis são bobinas de indução. Um está no canal e os outros dois ficam na margem interna do salão em X = 80 e 92, Z = 196. A até 1,6 m do centro, no mesmo piso, use **R** para absorver carga ou **R + Espaço** para subir. No controle, segure **△** e toque **L1** ou segure **Y** e toque **LB**. A Ascensão custa 25 de carga. O custo só é aplicado depois de verificar a folga para decolar.

A Ascensão utiliza a folga física disponível. Na linha interna há lajes sobre partes do percurso. O eixo de X = 80, Z = 204, no meio do canal, fica totalmente aberto. O vão de luz em volta da torre permite escalar os quatro lados sem bater nas lajes superiores.

`src/city/estacao-plan.ts` monta os 393 sólidos da estação, três mastros e nove fios depois da rede alta. Os identificadores anteriores permanecem estáveis. As plataformas têm tirantes físicos nos cantos expostos. As jardineiras, bancos, bilheterias, escadas e guarda-corpos também têm colisão. Filetes de acabamento, cabos auxiliares, plantas e sinalização são decorativos.

`src/city/estacao.ts`, `estacao-shell.ts` e `estacao-craft.ts` montam três lotes estáticos. A estrutura permanente participa da reflexão da água. Acessórios e detalhes finos seguem as distâncias e sombras de proximidade da cidade. A chuva usa os volumes das lajes, com uma abertura sobre o canal.

## Medições

| Componente | Triângulos | Vértices | Bytes de atributos e índices |
| --- | ---: | ---: | ---: |
| Estrutura permanente | 11.828 | 23.360 | 678.328 |
| Acabamento próximo | 19.048 | 36.900 | 1.073.688 |
| Detalhes finos | 14.134 | 25.532 | 748.636 |
| Postes e fios nos setores existentes | 9.330 | 9.210 | 295.440 |
| **Total** | **54.340** | **95.002** | **2.796.092** |

`node --import tsx tools/estacao-cost.ts` mede a montagem da malha e a conversão em buffers. Em Node 26.12.1, com 30 amostras após cinco de aquecimento, a mediana foi de 27,9 ms e o percentil 95 foi de 50,8 ms. A montagem ocorre no carregamento do mundo. A medição de tempo precede a inclusão dos discos de indução. A tabela já inclui os discos.

`node tools/estacao-views.mjs --sample` registrou 29 imagens e os dados brutos em `output/estacao/views.json`. O Chrome headless com perfil temporário usou uma GeForce RTX 3070 Laptop via ANGLE/D3D11, Ultra a 1600 × 900 com resolução fixa, sem áudio e sem erros de navegador. As vistas `externa`, `perfil` e `perfil-noite` usam câmera livre. As demais usam a câmera do jogo. A vista `ascensao` mostra o arco a partir do fio. O teste `node tools/qa-station.mjs` usa teclado e controles simulados no Chrome. Ele verifica quatro níveis sobrepostos, a chegada pelo condutor, o gasto real de carga, a passagem pela claraboia e o pouso no mezanino após sair do canal. Após as capturas, a jardineira a sul da passarela oeste recuou 5,2 m para o lado, deixando a passagem central livre. Essa alteração passou na verificação de CPU.

| Cena | Média com a estação | Média com lotes ocultos | Chamadas com a estação | Chamadas com lotes ocultos |
| --- | ---: | ---: | ---: | ---: |
| Chegada | 6,19 ms | 6,06 ms | 201–202 | 195 |
| Canal | 6,50 ms | 6,12 ms | 148 | 142 |

O script alterna os três lotes na ordem visível, oculto, oculto, visível. Preserva a rede e o restante do jogo, com passo de simulação de 1/60 s. Para cada bloco, descarta oito quadros de aquecimento e mede 48 intervalos de `requestAnimationFrame`. As medianas ficaram entre 6,0 e 6,1 ms nos oito blocos. A cadência do navegador, as outras passagens de desenho e o trabalho concorrente na máquina limitam a comparação. Os valores representam a entrega de quadros do jogo e não isolam o custo de GPU.

## Verificações de CPU

- `npm run check` verifica os tipos.
- `node_modules/.bin/tsx.cmd --test tests/city.estacao.test.ts` cobre onze casos de travessia, luz, câmera, escalada, salto, impulso, fios, apoio e geometria.
- `node_modules/.bin/tsx.cmd --test tests/city*.test.ts tests/motion*.test.ts` verifica o conjunto de cidade e movimento.
- `node --import tsx tools/motion/climb.ts` completou a auditoria sem falhas, incluindo 6.383 varreduras frontais válidas.
- `node --import tsx tools/motion/links.ts` completou 3.101 transferências em 3.154 sondagens. Todos os 202 fios da cidade tiveram alvo alcançável e nenhuma transferência válida falhou.
