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

Compactos, táxis, furgões e picapes são modelos procedurais originais. Cada carro próximo tem motorista, interior, retrovisores, limpadores, letreiros ou placas e rodas animadas pela distância percorrida. As rodas dianteiras esterçam nas curvas. A luz dos faróis reage ao clima e à noite. Uma projeção no asfalto combina sombra de contato e dois fachos. A iluminação projetada é aproximada e não cria fontes de luz por veículo.

Os quatro modelos usam dois níveis de detalhe, além de lotes compartilhados para os para-brisas e as projeções. O nível baixo usa a malha detalhada até 25 m e o nível ultra até 52 m. A geometria distante fica visível até 73 m ou 161 m, respectivamente. A partir desses limites, a simulação prossegue sem desenhar a carroceria.

## Verificação

- `node --import tsx --test tests/traffic.test.ts` cobre a folga entre veículos, prédios e pedestres, paradas, filas, retomada após bloqueio, investida a 125 ms, travessia veloz, pousos no furgão, táxi e picape, viagem rápida e orçamento dos lotes.
- `npm run check` confere a tipagem do projeto.
- `node tools/traffic/preview.mjs` abre um servidor Vite isolado na porta 5192 e usa o Chrome local. As capturas de rua, curva, frenagem, pouso, chuva e noite são gravadas em `output/traffic/`. O ensaio mede 3.000 atualizações da simulação e dos lotes em qualidade ultra. A medição de CPU exclui a renderização. Os contadores de geometria excluem o passe de sombras, o restante da cidade e o pós-processamento.

No ensaio de 17 de dezembro de 2026 no Chrome com RTX 3070 Laptop, as 12 vistas usaram entre 8 e 10 lotes ativos e de 17.954 a 33.744 triângulos. A atualização levou em média 0,016 ms de CPU por quadro. Esses valores dependem da densidade do tráfego na região da câmera.
