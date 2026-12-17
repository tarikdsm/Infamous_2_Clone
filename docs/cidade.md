# Porto Âmbar

Porto Âmbar é a ilha jogável de LINHA VIVA. A primeira vista parte da Gráfica Estrela, sobre a faixa amarela que leva à rede. Em frente ficam o Largo do Mercado e a Torre do Relógio. A Avenida da Maré conduz ao cais, com a serra e o estaleiro ao fundo.

## Integração

O módulo [src/city/index.ts](../src/city/index.ts) expõe duas entradas.

- `createCityLayout()` cria dados de jogo determinísticos sem depender do navegador. A planta serve à física, aos testes, ao radar e às atividades.
- `createCity()` usa a mesma planta e prepara os materiais e as malhas no navegador. O jogo adiciona `city.root` à cena, chama `city.update(time, cameraPosition, quality)` com tempo em segundos e posição global da câmera e usa `city.dispose()` ao descartar o ambiente.

A atmosfera fica a cargo do renderizador do jogo. `city.setWeather(storm, night)` recebe pesos contínuos entre 0 e 1. O restante representa o entardecer. Por padrão ambos são zero. Os pesos controlam o brilho nas janelas, fachadas, faróis, postes, poças, guindastes, reflexos na baía e mata distante. A cidade compartilha os pesos entre os materiais, sem reconstruir a cena ao trocar de tempo.

O pós-processamento de `Film` reserva o canal alfa da cor HDR para os reflexos das poças. Em `materials.ts`, após `#include <opaque_fragment>`, as faces de asfalto, calçada, praça ou terraço voltadas para cima escrevem `1 − wet`. O valor de `wet` também controla a rugosidade do piso. A normal geométrica precisa ter componente Y superior a 0,999. As malhas do bairro usam os eixos globais e permanecem sem rotação. Todas as outras faces desse material escrevem 1. Manter o material opaco, sem mistura de cores nem outro uso do alfa. A máscara preserva o RGB calculado pelo material.

### Escala e circulação

- Uma unidade corresponde a um metro. +Y aponta para cima e −Z para o norte. As posições de apoio usam o centro dos pés.
- A ilha mede 336 × 336 m, de −168 a 168 em X e Z. As 64 quadras são separadas por ruas a cada 40 m. O chão físico em Y = 0 acaba no cais. Íris desliza 10 cm acima do nível da água em Y = −2,6. A faixa das boias acompanha o limite jogável de 270 m de raio e permite contorná-lo sem perder a velocidade tangente.
- As 1.400 caixas físicas incluem a fundação, 93 volumes de edifícios e recuos, 263 instalações de cobertura, 140 troncos, 112 objetos de rua, 82 veículos estacionados, 468 toldos e marquises, 237 volumes de terminais e navios e quatro planos de contato com a água. O trânsito soma colisores móveis próximos da jogadora. Vidro, calhas, folhagem e outros detalhes finos usam o volume principal.
- A propriedade `energized` identifica 32 equipamentos da rede, com seis instalações do tipo `power` e 26 do tipo `relay`.
- Os 81 postes têm identificadores distintos dos sólidos. A altura do poste aponta para a conexão da rede. A estrutura termina 15 cm abaixo da conexão, com isoladores e travessas laterais.
- A rede inclui 158 vãos, com 112 na malha principal, 8 ramais de telhado, 32 extensões junto ao cais e 6 ligações para guindastes e navio. Cada trecho tem extremidades globais A e B, identificador estável e flecha positiva em metros. X e Z interpolam linearmente. Para um parâmetro t de 0 a 1 a altura dos pés é dada pela expressão abaixo.

```
y(t) = (1 − t) Ay + t By − 4 flecha t (1 − t)
```

As linhas centrais usam dezesseis subdivisões por vão de 40 m. Cada ramal curto usa quatro. O condutor ciano acompanha a superfície do cabo e recebe filtragem com a distância para reduzir cintilação. A fiação fina escura nas laterais é decorativa.

### Marcos de viagem

| Local | X | Y | Z | Uso |
| --- | --- | --- | --- | --- |
| Gráfica Estrela | −8 | 10 | 54 | Início e ramal direto |
| Largo do Mercado | −20 | 0 | 20 | Arena central |
| Pátio das Docas | 100 | 0 | −100 | Arena entre contêineres |
| Praça da Usina | 60 | 0 | 100 | Arena industrial |
| Torre do Relógio | −24 | 29 | −20 | Vista sobre o centro |
| Mirante Aurora | −100 | 62 | −60 | Partida do Voo do Farol |
| Farol de Âmbar | −60 | 21 | −140 | Subida final sobre a baía |
| Jardim das Palmeiras | −100 | 0 | 100 | Parque |
| Estaleiro Leste | 140 | 0 | −60 | Docas |
| Avenida da Maré | 0 | 0 | −80 | Eixo norte e sul |
| Guindaste Norte | 114 | 45,81 | −204 | Lança e cabo elevado |
| Terminal Leste | 224 | 0,373 | −7 | Pátio de contêineres |
| Silos do Oeste | −222 | 0,373 | 107 | Reservatórios e guindaste |
| Cargueiro Sul | −49 | 1,61 | 206 | Convés e mastro |

A aba **Destinos** mantém a exploração livre nos 14 locais. Escolha uma prova ou uma arena pela aba correspondente para iniciar uma atividade. O cursor de **Ponto livre** oferece viagem a qualquer parte do mapa, com ajuste da chegada para um apoio real que tenha espaço para a personagem. A marca de retorno no menu de exploração guarda também a orientação da câmera.

O primeiro ramal começa em X −8, Y 10,08 e Z 48, pouco acima da borda da laje. O primeiro poste fica em X −5,5, Y 10 e Z 45,5. Manter a direção para a frente leva ao poste seguinte em Z 5,5. A subida ao contrário também tem passagem livre. As três arenas reservam um quadrado central livre de 19 × 19 m.

## Construção visual

| Módulo em `src/city` | Responsabilidade |
| --- | --- |
| `layout.ts` | Planta, sementes, rede, sólidos e marcos |
| `port.ts` | Contato com a água, navios, guindastes e cabeamento da orla |
| `quay.ts` | Juntas, defensas, escadas e placas iluminadas junto à água |
| `facade.ts` | Geometria e colisão de toldos e marquises |
| `geometry.ts` | Geração de malhas indexadas por setor com posição, normal, cor de vértice e coordenadas de textura |
| `buildings.ts` | Fachadas, entradas, torre, farol, terraços e sinalização de cobertura |
| `shops.ts` | Comércio distribuído por distância e bairro, vitrines, placas de parede, bandeirinhas, jardineiras e arandelas |
| `terraces.ts` | Pisos metálicos, escotilhas, tubulações, drenos e marcas de manutenção |
| `fixtures.ts` | 82 veículos, 140 árvores, bancos, lixeiras, luminárias, semáforos, reservatórios e instalações de cobertura |
| `fronds.ts` | Geometria das palmas, dos ramos bifurcados e das folhas largas |
| `botany.ts` | Textura de 1.024 × 1.024 pixels para folhas novas e maduras, nervuras e flores |
| `trees.ts` | Instâncias das copas, vento, sombra e visibilidade da personagem na escalada |
| `network.ts` | Postes, conectores, fios, cruzamentos, asfalto, calçadas e largos |
| `atlas.ts` | Folha de 2.048 × 3.072 pixels em 96 células com margem para filtragem, criada com Canvas 2D |
| `district.ts` | Desenhos das 32 células de vitrines, letreiros, recortes botânicos e acabamento local |
| `materials.ts` | Pigmentos, sujeira, interiores simulados, vidro, poças, vento, sombras recortadas, oclusão de contato e luz de rua |
| `bay.ts` | Mar, terminais portuários, cargueiros, guindastes e reflexos |
| `ranges.ts` | Costa e duas cadeias de montanhas, com a mata distribuída pela inclinação de cada encosta |
| `shore.ts` | Habitações de encosta, hotéis, cais, palmeiras e rochedos da margem oposta |
| `terrain.ts` | Luz, neblina, variação entre mata e pedra, recorte das copas e janelas da orla |
| `index.ts` | Montagem, seleção de detalhe por câmera, clima e descarte |

Cada quadra compõe três grupos de superfícies. As formas principais permanecem visíveis a todas as distâncias. A mobília adicional e o acabamento miúdo entram em faixas sucessivas. A margem de saída de 6 m evita alternância rápida de detalhe. A física continua idêntica nas quatro opções de qualidade.

| Qualidade | Acabamento próximo | Mobília e adornos |
| --- | --- | --- |
| Baixa | 21 m | 60 m |
| Média | 38 m | 81 m |
| Alta | 50 m | 113 m |
| Ultra | 83 m | 170 m |

A distância se mede até a borda do setor. Os níveis alto e ultra também projetam sombras dos adornos mais próximos. O mapa de iluminação das calçadas e o mapa de contato usam 1.024 × 1.024 pixels cada. Luz de postes e reflexos de veículos usam manchas calculadas na geração sobre as posições reais. As ruas e o mar usam reflexos aproximados. O relevo, os prédios do outro lado da baía e os navios constituem a paisagem externa, fora da área jogável.

### Serra, baía e fachadas

A paisagem externa tem doze setores. Cada um reúne uma faixa de terra à beira da água, uma serra intermediária e os picos mais altos ao fundo. A vegetação usa 9.799 copas recortadas. Cada raiz é interpolada no triângulo da encosta onde foi plantada. A altitude, a direção da luz e a inclinação controlam a aparência de rocha e mata. A névoa varia com a distância e o clima.

Os cinco guindastes ocupam três terminais, ao norte, a leste e a oeste. Cada base desce abaixo do nível da água e se liga ao cais de apoio. A água usa as mesmas dimensões das fundações para escurecer as ondas ao lado dos pilares. A ondulação distorce os reflexos da outra margem e das luzes noturnas. Essa aproximação dispensa uma câmera de reflexos.

Nas janelas próximas, o ângulo de visão determina a parte visível do teto, das paredes, dos móveis e das cortinas. Essa profundidade simulada é visual. O efeito perde intensidade a partir de 30 m e cessa aos 58 m. A geometria dos edifícios e os volumes de escalada permanecem fixos.

### Vida nos bairros

Na orla aparecem peixarias e lojas náuticas. A região do jardim reúne floriculturas, livrarias e papelarias. O Mercado da Maré alterna bancas de frutas, peixes e pães sob toldos listrados. Na praça, o Café da Esquina ocupa o térreo da torre. O relógio tem aro de metal, arandelas, doze pontos de luz e azulejos florais. As vitrines, as placas perpendiculares à rua e os letreiros compartilham a identidade de cada loja.

As casas históricas têm frisos pintados, varandas com flores e bandeirinhas sobre as vitrines. As torres de escritórios e hotéis têm brises verticais e marquises. Na zona industrial aparecem tubulações presas às fachadas, ferrugem, avisos e passarelas de inspeção. Palmeiras, ipês, bromélias e folhas caídas usam recortes próprios.

A Gráfica Estrela ganhou uma faixa de chapa metálica com luzes laterais que conduz ao primeiro cabo. Escotilhas, tubulações e grelhas ficam rente ao piso. As coberturas do mercado e das docas usam desenhos distintos. Os novos motivos são visuais e entram nas mesmas malhas por quadra dos acabamentos anteriores.

### Árvores de rua

A ilha tem 81 palmeiras e 59 árvores de folhas largas. As palmeiras têm dezoito folhas arqueadas com duas fileiras de folíolos que se curvam para baixo. Os ipês combinam ramos bifurcados, folhas e cachos amarelos. O bairro e a semente da árvore determinam a floração. As cores, a rotação e as proporções variam de um exemplar para outro.

O centro do tronco coincide com o centro da caixa de colisão em X e Z. O ponto de apoio fica em `solid.max.y`. O tronco visual afunila de 62% da largura da caixa na base a 34% no topo, medidos como raios. Na aproximação da câmera ao topo, um recorte abre a linha de visão no centro do quadro. A sombra se mantém inteira. O tronco e o ponto de apoio ficam imóveis.

O vento se propaga em coordenadas globais. A amplitude acompanha o peso da tempestade, com oscilação adicional nas pontas. Os materiais de cor e de profundidade compartilham a mesma textura e a mesma deformação. A caixa e a esfera de visibilidade reservam 62 cm locais para o deslocamento das folhas. As matrizes das instâncias só voltam à GPU quando uma árvore muda de faixa de detalhe.

As copas usam seis grupos de instâncias, um por família e nível de detalhe. A distância considera a altura da câmera em relação ao topo do tronco. A margem de saída é de 4 m na primeira faixa e 6 m na segunda. As duas primeiras projetam sombra. A última conserva as silhuetas ao longe.

| Qualidade | Folíolos e ramos próximos | Copas intermediárias |
| --- | ---: | ---: |
| Baixa | 12 m | 54 m |
| Média | 19 m | 61 m |
| Alta | 27 m | 76 m |
| Ultra | 37 m | 89 m |

## Verificação

Em 17 de dezembro de 2026, `npm run check` e `npm test` passaram na revisão da cidade. Para repetir apenas os testes locais, use o comando abaixo após instalar as dependências do projeto.

```sh
npx tsx --test tests/city*.test.ts
```

Os testes da cidade cobrem a estabilidade da geração, a integridade dos volumes e identificadores, o acesso aos marcos, os centros das arenas, a conectividade da rede, a altura livre em cada curva, a geometria correspondente aos sólidos, o cais e a descida do Mirante Aurora. Também conferem o fechamento dos três planos da paisagem, o limite de triângulos da margem externa e a ligação entre guindastes, fundações e cais. Os dois ensaios de acabamento verificam a variedade das vitrines e os limites das peças de manutenção em cada terraço. Nenhuma ultrapassa a borda da laje ou sobe mais de 18 cm. Testes de movimento e atividades percorrem a rede em ambos os sentidos e verificam as provas com a planta real.

Os três testes em `tests/city.trees.test.ts` verificam os limites das malhas e do vento, os apoios das árvores após viagens rápidas, o espaço livre sobre as calçadas, a estabilidade das matrizes e o descarte dos recursos.

Um teste de leitura de 1.024 pixels por superfície, em RGBA de 8 bits no Chrome, verificou a máscara de poças. No asfalto, a média do alfa passou de 120,01 no entardecer para 58,82 na chuva. O piso da praça sob chuva retornou a mesma média. Tanto uma parede com o material da calçada como um plano sem marcação de piso mantiveram 255 em todos os pixels.

### Medições locais

A comparação usou Chrome sem janela com WebGL 2 via ANGLE e Direct3D 11 em uma NVIDIA GeForce RTX 3070 Laptop. A cena em 1.920 × 1.080 incluiu a cidade, o céu, a neblina e o pós-processamento do jogo. As sombras PCF usaram mapas de 2.048 pixels em Alta e 3.072 em Ultra. A câmera permaneceu em (−7,5 m, 13,3 m, 59 m) sobre a gráfica, com campo vertical de 56°. A prévia excluiu protagonista, pedestres, tráfego dinâmico, inimigos, interface e combate.

Cada célula mostra o valor antes e depois do acabamento dos bairros. Cada cenário descartou 45 quadros iniciais e registrou 180 intervalos de `requestAnimationFrame` em uma execução por versão. A cadência da tela e a carga do sistema influenciam esses tempos. A comparação serve para dimensionar o custo da cidade isolada. O desempenho durante uma partida depende dos demais sistemas.

| Qualidade e clima | Mediana em ms | Percentil 95 em ms | Chamadas por quadro | Triângulos por quadro |
| --- | --- | --- | --- | --- |
| Alta ao entardecer | 6,1 → 6,0 | 13,0 → 9,1 | 145 → 145 | 341.966 → 378.518 |
| Alta à noite | 6,1 → 6,1 | 6,5 → 6,5 | 145 → 145 | 341.966 → 378.518 |
| Ultra ao entardecer | 6,1 → 6,0 | 6,5 → 7,5 | 164 → 163 | 397.002 → 437.726 |
| Ultra à noite | 6,1 → 6,1 | 6,6 → 6,4 | 164 → 163 | 397.002 → 437.726 |
| Ultra em tempestade | 6,1 → 6,1 | 6,5 → 6,5 | 165 → 164 | 397.002 → 437.726 |

Os vetores de geometria passaram de 26.922.780 para 31.897.876 bytes. As seis texturas próprias com níveis de detalhe passaram de aproximadamente 33 para 44 MiB em RGBA de 8 bits. A criação da cidade levou 587 ms e 743 ms nas duas execuções. A amostra de inicialização é única por versão.

Os 35 pares de capturas de 1.600 × 900 pixels cobrem ruas, telhados e praças sob três condições de luz. Na versão final, os totais variaram entre 65 e 167 chamadas e entre 151.620 e 442.214 triângulos por quadro, incluindo sombras e passes de tela. Após o descarte, a contagem do renderizador caiu de 202 para 4 geometrias e de 19 para 13 texturas, com céu, sombras e pós-processamento ainda ativos.

As evidências locais ficam em `output/city/`. Os arquivos `original-rtx.log`, `final-rtx.log` e `alpha-rtx.log` registram os ensaios. Os pares `original_*.png` e `final_*.png` incluem as vistas `start`, `wire`, `market-night`, `shop-storm-ultra`, `clock-night`, `garden` e `roofline`. Os arquivos gerados ficam fora da distribuição do jogo.

### Medição das copas no primeiro fio

As duas versões deste ensaio já incluíam o mesmo porto ampliado. A câmera ficou em (−5,5 m, 11,9 m, 36,8 m), apontada para (−5,55 m, 9,1 m, 26 m). Mantivemos a RTX 3070 Laptop, o Chrome sem janela, a resolução de 1.920 × 1.080 e o protocolo de 45 quadros de aquecimento e 180 intervalos medidos da prévia isolada. A tabela mostra a mudança ao substituir as copas.

| Qualidade e clima | Mediana em ms | Percentil 95 em ms | Chamadas por quadro | Triângulos por quadro |
| --- | --- | --- | --- | --- |
| Alta ao entardecer | 6,1 → 6,1 | 6,7 → 6,4 | 142 → 151 | 389.630 → 404.134 |
| Ultra ao entardecer | 6,1 → 6,1 | 12,8 → 6,5 | 164 → 174 | 459.946 → 492.170 |
| Ultra em tempestade | 6,1 → 6,1 | 12,7 → 10,4 | 165 → 175 | 459.946 → 492.170 |

Houve uma execução por condição. O percentil 95 é sensível à carga do sistema e a diferença observada não demonstra ganho de desempenho. Os atributos e índices de geometria passaram de 33.885.872 para 31.962.348 bytes. As matrizes das copas ocupam outros 26.880 bytes. A textura de folhas e flores acrescenta cerca de 5,33 MiB com níveis de detalhe.

No teste de sombra, uma câmera externa observou a palmeira de X −8,6 e Z 31,4 em uma imagem de 640 × 360 pixels. Em 2 s e 2,5 s de simulação, tanto na brisa quanto no temporal, a máscara de cor coincidiu com a de profundidade em todos os pixels. Entre os dois instantes mudaram 11.744 pixels da silhueta na brisa e 16.407 no temporal.

Os registros ficam em `output/city/trees-before-rtx.log`, `trees-after-rtx.log` e `trees-wind.log`. Os 14 pares `trees-before_*.png` e `trees-after_*.png` incluem `line`, `palmCenter`, `treeTop`, `palmUp`, `park` e `palmTop-storm-ultra`. Após as capturas, um ajuste da escala vertical em nove árvores baixas garantiu 2,09 m livres sobre a calçada mesmo no limite da oscilação. A validação final dessa margem ocorreu na CPU.

### Autoria

Toda a geometria, a arte dos letreiros, os padrões de materiais, a vegetação, o mar e os efeitos de iluminação de `src/city` foram programados para LINHA VIVA. O relevo e a distribuição das casas derivam de funções e sementes próprias. A sinalização usa a fonte sem serifa disponível no sistema por meio de Canvas 2D. O módulo não inclui arquivos de fonte, modelos, mapas, fotos nem texturas de terceiros. A ilustração da abertura serviu como referência de direção de arte. O céu e o pós-processamento são fornecidos pelo módulo de renderização do jogo.
