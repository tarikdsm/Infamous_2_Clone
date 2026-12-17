# A primeira sombra dos pedestres

Na saída da Gráfica Estrela, a câmera se aproxima dos moradores da Avenida da Maré. Os pedestres distantes não projetam sombra. Os quatro lotes de perto usam o mesmo material de profundidade, que anima cada vértice com a passada do morador antes de projetar sua sombra.

O ensaio de [desempenho](../tools/benchmark.mjs) espera 1,18 s após pressionar Shift + W antes de medir o fio. Na versão `0952ae0`, o primeiro pedestre de perto entrou em cena durante essa espera. A cerca de 0,88 s do fim da medição na cobertura, o navegador vinculou um novo programa de profundidade. A identificação veio da combinação de `MeshDepthMaterial` com os atributos `anatomy`, `stepState`, `leftLeg` e `rightLeg`.

## Aquecimento

O Three.js 0.187 percorre o material principal de cada malha em `compileAsync`. O passe de sombra escolhe o `customDepthMaterial` durante o desenho. Para incluir essa variante na compilação da cidade, [o módulo de pedestres](../src/life/index.ts) cria uma malha instanciada invisível com contagem zero, separada da cena. Ela empresta a geometria do primeiro lote próximo e usa o próprio material de profundidade do grupo. [A face traseira](../src/life/people.ts) corresponde a `shadowSide` no passe PCF.

O [renderizador](../src/render/film.ts) enfileira a cena uma única vez. No caminho HDR, ele compila a malha auxiliar em paralelo, com as luzes da cidade e sem neblina. Esse é o ambiente usado no passe de profundidade. Em um teste intermediário com a neblina ligada, o Three.js voltou a vincular o programa durante a partida, mesmo com o mesmo código GLSL nos dois passes. No caminho direto, a saída de cor difere do passe de sombra e o aquecimento adicional fica desativado.

Os blocos `finally` restauram a neblina e o destino de desenho e descartam a malha auxiliar assim que a compilação é enviada, antes da espera pela GPU. A geometria e o material continuam sob responsabilidade do grupo. O primeiro desenho usa a população e o enquadramento originais. A mudança preserva as distâncias de detalhe, a iluminação e a resolução.

Os testes em [life-render.test.ts](../tests/life-render.test.ts) conferem a ordem dos objetos, o reuso de geometria e material, a restauração do estado gráfico e o descarte em caso de sucesso, exceção síncrona ou rejeição assíncrona.

## Comparação local

Usamos duas compilações de produção de `0952ae0`. A versão B recebeu apenas as alterações de aquecimento em `game.ts`, `life/index.ts`, `life/people.ts` e `render/film.ts`. Cada execução abriu um processo novo do Chrome 159.0.8154.107 sem janela, com ANGLE D3D11 e GeForce RTX 3070 Laptop. O perfil automático escolheu Ultra e a imagem manteve 1920 × 1080 com o pôr do sol e a resolução dinâmica habilitada.

1. Medir o tempo desde a navegação local até o botão Jogar ficar visível. Pressionar Jogar, esperar 2,1 s e registrar 2,7 s na cobertura.
2. Manter Shift + W. Registrar separadamente os intervalos entre a última amostra da cobertura e a primeira amostra do fio, incluindo a espera de 1,18 s. Manter o comando por mais 2,7 s no fio.
3. Contar as chamadas de `linkProgram` e identificar a fonte do shader com `shaderSource`. Medir a duração do callback principal com `performance.now()` e os intervalos com os timestamps de `requestAnimationFrame`. As consultas WebGL de tempo da GPU foram lidas de forma assíncrona nas duas versões.

Cada linha abaixo representa uma nova sessão, na ordem de execução. Os tempos estão em milissegundos. O maior tempo do callback mede o tempo de parede, que pode incluir uma espera do driver. O maior intervalo mede a cadência do navegador durante a transição.

| Sessão | Abertura | Maior tempo do callback | Maior intervalo | Novos vínculos na transição |
| --- | ---: | ---: | ---: | ---: |
| B1 · com aquecimento | 4.657,1 | 7,3 | 12,2 | 0 |
| A1 · original | 4.889,8 | 51,4 | 42,5 | 1 |
| A2 · original | 4.815,9 | 50,5 | 48,5 | 1 |
| B2 · com aquecimento | 4.788,8 | 12,2 | 24,1 | 0 |
| B3 · com aquecimento | 4.597,3 | 15,3 | 18,2 | 0 |
| A3 · original | 4.814,6 | 48,9 | 48,5 | 1 |

A mediana dos maiores intervalos da transição passou de **48,5 para 18,2 ms**. Nas sessões B, o navegador recebeu a fonte do shader entre 2,75 e 2,91 s após a navegação. A mediana de abertura foi de 4.815,9 ms em A e 4.657,1 ms em B. Três sessões por versão são insuficientes para concluir que houve ganho no carregamento.

Os valores seguintes agrupam as amostras de cada versão e usam o índice inteiro inferior de `0,95 × (n − 1)` nos tempos ordenados para calcular o P95. O percurso inclui cobertura, transição e fio, com 3.002 intervalos em A e 2.971 em B.

| Tempo em ms | Média A | Média B | P95 A | P95 B |
| --- | ---: | ---: | ---: | ---: |
| Callback na transição | 3,72 | 3,22 | 5,2 | 4,8 |
| Intervalo na transição | 6,65 | 6,36 | 6,4 | 6,3 |
| Intervalo na cobertura | 6,66 | 6,58 | 12,1 | 12,1 |
| Intervalo no fio | 6,54 | 6,92 | 12,1 | 12,2 |
| Intervalo no percurso | 6,61 | 6,67 | 12,1 | 12,1 |

O benefício se concentrou no primeiro encontro com a sombra. A variação da cadência no restante do trajeto continua visível. Em uma execução preliminar separada, três intervalos de 30,2 a 30,4 ms ocorreram ainda na cobertura. Os callbacks que os antecederam duraram de 3,1 a 5,6 ms. A origem desses intervalos permanece indeterminada.
