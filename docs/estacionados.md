# Estacionados de Porto Âmbar

A frota tem 50 automóveis, 17 furgões de serviço e 15 ônibus da linha 05 Maré. As carrocerias são originais, modeladas em TypeScript em metros. As placas de Porto Âmbar, a pintura municipal e os anúncios dos comerciantes usam o atlas original da cidade. A vela de duas cores no radiador é um emblema desenhado em geometria. Cada vaga ganhou um registro exclusivo de três dígitos, derivado do identificador existente e desenhado sobre a faixa inferior da placa. Nenhum modelo, marca real, textura externa ou licença nova foi incorporado.

## Forma e circulação

Cada vaga continua definida no gerador da cidade. A montagem em `fixtures.ts` chama `parkedVehicle` com a posição, as dimensões e o identificador existentes. O eixo local longitudinal positivo aponta à frente. O lado negativo transversal olha para a calçada. Os faróis, as lanternas e o campo de iluminação seguem o mesmo sinal de faixa. Assim, as duas portas sanfonadas do ônibus ficam do lado de embarque.

- `vehicle-shape.ts` define seções de carroceria, projeção sobre os para-choques e os recortes arredondados.
- `vehicle-body.ts` cobre caixas de roda escavadas, saias, capô, ombro da carroceria e cabine. Os arcos e o piso inferior são separados para manter o vão entre banda de rodagem e chapa.
- `vehicle-wheel.ts` modela o pneu, o aro, os raios, o cubo e os parafusos. Os automóveis têm discos perfurados e pinças coloridas recuadas atrás dos raios. Os furgões e ônibus usam rodas de aço estampado. O eixo traseiro do ônibus tem cubos salientes. A camada de perto acrescenta o relevo dos raios sobre o aro simplificado, cujo contorno fica escondido atrás da borda usinada.
- `vehicle-livery.ts` desenha os canais de chuva, os vidros do teto, as longarinas baixas, as saias, as grelhas de ventilação e os trilhos de porta. O corredor central do teto continua livre de carga.
- `vehicle-fascia.ts` acompanha as superfícies curvas com grelhas, projetores, iluminação de posição, retrorrefletores, emblema, recortes e placas.
- `vehicles.ts` monta os vidros abaulados, puxadores, limpadores, retrovisores, portas e acabamentos próprios dos ônibus e das entregas.
- `vehicle-finish.ts` dá verniz à pintura e simula reflexos do horizonte e a paralaxe dos assentos em vidro opaco. Não exige outro alvo de renderização. Os vidros são uma aproximação visual e as cabines permanecem fechadas.

### Modelos da revisão de acabamento

As três carrocerias usam o mesmo espaço de estacionamento, com variações de entre-eixos, inclinação dos ombros da cabine, raios dos cantos, arcos das rodas e recorte dos para-choques. Cada uma conserva a posição original dos planos inclinados e a altura do teto. Os comandos e os filtros de oclusão continuam os mesmos.

| Quantidade | Carroceria | Identificação visual | Triângulos por unidade de perto |
| ---: | --- | --- | ---: |
| 12 | Cupê | Duas portas, cabine afunilada, saídas de ar na lateral, teto panorâmico bipartido e cinco raios | 7.182 a 7.210 |
| 17 | Utilitário compacto | Grade vertical, projetores quadrados, alargadores, teto contrastante, longarinas e seis raios | 7.582 a 7.622 |
| 21 | Familiar | Três projetores de cada lado, lanternas auxiliares duplas, sete ou nove raios, teto solar em parte da frota | 7.684 a 7.836 |
| 17 | Furgão | Anúncios de comerciantes locais, porta deslizante, dobradiças, duas janelas traseiras e rodas de oito aberturas | 6.870 a 6.914 |
| 15 | Ônibus | Número de frota correspondente à placa, pictograma de acesso na porta da frente, rodas de dez aberturas | 7.468 a 7.564 |

Os perfis e grafismos foram modelados para Porto Âmbar. A referência de comparação foi a frota em circulação do próprio jogo. A cabine de um veículo estacionado usa reflexos e formas projetadas dos bancos, encostos de cabeça, volante, espelho e painel. Os assentos e a paisagem através dos vidros não reproduzem a geometria do lado oposto da rua. O material dos freios usa a faixa de V de −21 a −20 na peça lisa do atlas e conserva o canal alfa da cena.

Os carros, furgões e ônibus conservam respectivamente 1,50 m, 2,30 m e 3,10 m de altura física. Rodas apoiadas no zero e tetos na altura do colisor são verificados nos 82 veículos. As duas laterais de cada um passam pelo controlador de movimento a 120 Hz, em aproximações pelo asfalto e pela calçada. Espelhos e frisos são decorativos. O relevo técnico do teto do ônibus chega a 8,2 cm acima do apoio.

## Acesso pelo capô

`vehicle-profile.ts` compartilha as medidas do desenho com a grade de colisão e o posicionamento das pernas. O módulo contém apenas aritmética e tipos. O mundo físico conserva os identificadores, as coordenadas e as dimensões externas da planta. A subdivisão fica restrita à grade interna de `CollisionWorld`. Os ônibus conservam a caixa inteira. A barca e os veículos em movimento continuam a fornecer suas próprias peças.

| Perfil | Primeiro apoio | Variação por degrau interno | Cobertura |
| --- | ---: | ---: | ---: |
| Automóvel, pelo capô ou pela traseira | 0,934 m | 0,189 m | 1,50 m |
| Furgão, pelo capô | 1,057 m | 0,249 m | 2,30 m |

A traseira do furgão dá acesso direto ao teto por escalada. As duas extremidades inclinadas dos automóveis seguem os comprimentos individuais dos vidros. No bagageiro mais curto os degraus têm pelo menos 9,4 cm, para a corrida a 120 Hz atravessar uma junta de cada vez. Cada volume interno começa na base e cobre o piso anterior. A consulta de apoio descarta esse piso coberto. O raio de 32 cm vale em todo o contorno externo. Nas juntas internas, a subida acontece quando o eixo dos pés atravessa a junta. Assim, o ombro não empurra o corpo para cima antes do vidro. A escalada pode parar na junta seguinte da mesma carroceria ao subir pela quina.

O mapa usa os pisos expostos e confere a linha de visão da câmera até o ponto de chegada. Uma prévia sobre o capô pode precisar olhar pela frente ou de lado porque o para-brisa encobre os pés na vista traseira.

O posicionamento visual das pernas segue uma aproximação contínua da chapa, do vidro convexo e da curva do teto. A amostra central acompanha a altura apresentada entre os passos da simulação. Para cada pé, o comprimento e o raio projetados da sola orientam o calcanhar e o bico. Na subida íngreme, a passada encurta no eixo longitudinal do furgão. O quadril acompanha a altura interpolada. A transição entre repouso e caminhada conserva a resposta imediata das pernas nesse apoio. Palheta, frisos, borda arredondada do para-choque e espessura da borracha não têm colisão individual. A posição física do personagem ainda progride em degraus, e parte da bota pode ultrapassar a borda na passada.

### Regressão em CPU

- `tests/city.vehicle-support.test.ts` verifica a consulta sob cada teto, a identidade do raio ao ignorar o veículo, os níveis do mapa, 604 chegadas e retornos nas bordas dos volumes e 804 travessias longitudinais em três faixas, em ambos os sentidos, caminhando e correndo. Cobre ainda as quinas e as juntas vistas da calçada e do asfalto.
- `tests/city.vehicle-feet.test.ts` executa o esqueleto animado e mede seis pontos das solas diretamente contra os triângulos dos três níveis de detalhe juntos. Há três tipos de automóvel e um furgão, em diagonal, subindo e descendo, com o instante de desenho a 45% do intervalo entre passos. Verifica repouso, caminhada e corrida. O limite de penetração das amostras é 2,4 cm. Durante a caminhada, a média das distâncias absolutas do ponto mais próximo fica abaixo de 2,4 cm. O teste não exige contato no ar durante uma passada de corrida.
- O mesmo ensaio acompanha o chute e o retorno da perna em cinco posições por veículo. No furgão, o quadril se afasta gradualmente do vidro ao longo da subida e volta à posição habitual no teto. Quando a sola direita atingiria a cabine, o alvo visual do chute recua até o ponto de contato. Os tempos e o alcance da simulação de combate permanecem os mesmos. O teste exige pelo menos 14 cm de folga vertical dos centros dos joelhos no furgão durante essas sequências. A verificação por amostras não cobre todas as faces da roupa ou todas as orientações do jogador.
- Uma varredura complementar das quatro quinas dos 67 veículos, em ângulos de 1° a 89° em passos de 1°, nas duas velocidades, concluiu as 47.704 subidas. Outras 4.700 aproximações laterais variaram de −5,9 a +5,9 cm ao redor das emendas. O ensaio inclui as peças coincidentes da traseira vertical dos furgões.

As 235 caixas adicionais são geradas uma vez. Um ensaio local em Node alternou a grade original, reproduzida classificando os veículos como objetos sem subdivisão, e a grade nova. Em cada uma das 15 passagens medidas após quatro aquecimentos, percorreu 32.160 pontos sobre os 67 veículos, com `groundAt`, `canStand` e `raycast` vertical em cada ponto. A mediana por conjunto das três consultas passou de 1,16 para 1,65 microssegundo. O percentil 90 das médias por passagem passou de 1,20 para 1,78 microssegundo. É uma medição local concentrada nas vagas e exclui animação, tráfego e renderização.

## Geometria e materiais

A malha indexada `Batch.surface` usa uma grade com tangentes centradas para normais compartilhadas. Há uma quebra de normal em cada painel. A coordenada U continua reservada ao atlas e à visibilidade dos cabos. V abaixo de −1,5 no ladrilho liso distingue os acabamentos automotivos. O shader usa a parte fracionária de V para amostragem e preserva o alfa opaco que protege a máscara de poças. Os acabamentos automotivos não aparecem nas outras geometrias dos setores estáticos conferidos por `tools/estacionados-cpu.ts`.

Os três níveis da cidade são aditivos. No Ultra, a camada intermediária acompanha a mobília a 170 m e a fina a 83 m. Em Alta, os alcances são 113 m e 50 m. O cálculo usa a distância ao retângulo do setor e a histerese existente. Só as camadas permanente e intermediária entram na sombra. As superfícies de perto ficam fora do passe de profundidade das sombras.

## Verificação

```powershell
npm run check
node --import tsx --test tests/city.vehicle*.test.ts tests/city.geometry.test.ts
node --import tsx tools/motion/climb.ts
node --import tsx tools/estacionados-cpu.ts --sample
node tools/estacionados-views.mjs --label=final --sample
node tools/estacionados-views.mjs --label=controle --sample --empty hatch onibus rua
node tools/estacionados-views.mjs --label=completa --sample hatch onibus rua
```

O controle `--empty` omite a escrita dessas malhas apenas na instância de avaliação do Vite. Preserva os volumes físicos, reflexos de rua, campo de contato e trânsito em movimento. Use os mesmos nomes e a mesma ordem de cenas nos dois casos. A leitura de um pixel após desenhar inclui o custo de sincronização com a GPU. O valor medido é o tempo de desenho de uma vista congelada. O cálculo da simulação e a espera pela próxima apresentação ficam fora da medição.

## Medição da revisão de acabamento

Foram verificadas 44 vistas antes e depois, inclusive de cima, ao nível do chão e à noite. `output/estacionados/comparacao-frota.jpg` mostra a base à esquerda e o resultado à direita. `output/estacionados/colecao-frota.jpg` reúne 16 vistas do acabamento. As câmeras de inspeção são fixas no referencial de cada carro. A vista `rua` usa a câmera de jogo em terceira pessoa.

O verificador de tipos e os 157 testes de cidade, movimento e apoio das botas passaram. `tests/city.vehicle-trim.test.ts` confere a variação de carroceria e entre-eixos, a folga dos marcadores sobre os arcos, a profundidade dos quatro freios e o limite de altura das peças do teto. O teste de contato com os triângulos percorreu os três perfis de automóveis e o furgão.

| Malha dos 82 estacionados | Triângulos | Bytes |
| --- | ---: | ---: |
| Permanente | 102.976 | 2.847.564 |
| Intermediária | 119.258 | 3.892.540 |
| Detalhes | 386.622 | 11.447.396 |
| Total | 608.856 | 18.187.500 |

O armazenamento passou de 16,68 para 17,34 MiB. São 5.960 triângulos a mais, ou 0,99% sobre a frota da base `13cb6c7`. Nenhum lote foi acrescentado e nenhum setor passou a usar índices de 32 bits por conta da frota. Os alcances nominais continuam em 50 m na Alta e 83 m na Ultra para detalhes, com peças intermediárias até 113 e 170 m respectivamente.

O ensaio de CPU monta e empacota os 82 veículos com três malhas por vaga em Node, sem desenhar na GPU. Foram 15 passagens medidas após quatro de aquecimento. As medianas de duas execuções na base foram 242,9 e 258,3 ms. Nesta revisão foram 195,0 e 215,2 ms. A geração ocorre durante a montagem da cidade. Os números refletem o estado da máquina e a coleta de memória naquele momento.

### Desenho na RTX

Chrome em modo headless, ANGLE D3D11, RTX 3070 Laptop, Ultra a 1600 × 900, resolução dinâmica desligada. A cada amostra o ensaio força a leitura de um pixel após desenhar, sem avançar a simulação do jogo. Cada câmera teve 12 desenhos de aquecimento e 80 cronometrados por execução. As colunas mostram medianas em milissegundos. A primeira é a base visual anterior. A sequência final alterna frota completa, dois controles sem geometria estacionada e frota completa outra vez. Os controles continuam a incluir o shader e as vagas físicas.

| Câmera | Base anterior | Completa 1 | Vazio 1 | Vazio 2 | Completa 2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mercado | 10,0 | 7,7 | 8,6 | 9,0 | 7,0 |
| Ônibus | 9,2 | 7,4 | 6,7 | 7,3 | 8,7 |
| Familiar | 9,1 | 6,3 | 6,1 | 5,7 | 6,0 |
| Rua | 10,9 | 9,3 | 7,0 | 6,6 | 7,8 |
| Utilitário | 7,7 | 6,7 | 6,0 | 6,3 | 7,1 |
| Cupê | 9,0 | 8,1 | 7,1 | 7,9 | 5,9 |

Nas seis vistas medidas, o número de chamadas de desenho foi o mesmo na base anterior e na revisão. A diferença média entre as medianas das duas rodadas completas e dos controles foi de +0,31 ms. Por câmera, essa diferença variou de −1,45 a +1,75 ms. O percentil 90 chegou a 18,7 ms na sequência completa. A oscilação entre as rodadas impede atribuir ao acabamento uma melhora de velocidade. Medições de desenho com a cena parada também não incluem o custo total de uma partida.

Os registros de cada rodada ficam em `views.json` nas pastas `base-13cb`, `acabamento`, `sem-frota-1`, `sem-frota-2` e `acabamento-2` dentro de `output/estacionados`. Para repetir as quatro rodadas na revisão atual, use `node tools/estacionados-views.mjs --label=nome --sample` com um nome novo por execução e acrescente `--empty` às duas centrais. O conjunto cronometrado é composto por `hatch`, `onibus`, `sol`, `rua`, `orla` e `canal`. Na reprodução, faça as mesmas escolhas de vistas nas quatro rodadas para conservar a ordem do tráfego.

## Registro da primeira revisão de 17 de dezembro de 2026

O verificador de tipos passou, assim como os 137 testes de cidade e movimento. O ensaio específico chegou ao teto em 164 de 164 entradas pelas laterais. A varredura geral de escalada chegou pelas quatro faces de todos os veículos, com 328 êxitos e nenhuma partida obstruída.

| Malha nos 64 setores | Triângulos armazenados | Bytes adicionais sobre o controle |
| --- | ---: | ---: |
| Permanente | 102.976 | 2.844.912 |
| Intermediária | 117.792 | 3.846.304 |
| Detalhes | 382.128 | 10.799.032 |
| Total | 602.896 | 17.490.248 |

Nenhum setor precisou de índice de 32 bits adicional nem de lote extra. Os 16,68 MiB incluem índices e atributos dos três níveis antes do descarte por distância. A versão inicial usava 1.756.964 bytes e 50.906 triângulos. A variação é de cerca de 15,00 MiB. A maior parte do acréscimo fica no nível de detalhe. No enquadramento de perto, cada automóvel tem de 7.368 a 7.484 triângulos, cada furgão de 7.024 a 7.068 e cada ônibus de 7.404 a 7.452.

### Renderização

Chrome em modo headless, ANGLE D3D11, RTX 3070 Laptop, Ultra, 1600 × 900, resolução dinâmica desligada. Para cada cena, foram 12 desenhos de aquecimento e 80 medidos por execução. As colunas mostram as medianas em milissegundos na ordem real das execuções. A diferença compara a média das duas medianas com frota à média das duas sem frota.

| Vista | Completa 1 | Vazio 2 | Vazio 3 | Completa 2 | Diferença |
| --- | ---: | ---: | ---: | ---: | ---: |
| Automóvel do mercado | 5,30 | 4,90 | 5,40 | 5,30 | +0,15 |
| Ônibus | 5,10 | 4,70 | 4,70 | 4,50 | +0,10 |
| Rua em terceira pessoa | 5,50 | 5,00 | 4,90 | 4,70 | +0,15 |

O tempo oscilou entre execuções, com percentil 90 de até 10,5 ms no mercado incluindo a rodada com frota e de até 10,4 ms no controle. As diferenças entre as medianas são pequenas diante dessa oscilação. Para conferir os números brutos, use os arquivos `views.json` das pastas `completa-1`, `vazio-2`, `vazio-3` e `completa-2` dentro de `output/estacionados`. Depois dessas quatro medições, o recorte da tampa do tanque foi trocado por um anel de 14 lados, com oito triângulos adicionais por automóvel. As contagens de geometria na tabela já incluem esse ajuste.

### Registro visual local

`node tools/estacionados-apoio.mjs --label=apoio-final` reproduz as 23 vistas do apoio em 1600 × 900 no Chrome, com o controlador a 120 Hz e desenho nominal a 60 Hz. O enquadramento lateral fixo aproxima as botas. Um quadro intermediário a 120 Hz pode concluir a captura de uma passada. As imagens conferidas na RTX 3070 Laptop estão em `output/estacionados/apoio-2`. Veja `capo-botas.jpg`, `subida-passo.jpg`, `subida-alta.jpg`, `porta-malas.jpg`, `rampa-alta.jpg`, `descida-botas.jpg`, `joelho.jpg` e `retorno.jpg`. Os três últimos ensaios de chute por outro ângulo foram capturados em uma execução separada e correspondem ao arquivo `views.json` daquela pasta. A luz da luva pode encobrir parte da perna vista do lado da calçada.

`output/estacionados/antes` conserva a primeira rodada com as peças anteriores. `output/estacionados/entrega` registra 34 vistas da revisão final. As comparações mais claras são `sol.jpg`, `arco.jpg`, `nariz.jpg`, `compacto.jpg`, `motor.jpg`, `portas.jpg`, `onibus-noite.jpg`, `teto.jpg` e `rua.jpg`. Algumas vistas de detalhe só existem na pasta de entrega. Carros em movimento e pedestres também evoluíram durante a produção. A comparação de custo acima usa exclusivamente as quatro execuções pareadas, feitas com a mesma revisão do trânsito.
