# Visibilidade de Íris entre os cabos

Ao girar a câmera no alto da ponte, o cabo auxiliar podia atravessar o capuz e uma travessa junto à lente chegava a ocupar quase toda a área da personagem. O mesmo problema aparecia ao subir pelos postes e ao planar sob a rede. O jogo agora suaviza só a parte da rede que encobre Íris ou toca a lente. O jogador continua decidindo o ângulo, a direção e a mira.

## Como funciona

- Em `src/motion/visibility.ts`, `CableVisibility.update` recebe a posição do olho e os pontos da cabeça e do peito já animados. Prolongar o eixo até a cintura permite acompanhar a inclinação de Íris durante o planeio. O uniforme reutiliza 12 números de ponto flutuante.
- O material identifica os triângulos da rede pelo sinal de U e usa o valor absoluto para ler o atlas. A máscara atua na passagem de cor. A geometria, as sombras, as colisões físicas, a seleção de alvos da Tração e a câmera de acompanhamento ficam intactas.
- A menos de 43 cm da lente, os fragmentos marcados somem. Eles reaparecem gradualmente até 84 cm. O segundo recorte depende do raio que parte do olho e passa pelo fragmento. O trecho da rede à frente da cabeça ou do tronco perde cobertura dentro de raios de 19 e 28 cm, com transição lateral de 9 cm e em profundidade de 5 cm. Isso preserva o fio sob as botas em vistas usuais.
- A transição usa uma trama de pontos fixa na tela. Olhando de perto, é possível notar granulação e um pequeno intervalo ao redor do capuz. O recorte concentra-se na cabeça e no tronco. As extremidades de um braço ou perna ainda podem cruzar um cabo.
- `Game.clearSight` atualiza a posição do olho também no modo foto e desativa o recorte quando Íris fica oculta. Uma câmera de reflexo com o olho deslocado em mais de 1 cm ignora a máscara.

## Comparação em CPU

Execute `node --import tsx tools/motion/visibility.ts` para gerar a rede, extrair os triângulos marcados e comparar três abordagens. A medição de 17/12/2026 usou 217.458 triângulos e 1.515 vistas. A amostra reúne situações de risco, de modo que a frequência de obstruções aqui não representa o tempo de jogo comum.

| Cenário | Vistas | Raios até Íris | Bloqueios originais | Bloqueios ao aproximar a câmera | Bloqueios com recorte |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alto da ponte | 288 | 5.184 | 171 | 0 | 0 |
| Subida em postes | 344 | 6.192 | 157 | 1.022 | 0 |
| Mastros nos telhados | 83 | 1.494 | 23 | 128 | 0 |
| Planeio sob o fio | 400 | 7.200 | 2.506 | 7.200 | 4 |
| Equilíbrio no fio | 400 | 7.200 | 27 | 0 | 0 |
| Total | 1.515 | 27.270 | 2.884 | 8.350 | 4 |

Cada vista usa duas grades de 3 × 3 raios para a cabeça e o peito, com margem de 8 cm à frente dos pontos de referência. A cobertura do recorte é calculada em CPU antes da trama de pixels, com limiar de 50%. Os quatro raios residuais do planeio são uma estimativa geométrica. Uma segunda grade de 17 × 9 raios, voltada à área inteira da tela, encontrou 406 interseções da rede dentro dos 43 cm junto à lente e nenhuma após o recorte.

A alternativa de aproximar a câmera simula uma varredura esférica de 20,5 cm do foco até o olho, com 3,5 cm de folga. Ela encurtaria o braço em 522 vistas. Em 463 delas chegaria ao limite de 70 cm em que o jogo oculta Íris, contado como perda dos 18 raios daquela vista. Isso explica por que o resultado é bom no alto da ponte e ruim quando a personagem já encosta na rede. A comparação considera a retração direta e desconsidera a recuperação lateral e temporal.

## Verificação no jogo

`node tools/motion/visibility-views.mjs` inicia um Vite local na porta 5262 e abre um perfil temporário do Chrome. O roteiro salva em `.local/visibility` oito pares de imagens JPEG, com a máscara desligada e ligada no mesmo quadro. Para repetir apenas duas cenas, use `node tools/motion/visibility-views.mjs rosto travessa`.

Na RTX 3070 Laptop, em Ultra a 1600 × 900, os oito pares passaram sem erros de shader e sem mudanças na posição, nos ângulos, no modo de movimento, no número de chamadas de desenho ou nos triângulos enviados. Em `rosto`, o fio auxiliar liberou o capuz mantendo visível o condutor superior. Em `travessa`, a barra que cobria a personagem inteira saiu da frente da lente. Em `poste` e `mergulho`, a direção do trilho seguiu visível junto ao corpo. O teste verifica a imagem e as contagens de desenho, sem estimar tempo de GPU.

Os testes unitários em `tests/camera.visibility.test.ts` cobrem oito poses, vistas verticais, transições, o condutor sob os pés, câmeras de reflexo e desativação da máscara.
