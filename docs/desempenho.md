# Desempenho na GeForce RTX

No Windows, o [pacote portátil](https://github.com/tarikdsm/Infamous_2_Clone/releases/latest/download/Linha-Viva-Windows.zip) oferece dois atalhos. **Jogar-Online-RTX.cmd** abre o GitHub Pages e **Jogar-RTX.cmd** usa a cópia local. Os dois pedem a placa de alto desempenho em um perfil separado do navegador. O driver e o sistema decidem qual GPU será disponibilizada. Confira o nome no menu inicial ou use **F3** durante a partida. O mesmo painel mostra a resolução interna e o tempo de quadro.

## Partidas medidas

A revisão [9ac9eb5](https://github.com/tarikdsm/Infamous_2_Clone/commit/9ac9eb5) foi testada em um notebook com GeForce RTX 3070 Laptop de 8 GB e Windows. O Chrome 159.0.8154.107 usou WebGL 2 via ANGLE e Direct3D 11. Cada sessão abriu os arquivos de produção em um servidor local, em perfil novo e sem janela visível. Os comandos foram enviados pelo Playwright. Não há atalhos de desenvolvimento na versão medida.

| Clima | Área de jogo | Qualidade | Quadros | Até aparecer Jogar |
| --- | ---: | --- | ---: | ---: |
| Pôr do sol | 1920 × 1080 | Automático, Ultra | 7.098 | 6,82 s |
| Noite | 2560 × 1440 | Ultra fixo | 6.971 | 5,72 s |
| Tempestade | 3840 × 2160 | Ultra fixo | 4.866 | 5,63 s |

O primeiro teste deixou a resolução dinâmica ativa. A resolução interna registrada no fim de cada cena foi 1920 × 1080. Os outros dois testes mantiveram a resolução fixa. O tempo de abertura inclui a leitura local, a montagem do cenário e a preparação dos shaders. A rede pode acrescentar tempo ao jogar pelo GitHub Pages.

Cada célula da tabela mostra **média em FPS / P95 em milissegundos**. O P95 é o intervalo entre quadros que 95% das amostras não ultrapassaram. As colunas combinam clima e resolução diferentes. Para comparar apenas resoluções, repita os comandos com o mesmo clima.

| Trecho de seis segundos | Pôr do sol em 1080p | Noite em 1440p | Tempestade em 2160p |
| --- | ---: | ---: | ---: |
| Cobertura da Gráfica Estrela | 131,1 / 18,2 | 149,5 / 12,1 | 102,6 / 18,3 |
| Aceleração nos fios | 145,7 / 12,2 | 154,2 / 12,1 | 97,8 / 18,3 |
| Combate no Largo do Mercado | 129,7 / 12,4 | 133,9 / 18,1 | 87,9 / 18,3 |
| Surfe na baía | 142,7 / 12,2 | 152,4 / 12,1 | 114,5 / 18,2 |
| Estação das Marés | 159,7 / 6,2 | 141,5 / 12,2 | 97,8 / 18,3 |
| Ponte das Velas | 161,5 / 6,2 | 149,5 / 12,1 | 107,1 / 18,3 |
| Barca Luz da Maré | 157,4 / 6,2 | 144,4 / 12,2 | 105,2 / 18,3 |
| Trânsito visto de um carro estacionado | 154,2 / 12,0 | 135,4 / 18,1 | 97,1 / 18,3 |

Os intervalos vêm de `requestAnimationFrame`. Incluem simulação, interface e espera pelo navegador. A taxa de atualização da tela, outros programas, a alimentação e a temperatura do notebook podem mudar os resultados. As médias de seis segundos não são garantias de FPS mínimo.

A amostragem registrou três intervalos acima de 25 ms em 1080p, um em 1440p e três em 2160p. O mais longo, de 60,6 ms, apareceu no combate a 1440p. Uma segunda sessão a 1440p repetiu a entrada no Largo do Mercado cinco vezes, com mira travada e disparo contínuo por seis segundos em cada execução. Nessas 3.675 amostras, três intervalos passaram de 25 ms e o maior foi 30,3 ms. As médias das repetições variaram de 99,2 a 135,4 FPS. A causa da pausa original permanece indeterminada.

## Partes da cidade fora do campo de visão

A cidade mantém a ordem original dos triângulos. Cada grupo de até 256 triângulos tem uma caixa que inclui uma folga de 20 cm para o vento. A câmera principal, o espelho da baía e o mapa de sombras escolhem seus próprios intervalos de desenho. O recorte não reduz a resolução, o número de pedestres ou o nível de detalhe da personagem e do trânsito.

O ensaio alterna o desenho completo e o recorte com o jogo parado, mantendo posição, clima e luz. As contagens abaixo incluem o quadro todo. A primeira linha usa quatro orientações em cada destino e a segunda usa a câmera de chegada.

| Área | Vistas | Chamadas por quadro | Triângulos por quadro | Redução de triângulos |
| --- | ---: | ---: | ---: | ---: |
| 1280 × 720 | 68 | 153,6 → 136,7 | 954.904 → 741.316 | 22,4% |
| 1920 × 1080 | 17 | 163,4 → 150,1 | 1.002.266 → 801.516 | 20,0% |

Cada rodada cronometrada visita os 17 destinos em 1080p. Após o aquecimento, o teste envia os dois desenhos no mesmo intervalo de apresentação, alternando qual vem primeiro. As consultas à GPU usam `EXT_disjoint_timer_query_webgl2`. Cada vista tem até 128 pares válidos. A contagem exclui pares interrompidos por uma reinicialização do relógio.

As colunas de tempo mostram a média das medianas das 17 vistas. Para a diferença, calcula-se o tempo com recorte menos o tempo sem recorte em cada par, depois a mediana de cada vista e a mediana das 17 vistas. Um valor negativo indica uma redução.

| Rodada | Pares válidos | Sem recorte (ms) | Com recorte (ms) | Diferença pareada (ms) | Vistas com redução |
| --- | ---: | ---: | ---: | ---: | ---: |
| Rodada 1 | 2.176 | 1,766 | 1,754 | -0,008 | 14 de 17 |
| Rodada 2 | 2.176 | 1,775 | 1,757 | -0,009 | 15 de 17 |
| Rodada 3 | 2.176 | 1,793 | 1,775 | -0,007 | 15 de 17 |

Em um ensaio anterior com os dois desenhos em quadros separados, a média das medianas passou de 2,228 para 2,340 ms. A variação entre medições motivou a comparação pareada. A redução de triângulos é consistente. O ganho de tempo depende da carga e da vista. As consultas cobrem o desenho da imagem congelada. Os resultados de FPS durante a partida constam na primeira tabela de trechos.

A comparação de cor encontrou 6 valores de canal diferentes nas 68 vistas em 720p. As três rodadas de 1080p encontraram 21, 26, 26 valores diferentes, respectivamente. A maior diferença foi 1 em uma escala de 0 a 255. O ensaio também repete a mesma imagem duas vezes para estimar a variação do próprio desenho.

## Sessão contínua

No laboratório de desenvolvimento, o jogo percorreu os 17 destinos 12 vezes na mesma página, em Ultra a 1280 × 720. O ensaio alternou os três climas, os quatro estilos de cabelo e acessórios e as três opções de rosto. A sequência combinou 72 treinos com máquinas, travessias nos fios, saltos, escalada, surfe e voo planado. As 204 viagens totalizaram 12.240 quadros desenhados com passos de 1/30 s, equivalentes a 6 min 48 s de tempo simulado.

Ao fim de cada volta, o renderizador registrou 44 programas e 34 texturas. As geometrias passaram de 277 para 279 e depois 281, onde permaneceram até a última volta. O ensaio falha se qualquer uma das seis últimas voltas ultrapassar o pico das seis primeiras, se o contexto WebGL for perdido ou se aparecer um erro na página. Essas contagens do Three.js não medem em bytes o consumo de memória do processo ou da placa de vídeo.

## Como repetir

Com Node.js, as dependências do projeto e o Chrome disponíveis, use os comandos abaixo. Os relatórios em JSON são gravados em `output/benchmark`.

```sh
npm ci
npm run build
npm run check:dist
npm run benchmark -- auto sunset
npm run benchmark -- ultra night --fixed --1440
npm run benchmark -- ultra storm --fixed --4k
npm run test:culling
npm run test:culling -- --timing
npm run test:session
```

A [animação da Íris](iris.md), o [acabamento da frota](frota.md) e os [veículos estacionados](estacionados.md) têm medições específicas em ensaios separados.
