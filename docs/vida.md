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

## Verificação

- `node --import tsx --test tests/life.test.ts` verifica os trajetos inteiros, os limites dos desvios, as reações ao combate e à corrida, as transformações, a mudança de qualidade, a decolagem e o pouso.
- `node tools/life/preview.mjs` usa o Chrome instalado, inicia o servidor local na porta 5192 e grava nove vistas em `output/life/`. O estúdio de Íris usa a mesma porta. Rodar os dois comandos de captura em sequência.
- No Chrome com RTX 3070 Laptop e qualidade Ultra, as nove vistas de teste tiveram 7 a 10 chamadas e 43.524 a 66.926 triângulos enviados pelo módulo. A média em 3 mil atualizações isoladas foi de aproximadamente 0,11 ms. Esse tempo exclui o desenho da cena.
