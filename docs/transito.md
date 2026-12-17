# Trânsito de Porto Âmbar

A avenida tem 8,8 m de asfalto. As vagas deixam no mínimo 1,8 m entre o eixo da via e a lateral física de um ônibus. O tráfego usa circuitos em mão única com curvas à direita e sem interseções entre circuitos. A trajetória se aproxima suavemente do eixo ao passar por veículos estacionados. As faixas de caminhada ficam fora dos circuitos. Cada percurso é conferido contra o mundo de colisão durante a criação.

| Risco | Medida |
| --- | --- |
| Um veículo entrar na praça, no passeio ou em vaga ocupada | Conservar o passeio e a praça fora do circuito e validar toda a faixa percorrida antes de liberar carros. |
| Uma fila encostar no veículo da frente | Manter uma ordem circular fixa e controlar o avanço pelo vão até o próximo veículo, inclusive ao fechar a volta. |
| O personagem correr de encontro ao para-choque | Antecipar cruzamentos pela velocidade do jogador, frear diante de risco e aplicar um limite de avanço no próprio passo. |
| Íris pousar em um teto móvel | Transportar o ponto de apoio a cada passo, conferir espaço até a cabeça e excluir tetos móveis dos pontos de retorno. |
| A cabine invadir o capô quando o carro vira | Orientar os volumes pelo eixo do veículo e usar as caixas alinhadas à rua apenas na seleção inicial de candidatos. |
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

## Carona

Na exploração livre, salte da rua em direção ao teto de um veículo ou pouse nele vindo de cima. Solte a direção para ficar no mesmo ponto do teto. O carro segue o circuito, inclusive nas curvas, freadas e retomadas. Andar muda a posição de Íris sobre a carroceria. Ao pular ou sair pela borda, ela mantém o embalo daquele ponto do veículo. É possível saltar direto para uma fachada ou um poste e continuar pela rede.

O motorista freia ao detectar risco de atropelamento. Quando os pés já estão acima do veículo ou apoiados nele, a presença da passageira por si só permite continuar o percurso. Antes de mover o apoio, a simulação verifica todo o caminho do corpo contra o cenário e o restante do trânsito. Uma passagem baixa que admitiria apenas o veículo faz o motorista parar até Íris sair do caminho. O ponto de retorno permanece no último apoio fixo seguro.

As provas continuam com condução defensiva e sem carona. A viagem rápida, o resgate ou uma nova largada encerram o vínculo com o veículo.

### Embarque pela lateral

Na exploração livre, encoste Íris na lateral da cabine, mantenha a direção contra o carro e segure o salto. Quando as mãos alcançarem a borda, solte a direção para ficar no teto. Para sair com o embalo do carro, salte de novo. É possível apertar salto durante a subida para guardar esse comando até o primeiro apoio dos pés.

Ao saltar de perto, outra opção é aliviar o direcional assim que o corpo encostar na lateral, mantendo o salto. Um segundo toque de salto contra a mesma lateral durante a subida também vale. Para passar por cima do carro, salte em movimento e continue apontando para o outro lado. O comando de soltar interrompe a pega antes de os pés passarem sobre a borda.

A assistência usa o contato real da personagem com as faces retas das duas seções da cabine. O primeiro salto precisa sair do chão em direção ao veículo. A pressão prévia na lateral dura pelo menos 75 ms. O gesto de segurar o salto dura pelo menos 105 ms. A janela fecha depois de 300 ms, ao começar a descida ou quando os pés ultrapassam a borda. Uma corrida, um toque simples de salto, passar rente à carroceria e tocar o para-choque preservam a movimentação normal. Provas e arenas desativam a assistência.

Durante os 310 ms da subida, os três pontos da trajetória, a orientação das mãos e a direção do corpo acompanham o giro do carro. O motorista freia se o deslocamento proposto obstruir o restante da subida. Se surgir um obstáculo sobre a personagem na posição atual, ela solta a pega. O letreiro do táxi permite uma chegada mais curta na faixa livre ao lado dele.

## Integração dinâmica

1. Crie o trânsito com `createTraffic(city, world)`, adicione `traffic.root` à cena e atribua `world.dynamic = traffic.colliders` uma vez, após a construção da malha estática.
2. Habilite `MotionInput.boardingEnabled` apenas na exploração livre. Chame `traffic.step(dt, player, storm, !activities.running)` logo após o passo de locomoção de 1/120 s. A previsão de travessia verifica o movimento contínuo do jogador, inclusive durante uma investida ou queda rápida. O módulo subdivide intervalos maiores em passos de até 1/60 s, com limite de 125 ms por chamada.
3. Cada veículo conserva quatro ou cinco colisores de IDs negativos exclusivos para capô, teto, traseira e, quando presente, carga ou letreiro. A lista compartilhada inclui carros a até 26 m do jogador. O `CollisionWorld` transforma raios, deslocamentos e contatos para o espaço local de cada seção. As laterais permanecem sem escalada automática.
4. `traffic.riding` indica o apoio móvel. `traffic.rideVelocity` fornece a velocidade do ponto de contato em coordenadas de mundo, em m/s, ou `undefined` fora da carona. O vetor é reutilizado. A velocidade do controlador continua relativa ao apoio até a saída, para que a personagem parada no teto mantenha os pés firmes.
5. Chame `traffic.present(time, camera.position, quality, storm, night, fraction)` no desenho com a mesma fração de interpolação dos pés de Íris. A apresentação lê as duas poses adjacentes e preserva as posições de colisão.
6. Exclua os IDs dos carros em circulação e o estado de carona rodoviária dos pontos de retorno. Após um teleporte, `traffic.update(0, time, destino, player, quality, storm, night)` desfaz o apoio e atualiza a vizinhança sem avançar a frota. As prévias independentes que usam `update` sem passos do controlador mantêm a condução defensiva.
7. `traffic.dispose()` libera materiais, malhas, geometrias, instâncias e esvazia a lista compartilhada.

## Arte e custo

A [revisão visual da frota](frota.md) documenta a construção de cada modelo, os três níveis de detalhe, as medições na GPU e os comandos de inspeção. Os quatro tipos em circulação têm perfis próprios de carroceria, rodas, cabine, faróis e lanternas. O compacto tem teto contrastante, o táxi tem faixa xadrez e letreiro, o furgão traz aves sobre uma onda turquesa e a picape transporta volumes com cintas.

A velocidade controla o giro das rodas. Para orientar as dianteiras e as pinças de freio, a direção leva em conta a curvatura da rua diante e atrás do veículo. As mãos e o volante acompanham a curva. A carroceria inclina nas mudanças de direção e nas frenagens. Na chuva, as palhetas acompanham o para-brisa e, no compacto, a vigia traseira. As mesmas articulações participam do passe de sombras.

## Verificação

- `npm run test:boarding` inicia a versão de desenvolvimento junto a um furgão na Avenida da Maré e reproduz o embarque com teclado, PlayStation e Xbox simulados em diferentes climas. As capturas de cada transição e os registros de altura, deslocamento no teto, distância da câmera e salto de saída ficam em `output/qa-boarding/`.
- `node --import tsx --test tests/traffic.boarding.test.ts` verifica as duas laterais dos quatro modelos, tentativas de atravessar a rua, entrada em atividade, obstáculos antes e durante a subida, curva, interrupção da pega e salto de saída.
- `node --import tsx --test tests/traffic*.test.ts` executa os testes de trânsito. A cobertura inclui folga entre veículos, prédios e pedestres, paradas, filas, retomada, investida a 125 ms, pousos, caronas, colisões em curva, salto para o poste, proteção sob uma viga, viagem rápida, dimensões das malhas, articulações, sincronização dos vidros, acomodação da suspensão e liberação dos recursos.
- `node tools/traffic/ride.mjs` abre o laboratório em um Vite isolado na porta 5251 com Chrome. Íris começa na rua a 2,2 m do eixo do furgão. O roteiro usa A e Espaço para embarcar, acompanha a curva e salta para o passeio. Verifica a posição de retorno durante a viagem e salva cinco imagens em `output/traffic/ride-*.png`.
- Na revisão funcional, os 49 veículos completaram o respectivo circuito com apoio no teto. Outro ensaio incluiu 825 aproximações válidas com saltos, corridas, impulsos e mergulhos junto à frota, sem sobreposição do corpo com veículos ou obstáculos. O roteiro de Chrome percorreu mais de 64 m até a saída da curva, com os pés a 2,14 m do piso.
- `npm run check` confere a tipagem do projeto.
- `node tools/traffic/preview.mjs after measure` abre um servidor Vite isolado na porta 5192 e usa Chrome local com `--force-high-performance-gpu`. O comando gera 14 capturas em `output/traffic/after/`, incluindo chuva, noite, pouso e close de uma roda. O argumento `measure` habilita o ensaio em lote. Sem `after`, as capturas ficam em `output/traffic/`. Reserve `before` para registrar uma referência anterior a uma alteração.
- [Comparador local de capturas](../tools/traffic/compare.html) usa as pastas `before` e `after` de `output/traffic/` e abre diretamente no navegador. Gere as duas séries localmente antes de abrir o arquivo. Para isolar o efeito visual da frota, repita a mesma sequência com a mesma revisão da cidade e da personagem.

### Registro da primeira revisão visual, em 17 de dezembro de 2026

Os valores a seguir pertencem ao primeiro conjunto de modelos com duas faixas de detalhe. A [medição da frota atual](frota.md) usa o tempo da GPU em cada cena.

Chrome, WebGL 2 via ANGLE e Direct3D 11, GeForce RTX 3070 Laptop, 1440 × 810, resolução fixa. Os tempos por quadro são medianas de sete lotes de 24 quadros depois de aquecimento. Cada quadro inclui atualização da frota, renderização e sombras. O ensaio sincroniza o fim de cada lote lendo um pixel com WebGL. A cena de medição mantém a luz e o ambiente, oculta o resto da cidade e exclui o pós-processamento. Os valores da coluna CPU isolam a atualização e são medianas de cinco lotes de 1.200 passos por perfil.

| Perfil | Antes, ms/quadro | Depois, ms/quadro | CPU antes, ms | CPU depois, ms |
| --- | ---: | ---: | ---: | ---: |
| Alto | 0,292 | 0,358 | 0,0051 | 0,0064 |
| Ultra | 0,858 | 0,850 | 0,0097 | 0,0132 |

Os resultados variam entre execuções. A diferença em ultra é menor que a dispersão observada e o ensaio isolado não estima a taxa de quadros do jogo inteiro. Nas 14 vistas integradas em ultra, o trânsito manteve de 8 a 10 chamadas de desenho no passe principal. A contagem de triângulos variou de 17.954 a 33.744 antes da revisão e de 30.834 a 74.278 depois. Esses contadores excluem o passe de sombras e a geometria da cidade.
