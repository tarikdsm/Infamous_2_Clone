# Rolamento de ombro

## Como experimentar

No jogo livre, vá até a parte oeste do terraço da Gráfica Estrela e olhe para o Largo do Mercado. Procure uma saída sem cabo e sem obstáculo até a faixa larga de calçada da praça. Tome distância e corra para a rua. Mantenha a direção e a corrida até o pouso, sem planar nem usar o ataque de queda. Íris amortece com as pernas, apoia as mãos, passa do ombro para o quadril oposto e recupera a passada.

A última prévia de **Personagem** reproduz a manobra na plataforma a 43% da velocidade. Use **R**, **△** ou **Y** para chegar a **Rolamento**. **X** no teclado ou o clique do analógico direito congela a pose. Gire para examinar a posição dos dedos, o volume do capuz e as dobras da roupa.

## Decisão e controle

O corpo físico continua o deslocamento normal da corrida. A rotação afeta a pose, preservando o controle do jogador e o horizonte da câmera. O teste de entrada roda uma vez no passo do pouso. Ele exige os seguintes critérios.

- Exploração livre, sem prova, inimigos ativos, mira ou ação de combate. O jogador continua no piso após a simulação, sem salto em fila, ataque de queda ou soltura de apoio.
- Chegada a pelo menos 17 m/s na vertical e entre 8,45 e 11,5 m/s no plano, com corrida e direção alinhada ao deslocamento.
- Faixa contínua de piso estático dos dois lados, verificada a 51 cm do eixo. A projeção cobre 0,467 s de corrida e uma margem de 46 cm. A varredura detecta obstáculos finos. Carros, barca, superfícies molhadas da baía e bordas sem espaço usam as animações de pouso correspondentes.

A fase do rolamento usa o relógio de física de 120 Hz e a mesma interpolação da posição. Ao mudar de direção, saltar ou iniciar outra ação, o comando entra de imediato. A pose termina a rotação restante em até cerca de 0,11 s. Um corte, uma viagem ou um contato que exija outro apoio remove a pose. O impacto do ombro aciona um ruído de tecido e um pulso curto em controles com vibração. O som de passos fica suspenso enquanto os pés estão no ar.

## Construção da animação

As poses são autorais. A preparação foi feita fora do navegador, com uma trajetória de referência e uma otimização numérica em CPU. O ajuste usou as dimensões do esqueleto e amostras das próprias malhas. A função de custo penalizou contatos abaixo do piso, deslizamento dos pontos de apoio, aproximação da cabeça ao impacto, interseções entre membros e mudanças bruscas na trajetória das articulações e do centro de massa aproximado. A faixa muda de direção e o capuz recolhido comprime ao encostar no chão.

- `src/hero/rollPose.ts` contém as 25 poses editáveis em ordem de execução. Cada linha tem 38 canais. Divida o inteiro por 4.096 para obter metros ou radianos. A posição da pelve ocupa os três primeiros valores. Os seguintes representam as rotações da pelve, coluna, cabeça e dos dois pares de membros. A rotação da pelve avança por uma volta inteira sem saltar de um lado para o outro em π.
- `src/hero/roll.ts` interpola os canais por curvas cúbicas. O pé dianteiro escolhe o lado do ombro. A passada continua por baixo e a pose em execução é restaurada antes da próxima avaliação. O código calcula a folga do nó assimétrico do lenço, das solas e das pontas dos dedos já na pose combinada.
- `src/hero/clothFloor.ts` leva o plano do chão às coordenadas das articulações. A trança, o cabo do cinto e a faixa se dobram em torno da fixação sem alongar os segmentos. As projeções usam dimensões aproximadas da roupa. O jogo não precisa de Python, modelos de IA nem de arquivos de animação externos em execução.

## Verificação

Execute `npm run test:roll` para ver as capturas da queda de 10 m em `output/qa-roll`. O teste posiciona Íris no terraço, depois usa apenas direção e corrida com teclado, PlayStation simulado e Xbox simulado. No percurso de referência, a velocidade vertical na chegada foi de 22,75 m/s e a corrida terminou a 10,8 m/s. Os três chegaram à mesma posição. Os testes em `tests/game.input.test.ts` também exercitam a interrupção com salto e esquiva.

`node --import tsx tools/hero/roll-audit.ts --all` mede os vértices usados no desenho, depois da deformação pelo esqueleto. Na revisão da animação, 64 trajetórias combinaram os dois ombros, quatro estilos de cabeça, roupa seca e molhada e taxas de 30, 60, 120 e 165 Hz. Foram 2.864 poses e 204.455.232 amostras de vértice.

| Região | Menor distância ao piso |
| --- | ---: |
| Cabeça e capuz levantado | 58,6 mm |
| Trança | 4,3 mm |
| Faixa | 1,5 mm |
| Botas | −0,8 mm |
| Mãos | −2,5 mm |

Distâncias negativas indicam uma parte da superfície abaixo do plano, com valores arredondados. A maior interseção foi a ponta do dedo mínimo esquerdo. A verificação é uma amostra finita da animação em piso plano. A colisão de jogo usa a cápsula e as verificações de espaço, separadas dessa medição visual.
