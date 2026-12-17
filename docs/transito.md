# Trânsito de Porto Âmbar

A avenida tem 8,8 m de asfalto. As vagas deixam no mínimo 1,8 m entre o eixo da via e a lateral física de um ônibus. O tráfego usa circuitos em mão única com curvas à direita e sem interseções entre circuitos. A trajetória se aproxima suavemente do eixo ao passar por veículos estacionados. As faixas de caminhada ficam fora dos circuitos. Cada percurso é conferido contra o mundo de colisão durante a criação.

| Risco | Medida |
| --- | --- |
| Um veículo entrar na praça, no passeio ou em vaga ocupada | Conservar o passeio e a praça fora do circuito e validar toda a faixa percorrida antes de liberar carros. |
| Uma fila encostar no veículo da frente | Manter uma ordem circular fixa e controlar o avanço pelo vão até o próximo veículo, inclusive ao fechar a volta. |
| O personagem correr de encontro ao para-choque | Antecipar cruzamentos pela velocidade do jogador, frear diante de risco e aplicar um limite de avanço no próprio passo. |
| O jogador pousar em um teto móvel | Parar o veículo quando o jogador se aproxima do teto, atualizar colisores locais por referência e excluir tetos móveis dos pontos de retorno. |
| A viagem rápida mudar a posição de carros | Manter a fase de todos os circuitos no mundo, mesmo longe da câmera. A posição da câmera seleciona somente o nível de detalhe. |

## Percursos

Os seis circuitos somam aproximadamente 2,3 km e recebem 49 veículos. Cada trecho tem amostras a cada 36 cm, uma curva de 4,6 m de raio nas esquinas e uma aproximação gradual ao eixo junto às vagas. A validação usa cinco volumes sobrepostos ao longo de um furgão com folga lateral. Se uma alteração na cidade bloquear algum trajeto, o circuito afetado fica de fora.

| Circuito | Extensão aproximada | Veículos | Paradas obrigatórias |
| --- | ---: | ---: | ---: |
| Mercado | 302 m | 9 | 4 |
| Cais | 302 m | 6 | 4 |
| Farol | 463 m | 9 | 6 |
| Palmeiras | 463 m | 9 | 6 |
| Terminal | 222 m | 5 | 3 |
| Orla | 543 m | 11 | 7 |

Os motoristas reduzem a velocidade nas curvas e na tempestade, ligam a seta antes de virar e param nas marcações PARE. O modelo de condução usa o espaço disponível e a velocidade do veículo imediatamente à frente. Os pedestres permanecem nos passeios, inclusive quando se afastam da protagonista ou fogem de combate. Os circuitos não passam pelas praças.

## Integração dinâmica

1. Crie o trânsito com `createTraffic(city, world)`, adicione `traffic.root` à cena e atribua `world.dynamic = traffic.colliders` uma vez, após a construção da malha estática.
2. Chame `traffic.update(dt, time, camera.position, player, quality, storm, night)` a cada quadro. O módulo simula toda a frota em intervalos de até 1/60 s, limitados a 125 ms por quadro. A previsão de travessia verifica o movimento contínuo do jogador, inclusive durante uma investida ou queda rápida.
3. Cada veículo conserva entre quatro e cinco colisores com IDs negativos exclusivos. As caixas acompanham o capô, o teto, a traseira e, quando presente, a carga ou o letreiro. O módulo repovoa a mesma lista com os veículos a até 26 m do jogador. Os colisores participam das consultas e da varredura de movimento do `CollisionWorld`. Não são escaláveis. Ao detectar um pouso o motorista para e aguarda a saída do jogador.
4. Exclua IDs negativos dos pontos de retorno. Após um teleporte chame `traffic.update(0, time, destino, player, quality, storm, night)` para atualizar a vizinhança sem avançar a frota.
5. `traffic.dispose()` libera materiais, malhas, geometrias, instâncias e esvazia a lista compartilhada.

## Arte e custo

Compactos, táxis, furgões e picapes são modelos originais de Porto Âmbar. A versão próxima usa superfícies curvas indexadas, caixas de roda abertas, arcos com revestimento interno, rodas com pneus de perfil arredondado, discos, raios e parafusos. A frente muda conforme o serviço do veículo. O táxi tem grade cromada e uma faixa xadrez, o furgão traz duas aves sobre a onda da empresa de entregas e a picape tem um protetor sob a grade e carga amarrada.

O material da carroceria separa verniz, vidro, liga metálica, borracha e elementos luminosos. O mapa de ambiente da cena e uma projeção aproximada do horizonte do porto fornecem os reflexos. A projeção varia com a posição do veículo, o ângulo da câmera, a chuva e a noite. Não há captura de fachadas em tempo real nem traçado de raios. As janelas dianteiras curvas compartilham um único lote transparente. Os vidros de trás são opacos e refletem o ambiente. A projeção no asfalto mistura a sombra do chassi, o contato de cada pneu e a iluminação dos faróis e freios, sem criar fontes de luz por carro.

O giro das rodas depende da distância percorrida. A direção usa amostras de curvatura à frente e atrás do veículo. A carroceria inclina nas curvas e nas frenagens e se acomoda quando o motorista para. O volante, as mãos e a cabeça do motorista acompanham a curva. Na chuva os limpadores oscilam no plano inclinado do para-brisa. A deformação da carroceria também entra no passe de sombras. Os movimentos secundários são puramente visuais e preservam os colisores, as velocidades, os circuitos e as alturas de pouso.

| Perfil | Detalhe próximo até | Detalhe distante até |
| --- | ---: | ---: |
| Baixo | 25 m | 73 m |
| Médio | 34 m | 100 m |
| Alto | 43 m | 134 m |
| Ultra | 52 m | 161 m |

Os quatro modelos usam dois níveis de detalhe, com 9.124 a 9.738 triângulos por malha próxima e 464 a 546 por malha distante. Há oito lotes de carrocerias, um para vidro transparente e um para a projeção no asfalto. Somente as malhas próximas participam da geração do mapa de sombras. A simulação continua depois de o carro sair do alcance de desenho.

## Verificação

- `node --import tsx --test tests/traffic*.test.ts` executa 11 testes de trânsito. A cobertura inclui folga entre veículos, prédios e pedestres, paradas, filas, retomada, investida a 125 ms, travessia veloz, pousos, viagem rápida, dimensões das malhas, articulações, sincronização dos vidros, acomodação da suspensão e liberação dos recursos.
- `npm run check` confere a tipagem do projeto.
- `node tools/traffic/preview.mjs after measure` abre um servidor Vite isolado na porta 5192 e usa Chrome local com `--force-high-performance-gpu`. O comando gera 14 capturas em `output/traffic/after/`, incluindo chuva, noite, pouso e close de uma roda. O argumento `measure` habilita o ensaio em lote. Sem `after`, as capturas ficam em `output/traffic/`. Reserve `before` para registrar uma referência anterior a uma alteração.
- [Comparador local de capturas](../tools/traffic/compare.html) usa as pastas `before` e `after` de `output/traffic/` e abre diretamente no navegador. A [prévia do compacto](../output/traffic/comparacao.png) mostra a comparação inicial. As capturas usam a mesma câmera e a mesma sequência de movimentos. Há diferenças no cenário da cidade, que também estava em revisão.

### Ensaio de 17 de dezembro de 2026

Chrome, WebGL 2 via ANGLE e Direct3D 11, GeForce RTX 3070 Laptop, 1440 × 810, resolução fixa. Os tempos por quadro são medianas de sete lotes de 24 quadros depois de aquecimento. Cada quadro inclui atualização da frota, renderização e sombras. O ensaio sincroniza o fim de cada lote lendo um pixel com WebGL. A cena de medição mantém a luz e o ambiente, oculta o resto da cidade e exclui o pós-processamento. Os valores da coluna CPU isolam a atualização e são medianas de cinco lotes de 1.200 passos por perfil.

| Perfil | Antes, ms/quadro | Depois, ms/quadro | CPU antes, ms | CPU depois, ms |
| --- | ---: | ---: | ---: | ---: |
| Alto | 0,292 | 0,358 | 0,0051 | 0,0064 |
| Ultra | 0,858 | 0,850 | 0,0097 | 0,0132 |

Os resultados variam entre execuções. A diferença em ultra é menor que a dispersão observada e o ensaio isolado não estima a taxa de quadros do jogo inteiro. Nas 14 vistas integradas em ultra, o trânsito manteve de 8 a 10 chamadas de desenho no passe principal. A contagem de triângulos variou de 17.954 a 33.744 antes da revisão e de 30.834 a 74.278 depois. Esses contadores excluem o passe de sombras e a geometria da cidade.
