# Vida ambiente de Porto Âmbar

## Plano e revisão

A rua precisa de movimento legível da altura dos fios e do ponto de vista de quem anda no Largo do Mercado. Os moradores são adultos a caminho do trabalho ou do comércio. Circulam em ritmos diferentes, usam mochilas, bolsas, bonés ou roupas de verão e se afastam de corridas e confrontos próximos. Gaivotas fazem voos em grupo sobre o cais e os telhados.

| Risco | Decisão |
| --- | --- |
| Calçadas interrompidas por árvores e postes | Amostrar circuitos arredondados no piso de cada quadra. Conferir espaço lateral e altura com o mesmo mundo de colisão do jogador antes de aceitar o percurso. |
| Figurantes interferirem no combate | Consultar a posição do jogador e o estado de confronto. As pessoas pertencem apenas ao desenho da cidade. Não registrar alvos ou colisores. |
| Multidão dominar o custo do quadro | Usar instâncias, duas resoluções de silhueta, animação de vértices e sombras de contato. O alcance varia com a qualidade. |
| Aves atravessarem torres e telhados | Calcular a maior altura dos obstáculos sob a rota de cada bando. Verificar os pontos de pouso antes de formar um grupo no telhado. |
| Saltos de posição e alocação a cada quadro | Conservar a fase de marcha fora do campo de visão, limitar intervalos após pausa e reutilizar matrizes e vetores. |

## Integração e procedência

`createLife(layout, world)` de `src/life/index.ts` devolve um grupo `root`, a função `update(dt, time, camera, player, inCombat, quality)` e `dispose()`. Os tempos são em segundos. A posição da câmera determina o nível de detalhe. A velocidade do jogador é calculada a partir de sua posição entre quadros. Saltos grandes de posição ficam fora da detecção de corrida.

As malhas, as cores e os movimentos foram construídos para Porto Âmbar, com Three.js e rotinas locais de animação dos vértices. O módulo usa a grade de ruas e a função de números pseudoaleatórios da cidade. Nenhum dado externo é carregado.

Na planta revisada, 250 moradores adultos percorrem 63 circuitos. Há quatro modelos com variações de porte, figurino e acessórios. Cada um dispõe de duas resoluções. A instância conserva o mesmo passo ao mudar de resolução. As pessoas seguem o perímetro de cada quadra ou da praça e cedem passagem na própria faixa. Não há travessia de ruas e os grupos não participam de dano nem de colisão. As sombras de contato no piso são aproximações gráficas.

As gaivotas em voo usam trajetórias acima dos prédios e sobre a baía. Os grupos pousados em lajes decolam quando alguém se aproxima e voltam depois que o jogador se afasta. A seleção de pousos verifica a folga da coluna de decolagem e da curva superior.

## Moradores de perto

As quatro silhuetas próximas representam adultos com ocupações, roupas e acessórios próprios. A mochila tem alças, bolso, fivela e zíper. A bolsa transversal acompanha o balanço do corpo. O uniforme traz faixas refletivas, bolsos e boné. O conjunto de verão inclui tênis com cadarços, meias e camiseta listrada. A superfície de tecido varia com as dobras e a trama aparece a curta distância.

O rosto usa o relevo da testa, das maçãs e da mandíbula para posicionar olhos, nariz, lábios e sobrancelhas. A íris e o reflexo da luz ficam na superfície dos olhos. Cada morador pisca e olha ao redor em ritmo próprio. A expressão, a inclinação do tronco, a flexão dos cotovelos e o fechamento das mãos mudam quando a pessoa corre.

A fase de apoio é calculada pela distância percorrida e pela escala de cada pessoa. A posição desejada do tornozelo define os ângulos da coxa e da canela. Um ajuste gradual no comprimento da perna evita travar o joelho no limite de extensão. Os testes limitam o ajuste a 5% para as proporções e velocidades amostradas. Os dois pés alternam apoio do calcanhar, transferência de peso e impulso do antepé. Quando alguém precisa desacelerar por causa de uma fila, a amplitude do passo também diminui.

As instâncias próximas usam de 4.646 a 5.300 triângulos por adulto. A pose alimenta a renderização e o passe de sombras, e duas sombras de contato acompanham os pés. As figuras distantes têm de 314 a 354 triângulos, contornos simplificados, sinais gráficos do figurino e uma sombra de contato aproximada. Há uma margem de 12% para a troca de malha durante o afastamento.

| Perfil | Malha próxima até | Alcance dos moradores |
| --- | ---: | ---: |
| Baixo | 6 m | 41 m |
| Médio | 8 m | 60 m |
| Alto | 9,5 m | 75 m |
| Ultra | 21 m | 108 m |

O jogo passa a câmera de perspectiva para o módulo. Os moradores fora do campo de visão continuam caminhando, mas apenas quem pode aparecer ou projetar sombra na tela entra nos lotes. Para inspeções em todas as direções, os roteiros de estúdio também aceitam um vetor de posição no lugar da câmera.

No Ultra, a distância de maior detalhe aumenta até 2,25 vezes na mira e no modo foto, conforme a distância focal. Ao mudar a lente em pausa, o jogo revê a visibilidade sem avançar a animação. Em 36 orientações no centro do Mercado, o campo normal de 56° produziu entre 26.356 e 43.540 triângulos de vida ambiente no passe principal. `tests/life.test.ts` também verifica o limite de 70 mil com lentes de 42° e 24° no mesmo local.

## Verificação

- `node --import tsx --test tests/life*.test.ts` verifica os trajetos, desvios, reação a combate e corrida, transformação de instâncias, mudança de qualidade, geometria, piscar e olhar, apoio dos pés, amplitude das pernas, descarte, decolagem e pouso. `npm run check` confere a tipagem do projeto.
- `node tools/life/preview.mjs after measure` abre um servidor Vite isolado sem observador de arquivos na porta 5192 e usa o Chrome com `--force-high-performance-gpu`. São 21 capturas de 1440 × 810 em `output/life/after/`. O argumento `measure` ativa o ensaio em lote. A pasta `before` guarda a referência anterior à revisão. Sem argumento de pasta, a saída fica em `output/life/`. Os estúdios de Íris e do trânsito usam a mesma porta, então execute uma captura por vez.
- `node tools/life/preview.mjs diagnose` registra o mesmo retrato em três modos para comparar o efeito da composição final e das sombras.
- O [comparador local](../tools/life/compare.html) abre no navegador e apresenta as duas séries lado a lado, incluindo seis etapas de uma passada separadas por 150 ms. O [retrato de referência](../output/life/comparacao.png) mostra a primeira comparação. As edições paralelas da cidade podem introduzir diferenças no fundo.

### Ensaio de 17 de dezembro de 2026

Chrome, ANGLE com Direct3D 11, GeForce RTX 3070 Laptop, 1440 × 810, resolução fixa. O tempo por quadro inclui moradores, aves, sombras, atualização da simulação e renderização. A câmera olha para a calçada do mercado. O restante da cidade e o pós-processamento ficam fora do ensaio. A mediana usa sete lotes de 24 quadros após aquecimento, sincronizados por leitura de um pixel ao final de cada lote. A coluna de CPU usa a mediana de cinco blocos de 1.200 atualizações sem renderizar.

| Perfil | Antes, ms/quadro | Depois, ms/quadro | CPU antes, ms | CPU depois, ms |
| --- | ---: | ---: | ---: | ---: |
| Alto | 0,700 | 0,879 | 0,1055 | 0,1711 |
| Ultra | 0,704 | 0,863 | 0,1134 | 0,1821 |

Na revisão dos modelos, antes da ampliação de alcance e do descarte por ângulo, as 21 vistas integradas em Ultra passaram de 7–10 para 6–10 chamadas de desenho. A geometria submetida passou de 43.524–66.926 para 40.726–69.214 triângulos. Os contadores consideram apenas o passe principal. Os tempos variam entre execuções e medem o módulo isolado. O desempenho do jogo inteiro depende do restante da cena.
