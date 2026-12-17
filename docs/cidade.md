# Porto Âmbar

Porto Âmbar é a ilha jogável de LINHA VIVA. A primeira vista parte da Gráfica Estrela, sobre a faixa amarela que leva à rede. Em frente ficam o Largo do Mercado e a Torre do Relógio. A Avenida da Maré conduz ao cais, com a serra e o estaleiro ao fundo.

## Integração

O módulo [src/city/index.ts](../src/city/index.ts) expõe duas entradas.

- `createCityLayout()` cria dados de jogo determinísticos sem depender do navegador. A planta serve à física, aos testes, ao radar e às atividades.
- `createCity()` usa a mesma planta e prepara os materiais e as malhas no navegador. O jogo adiciona `city.root` à cena, chama `city.update(time, cameraPosition, quality)` com tempo em segundos e posição global da câmera e usa `city.dispose()` ao descartar o ambiente.

A atmosfera fica a cargo do renderizador do jogo. `city.setWeather(storm, night)` recebe pesos contínuos entre 0 e 1. O restante representa o entardecer. Por padrão ambos são zero. Os pesos controlam o brilho nas janelas, fachadas, faróis, postes, poças, guindastes, reflexos na baía e mata distante. A cidade compartilha os pesos entre os materiais, sem reconstruir a cena ao trocar de tempo.

### Escala e circulação

- Uma unidade corresponde a um metro. +Y aponta para cima e −Z para o norte. As posições de apoio usam o centro dos pés.
- A ilha mede 336 × 336 m, de −168 a 168 em X e Z. As 64 quadras são separadas por ruas a cada 40 m. O chão físico em Y = 0 acaba no cais. A baía em Y = −2,6 permite a queda e o resgate pela lógica do jogo.
- A planta reúne 691 caixas de colisão alinhadas aos eixos, entre elas a base da ilha e 93 volumes de edifícios e recuos. Os demais 597 volumes representam mobiliário, instalações, árvores e veículos. As fachadas e caixas de cobertura usam o mesmo descritor dos sólidos. Ornamentos pequenos, toldos, calhas, vidros e copas são elementos visuais. Os troncos têm colisão.
- Os 64 postes têm identificadores distintos dos sólidos. A altura do poste aponta para a conexão da rede. A estrutura termina 15 cm abaixo da conexão, com isoladores e travessas laterais.
- A rede inclui 112 vãos da malha principal e 8 ramais de telhado. Cada trecho tem extremidades globais A e B, identificador estável e flecha positiva em metros. X e Z interpolam linearmente. Para um parâmetro t de 0 a 1 a altura dos pés é dada pela expressão abaixo.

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

O primeiro ramal começa em X −8, Y 10,08 e Z 48, pouco acima da borda da laje. O primeiro poste fica em X −5,5, Y 10 e Z 45,5. Manter a direção para a frente leva ao poste seguinte em Z 5,5. A subida ao contrário também tem passagem livre. As três arenas reservam um quadrado central livre de 19 × 19 m.

## Construção visual

| Módulo em `src/city` | Responsabilidade |
| --- | --- |
| `layout.ts` | Planta, sementes, rede, sólidos e marcos |
| `geometry.ts` | Geração de malhas indexadas por setor com posição, normal, cor de vértice e coordenadas de textura |
| `buildings.ts` | Fachadas, lojas, torre, farol, terraços e sinalização de cobertura |
| `fixtures.ts` | 82 veículos, 140 árvores, bancos, lixeiras, luminárias, semáforos, reservatórios e instalações de cobertura |
| `network.ts` | Postes, conectores, fios, cruzamentos, asfalto, calçadas e largos |
| `atlas.ts` | Folha de 2.048 × 2.048 pixels em 64 células com margem para filtragem, criada com Canvas 2D |
| `materials.ts` | Pigmentos, sujeira, vidro, poças, vento, sombras recortadas, oclusão de contato e luz de rua |
| `bay.ts` e `terrain.ts` | Ondulação, brilho direcional, cargueiros, guindastes, serra em duas camadas e cidade na margem distante |
| `index.ts` | Montagem, seleção de detalhe por câmera, clima e descarte |

Cada quadra compõe três grupos de superfícies. As formas principais permanecem visíveis a todas as distâncias. A mobília adicional e o acabamento miúdo entram em faixas sucessivas. A margem de saída de 6 m evita alternância rápida de detalhe. A física continua idêntica nas quatro opções de qualidade.

| Qualidade | Acabamento próximo | Mobília e adornos |
| --- | --- | --- |
| Baixa | 21 m | 60 m |
| Média | 38 m | 81 m |
| Alta | 50 m | 113 m |
| Ultra | 83 m | 170 m |

A distância se mede até a borda do setor. Os níveis alto e ultra também projetam sombras dos adornos mais próximos. O mapa de iluminação das calçadas e o mapa de contato usam 1.024 × 1.024 pixels cada. Luz de postes e reflexos de veículos usam manchas calculadas na geração sobre as posições reais. As ruas e o mar usam reflexos aproximados. O relevo, os prédios do outro lado da baía e os navios constituem a paisagem externa, fora da área jogável.

## Verificação

Em 17 de dezembro de 2026, `npm run check` e `npm test` passaram na revisão da cidade. Para repetir apenas os testes locais, use o comando abaixo após instalar as dependências do projeto.

```sh
npx tsx --test tests/city*.test.ts
```

Os oito testes da cidade cobrem a estabilidade da geração, a integridade dos volumes e identificadores, o acesso aos marcos, os centros das arenas, a conectividade da rede, a altura livre em cada curva, a geometria correspondente aos sólidos, o cais e a descida do Mirante Aurora. Testes de movimento e atividades também percorrem a rede em ambos os sentidos e verificam as provas com a planta real.

### Medições locais

A prévia isolada usou Chrome sem janela com WebGL 2 via ANGLE e Direct3D 11 em uma NVIDIA GeForce RTX 3070 Laptop. Incluiu o céu, a neblina e o pós-processamento do jogo, resolução de 1.920 × 1.080, qualidade alta, sombras PCF de 2.048 pixels e câmera fixa da gráfica. Não incluiu protagonista, pedestres, inimigos, interface nem simulação de combate. Cada cenário descartou 45 quadros iniciais e registrou 180 intervalos de `requestAnimationFrame`. A medição é uma referência local de custo do ambiente. O desempenho do jogo completo depende dos demais sistemas e do equipamento.

| Condição | Quadro mediano | Percentil 95 | Envio de desenho mediano | Chamadas por quadro |
| --- | --- | --- | --- | --- |
| Entardecer | 6,1 ms | 11,3 ms | 1,2 ms | 137 |
| Tempestade | 6,1 ms | 9,1 ms | 1,1 ms | 138 |
| Noite | 6,1 ms | 8,0 ms | 1,0 ms | 137 |

As vistas da gráfica, do largo, do mirante e da orla ficaram entre 72 e 139 chamadas e 175.626 a 325.406 triângulos por quadro, incluindo sombras e passes de tela. A margem entre entrada e saída das faixas de detalhe explica pequenas variações ao retornar à mesma câmera. Os dados de geometria do ambiente ocuparam 22.091.056 bytes em vetores tipados. As seis texturas próprias somam cerca de 33 MiB em RGBA de 8 bits com níveis de detalhe. Após o descarte da cidade, a contagem do renderizador nessa sessão caiu de 148 para 4 geometrias e de 19 para 13 texturas, com céu, sombras e pós-processamento ainda ativos.

### Autoria

Toda a geometria, a arte dos letreiros, os padrões de materiais, a vegetação, o mar e os efeitos de iluminação de `src/city` foram programados para LINHA VIVA. A sinalização usa a fonte sem serifa disponível no sistema por meio de Canvas 2D. O módulo não inclui arquivos de fonte, modelos, fotos nem texturas de terceiros. A ilustração da abertura serviu como referência de direção de arte. O céu e o pós-processamento são fornecidos pelo módulo de renderização do jogo.
