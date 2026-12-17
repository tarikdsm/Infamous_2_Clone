# Ponte das Velas

A ponte liga a orla oeste de Porto Âmbar ao Terminal Oeste. É um marco de exploração livre. A estrutura e os condutores são autorais, desenhados no espaço do jogo em metros. Placas, letras, perfis de aço, boias, isoladores e acabamentos usam geometria procedural e o atlas municipal já existente.

## Travessia

Entre pela escadaria a oeste da ilha, na altura de `(-168, 0, -112)`. Siga em frente e vire à esquerda na rosa dos ventos para atravessar a baía. O tabuleiro principal fica a 7,80 m acima do nível da rua e tem 8 m de largura. A linha central em X = −220 m coincide com o corredor entre os dois conjuntos de contêineres da entrada norte do terminal. Ao desembarcar, é possível seguir pelo corredor, virar para o cais ou escalar as pilhas.

| Trecho | Dimensões e referências |
| --- | --- |
| Acesso da ilha | 40 degraus de 1,20 m de profundidade e 19,50 cm de altura |
| Tabuleiro | 148,8 m, do limite norte do patamar até o início da descida |
| Acesso do terminal | 38 degraus de 1,053 m e 19,545 cm até o piso em Y = 0,373 m |
| Pórtico norte | Z = −72 m, travessa a 52,50 m e condutores a 55,85 m |
| Pórtico sul | Z = 10 m, travessa a 61,00 m e condutores a 64,35 m |
| Vão central | 82 m entre os eixos dos pórticos, com passagem de surfe sob o tabuleiro |

Cada pórtico tem duas pernas escaláveis desde o mar. As faces internas ficam acessíveis diretamente do tabuleiro por aberturas no guarda-corpo. As duas escadas principais de resgate ficam em Z = −26 m no lado oeste e Z = −36 m no lado leste. Há quatro escadas menores nas laterais das rampas. A personagem passa por cima do guarda-corpo para desembarcar nessas quatro escadas. A animação de subida usa a escalada normal.

A viagem rápida `ponte` leva à travessa sul em `(-220, 61, 11.68)`. O enquadramento inicial usa rotação horizontal de 0,29 rad e inclinação de −0,352 rad. Para pegar um fio saindo do mirante, caminhe até um extremo da travessa, escale o suporte vermelho e salte no lugar. Também é possível mirar diretamente no condutor com a ligação magnética.

## Rede elétrica

Os dois condutores principais sustentam os tirantes alinhados às bordas do tabuleiro. A flecha do vão central é de 14,05 m em relação à reta entre pórticos. A cada emenda intermediária, a subdivisão da parábola reduz a flecha de cada metade a um quarto e mantém a tangente. Os 20 novos fios têm nós tridimensionais compartilhados com a rede da cidade. O maior segmento tem 49,88 m de distância entre as pontas.

| Entrada | Como usar |
| --- | --- |
| Poste da ilha em `(-165.5, 15, -114.5)` | Siga para oeste, vire ao sul na primeira ancoragem e atravesse os dois pórticos |
| Poste em `(-165.5, 15, 85.5)` | Siga a oeste para o terminal e vire ao norte para retornar pela ponte |
| Vigésimo degrau da ilha | Siga os isoladores do lado sul da escada para acessar a emenda do primeiro vão |
| Vigésimo quinto degrau da descida | Aproxime-se do conector a leste para alcançar o mastro do terminal |
| Ligação transversal | Troque de lado sobre qualquer pórtico ou entre as ancoragens de cada extremo |

## Construção e custo

`src/city/bridge-plan.ts` contém a planta compartilhada. `extendBridge(city,next)` anexa os sólidos, os fios e o marco depois dos apoios das fachadas. O módulo reaproveita os postes da ilha e os mastros de iluminação do terminal. Cada cidade recebe cópias independentes dos vetores.

`drawBridge(layers)` em `src/city/bridge.ts` usa três lotes do material da cidade. A estrutura permanente participa da reflexão da baía. Os acessórios de proximidade e os pequenos detalhes seguem o recorte de distância configurado em `src/city/index.ts`. As escadas de concreto usam um guarda-corpo físico por degrau e uma barra superior contínua na imagem. As travessas, os blocos de ancoragem e o piso são sólidos. O cabo superior usa a trajetória de movimento do jogo. Tirantes finos, braçadeiras e perfis de acabamento são visuais.

O atributo `Batch.cable` marca o sistema de suspensão e os isoladores por meio do sinal da coordenada U. Isso permite ao material atenuar os cabos que passam entre a câmera e a personagem. A marcação é desativada antes de devolver os lotes.

Os 271 volumes adicionais ficam a no máximo 254,83 m do centro em XZ. Os valores abaixo incluem os componentes de todos os níveis de detalhe, inclusive os que ficam fora do campo de visão.

| Componente | Triângulos | Vértices | Bytes de atributos e índices |
| --- | ---: | ---: | ---: |
| Estrutura permanente | 17.170 | 27.336 | 813.756 |
| Passarela e acessórios | 16.730 | 23.956 | 723.236 |
| Pequenos detalhes | 10.868 | 15.310 | 463.268 |
| Fios desenhados nos setores existentes | 16.960 | 17.600 | 559.360 |
| Total | 61.728 | 84.202 | 2.559.620 |

Para repetir a medição, use `node --import tsx tools/bridge-cost.ts`. Em Node 26.12.1, a montagem isolada de geometria e cabos, incluindo conversão para buffers, teve mediana de 20,5 ms e percentil 95 de 33,7 ms em 30 repetições após cinco de aquecimento. É uma medição de carga.

## Verificações

- `npm run check` verifica tipos. Os 101 testes de cidade e movimento passaram com `node_modules/.bin/tsx.cmd --test tests/city*.test.ts tests/motion*.test.ts`.
- `tests/city.bridge.test.ts` inclui os dois sentidos de cada vão, o retorno ao piso, a câmera no percurso, a subida de todos os suportes, os limites da ilha e a geometria indexada.
- `node --import tsx tools/motion/climb.ts` audita colisões e escaladas. `node --import tsx tools/motion/links.ts` audita ligações magnéticas. Na planta integrada, as 2.975 transferências encontradas em 3.009 sondagens foram concluídas e os 193 fios foram alcançados.
- `node tools/bridge-views.mjs --sample` gera as capturas da câmera, os enquadramentos de inspeção e as amostras de tempo de quadro em `output/bridge`. O script usa Chrome temporário, sem áudio, e encerra o servidor local ao sair.

Na simulação a 120 Hz entre `(-166, 0, -112)` e `(-220, 0.373, 77)`, a travessia levou 37,43 s andando e entre 22,65 e 22,68 s correndo. Os pés permaneceram no modo de chão em todos os passos e o braço da câmera, alinhado à direção de cada trecho, manteve pelo menos 3,85 m. O percurso pelos fios entre os dois postes da orla, incluindo as duas travessias laterais sobre o mar, levou 40,04 s no ritmo normal e 18,43 s em corrida. Esses tempos servem para conferir a simulação e não aparecem no jogo.

## Inspeção na RTX

As 18 imagens em `output/bridge` cobrem o perfil ao entardecer e à noite, a chegada ao mirante, a escada de resgate, os pontos de entrada nos fios, o convés sob chuva e a saída do terminal. O Chrome em modo headless usou uma GeForce RTX 3070 Laptop via ANGLE/D3D11, com qualidade Ultra a 1600 × 900 e resolução fixa. A captura terminou sem erros no navegador.

Para cada cena, o script compara quatro blocos na ordem visível, oculto, oculto, visível. Só os três lotes da ponte mudam de visibilidade. O jogo mantém os condutores e a simulação ativa com passo de 1/60 s. Cada bloco descarta oito quadros de aquecimento e mede 48 intervalos de `requestAnimationFrame`, somando 96 por condição. Os dados brutos ficam em `output/bridge/views.json`.

| Cena | Média com ponte | Média com lotes ocultos | Chamadas com ponte | Chamadas com lotes ocultos |
| --- | ---: | ---: | ---: | ---: |
| Passeio | 6,69 ms | 6,31 ms | 122 | 116 |
| Escada | 6,19 ms | 6,31 ms | 211 | 205 |

A mediana foi de 6,1 ms nos oito blocos. A contagem de chamadas inclui as passagens auxiliares do renderizador. A cadência do navegador e as variações entre blocos limitam a comparação. Esse ensaio mede a entrega de quadros pelo jogo inteiro e não isola o tempo de GPU.
