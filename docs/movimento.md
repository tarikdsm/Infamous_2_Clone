# Locomoção de Íris

O controlador está em `src/motion/`. O jogo cria um `CollisionWorld` com a planta da cidade e um `MotionController` com esse mundo. A entrada é uma intenção em coordenadas globais, projetada no plano XZ.

## Referencial e simulação

- Uma unidade vale um metro. O eixo Y aponta para cima. A posição do corpo representa o centro dos pés. O vetor horizontal inicial é (0, 0, −1).
- O jogo acumula tempo e avança em passos de 1/120 s. Ao retomar uma aba oculta, descarta o intervalo em que o jogo ficou suspenso. A câmera e o modelo podem interpolar as duas últimas poses. A simulação usa apenas a pose atual.
- A entrada entrega o movimento já orientado pela câmera, com intensidade de 0 a 1, e uma direção horizontal de referência para ações em repouso. O jogo retém toques até o primeiro passo que os consumir. Os passos seguintes recebem somente os botões mantidos. A tolerância temporal para pular pertence ao controlador.
- O estado público expõe pés, velocidade em m/s, frente, modo e dados de contato. O controlador produz eventos pontuais para salto, impulso, aterrissagem e impacto no solo. O jogo resolve efeitos, consumo de recursos, dano e reaparecimento. Reposicionar limpa vínculos, tempos pendentes e pose anterior.

## Superfícies e consultas

A cidade fornece caixas alinhadas aos eixos, postes verticais e fios com identificadores estáveis. O modelo visual e a colisão compartilham os extremos, a altura e a flecha de cada fio. Para uma flecha positiva em metros, o ponto de parâmetro t interpola os extremos e reduz Y em 4 × flecha × t × (1 − t). O parâmetro vai de 0 a 1. A tangente vem da derivada da mesma curva.

Uma grade no plano XZ indexa os volumes estáticos e os segmentos de linha. Toda consulta deduplica candidatos e verifica a geometria em 3D. Sólidos dinâmicos, se presentes, precisam atualizar seus limites separadamente. O menor identificador desempata contatos equivalentes. O solo pode ser formado por várias caixas, deixando passagens reais para a água.

| Consulta | Resultado e uso |
| --- | --- |
| Raio de origem, direção e alcance em metros | Primeiro bloqueio, distância, ponto, normal e identificador. Serve para visibilidade e mira. |
| Raio com margem | Distância livre para o centro da câmera, incluindo sua folga nas quinas. Uma origem no interior de um bloqueio retorna distância zero. |
| Apoio abaixo de XZ com teto de busca | Maior altura válida sob os pés e identificador, ou ausência de apoio. Serve para quedas, spawns e sombras. |
| Espaço livre para o corpo | Valida uma posição com raio e altura, incluindo a folga até o teto. |
| Deslocamento com colisão | Resolve o caminho do corpo e os contatos. Inimigos podem reutilizar esta operação sem acessar os estados acrobáticos. |

Os fios são guias de movimento. Não bloqueiam disparos nem a câmera. Os postes compartilham a altura de conexão com a malha. O topo do fuste sólido termina 15 cm abaixo para dar espaço à curvatura.

## Resolução do movimento

1. Atualizar temporizadores e avaliar toques. Priorizar o impacto aéreo e o impulso sobre a captura automática. Ao saltar, impedir a recaptura imediata do apoio abandonado.
2. Aplicar aceleração, frenagem e gravidade de acordo com a superfície ativa. Preservar a intensidade do analógico e parte do embalo aéreo. Em terra, aceitar um salto cerca de 100 ms após sair da borda e guardar o comando por cerca de 130 ms antes de pousar.
3. Buscar o primeiro contato ao longo de todo o deslocamento com o volume do corpo. Avançar até uma pequena folga do obstáculo, retirar a componente da velocidade contra a normal e continuar o restante do percurso. Limitar iterações por passo. Resolver sobreposições iniciais de forma determinística.
4. Confirmar piso, teto e faces laterais. Corrigir pequenas diferenças de calçada somente quando houver apoio e espaço acima. Durante o salto ascendente, suspender a correção para baixo. Uma transição acrobática também verifica todo o caminho e o volume de destino.
5. Publicar a pose e disparar eventos de transição uma única vez. Ao tocar o chão, zerar a componente vertical.

## Transições e controle

| Situação | Entrada e comportamento esperado | Condição de saída |
| --- | --- | --- |
| Corrida e salto | Acelerar na direção desejada. Manter o salto durante a queda ativa o planeio elétrico depois de uma espera curta. | Soltar encerra o planeio. Pousar restaura as ações aéreas. |
| Parede | Com intenção contra uma face escalável, projetar a entrada no plano da parede. O comando para dentro sobe, o lateral percorre a fachada. Reter a face por uma tolerância curta nas juntas. | Saltar afasta da face. Direção oposta solta. No alto, só transpor com espaço para o corpo inteiro. |
| Poste | Aproximar com intenção de subir, fixar o corpo na superfície lateral e avançar até o ponto de conexão. | Saltar, afastar ou alcançar o topo. Na conexão, escolher a linha pela direção. |
| Fio | Ao passar perto dos pés em descida ou ao sair de uma conexão, verificar distância real à curva e caminho livre. Projetar a intenção na tangente, com zona morta para parar, marcha analógica e deslizamento rápido. | Saltar preserva embalo. Em cruzamentos, escolher a saída alinhada ao comando. Sem saída, manter um apoio válido ou sair com a velocidade atual. |
| Impulso | Usar a direção desejada ou a frente de referência se estiver parado. Limitar duração e repetição no ar. | Termina por tempo ou bloqueio frontal. O caminho não atravessa volumes finos. |
| Impacto aéreo | Suspender vínculos, acelerar para baixo e bloquear recaptura e planeio. | O primeiro piso gera um impacto único. A água ou o reaparecimento cancelam a ação. |

No fio, o avanço de t usa o comprimento da derivada no meio do passo para manter a velocidade em metros por segundo. A rede só conecta cruzamentos com distância **tridimensional** inferior a 8 cm. Linhas sobrepostas em planta com alturas distintas continuam independentes. Nos 3,3 m próximos a um nó, uma direção lateral alinhada com outro cabo conduz Íris à junção. Se ela acabou de passar pelo poste, o controlador freia para retornar. O trecho de chegada fica fora da seleção no instante da troca. Na saída da rede para o telhado, o controlador aguarda 160 ms antes de permitir nova captura.

## Ajustes em uso

| Grandeza | Valor |
| --- | --- |
| Cilindro vertical de Íris | 32 cm de raio e 1,78 m de altura |
| Velocidade normal e acelerada | 6,5 e 10,8 m/s no chão, 5,5 e 8 m/s na fachada, 8 e 17,5 m/s no cabo |
| Salto | 10,7 m/s para cima, gravidade de 26 m/s², tolerâncias de 110 ms depois da borda e 135 ms antes do pouso |
| Planeio | Limite de 2,65 m/s de queda e até 14 m/s horizontais |
| Calçada e transposição | Passo automático de até 30 cm. Transpor a partir de 1,12 m da borda, em 310 ms |
| Esquiva | 4 m em 160 ms, 420 ms de intervalo e uma carga aérea |
| Impacto no solo | 30 m/s para baixo, evento `slam` apenas no contato |

## Validação

Executar `tsx --test tests/motion*.test.ts` com o executável instalado no projeto. Os 24 casos passaram na planta inicial. A travessia mantendo a direção norte parte da gráfica, entra no cabo no passo 111 e passa pelos dois primeiros postes nos passos 166 e 767. Com corrida, os mesmos eventos ocorrem nos passos 73, 103 e 378. A bateria cobre desvios laterais de 8% na entrada, o retorno à gráfica, os 120 cabos nos dois sentidos e as 256 aproximações aos 64 postes da planta. A sequência de comandos indexada por passo reproduziu a mesma trajetória agrupando o trabalho em quadros de 30, 60 e 144 Hz.

Medição local isolada em Node 26.12.1, com a planta inicial e corrida para o norte desde a gráfica. Após 100 lotes de aquecimento, 200 lotes de 1.024 passos custaram 0,658 ms de mediana por lote e 1,094 ms no percentil 95. Esta medição exclui renderização, combate, câmera e coleta de entrada. Os volumes são estáticos. A câmera usa margem cilíndrica conservadora nas quinas de teto. O integrador decide o resgate ao cair na água.

## Provas completas em Porto Âmbar

Executar `tsx --test tests/routes.test.ts` para reproduzir os onze testes de integração. Cada prova começa na posição fornecida por `Activities.start`. A partir daí, apenas os comandos de teclado ou de um controle simulado conduzem a personagem. A prova usa o mapa real, a câmera de seguimento, a colisão e o registro de recordes. A mira assistida e a trava de alvo ficam desligadas. A captura normal dos fios continua ativa. A câmera começa apontando para o norte e o jogador não gira a vista manualmente.

| Prova | Tempo aproximado | Sequência de comandos |
| --- | ---: | --- |
| Reta da Maré | 12,12 s | Manter Shift + W até o sexto arco. |
| Circuito do Porto | 23,57 s | Manter Shift. Usar W até o arco 2, D até o 4, W até o 6, A até o 8 e S até o 11. |
| Circuito com reação de 242 ms em cada curva | 25,49 s | Mesma sequência, mudando de tecla 29 passos após cada arco indicado. |
| Circuito sem correr | 51,13 s | Mesma sequência, soltando Shift desde o início. |
| Voo do Farol | 10,91 s | Correr pela laje, saltar no cabo diagonal, saltar novamente e planar até a base. |
| Voo do Farol com controle virtual | 10,79 s | Chegar ao cabo transversal sem pular, seguir à direita e planar do segundo arco para a torre. |
| Voo do Farol sem correr | 17,97 s | Descer à rua, escalar a primeira cobertura e saltar do ramal diagonal para a base. |

### Voo do Farol com teclado

Os tempos a seguir contam desde o primeiro comando. O relógio da prova começa um pouco depois, quando a personagem percorre os primeiros 16 cm.

1. Manter Shift + W durante toda a prova. A corrida desde o mirante permite cair na primeira cobertura. Em velocidade baixa, uma queda curta pode terminar na rua. Nesse caso, continuar avançando para subir a fachada.
2. No centro da laje, cerca de 3,70 s depois da partida, acrescentar D para correr na diagonal. O primeiro arco já terá sido registrado cerca de 0,35 s antes.
3. Aos 4,80 s, tocar Espaço por cerca de 0,20 s. Íris salta até o ramal e passa pelo poste. Na mesma trajetória, os saltos iniciados em todos os passos de 538 a 595 pousaram direto no cabo. Essa janela de cerca de 0,48 s depende da direção de aproximação. A bateria repete nove amostras entre 4,50 e 4,90 s.
4. Aos 5,80 s, segurar Espaço para saltar e planar. Aos 7,50 s, soltar D e Espaço juntos. Manter Shift + W para alcançar a borda da base e subir a torre. Soltar D muito tarde pode levar a personagem para a direita do farol. Se necessário, corrigir o rumo mirando o centro da fachada.

O teste confirmou o mesmo percurso com a câmera a 30, 60 e 120 Hz. A chegada é registrada no fim da transposição. Após completar a animação, os pés ficam no piso a 21 m.

Também é possível fazer todo o Voo do Farol sem correr. Manter W permite descer à rua e escalar a primeira cobertura em linha reta. O primeiro arco é validado em 7,42 s. Acrescentar D aos 8,10 s, segurar Espaço aos 10,80 s já no ramal, soltar D aos 14 s e soltar Espaço aos 14,30 s. Continuar com W até o topo.

### Controle analógico e cruzamentos

Na rota alternativa do farol, ativar a corrida com L3 e avançar até chegar ao cabo transversal além da primeira cobertura. Virar à direita, manter essa direção até passar pelo segundo arco e saltar em diagonal para a frente e à direita. Segurar o salto durante cerca de 2,17 s e terminar com o analógico para a frente. A simulação considera 250 ms de reação ao chegar ao cabo e ao passar pelo arco.

Com inclinação de 22% para a frente, o teste mediu cerca de 0,54 m/s no piso e 0,66 m/s no fio sem corrida. Após a frenagem, oscilações dentro da zona morta de 15% mantiveram a posição inalterada durante três segundos em cada superfície. Os valores são de um controle virtual. A precisão e o desgaste de um dispositivo físico podem variar.

No Circuito, mudar de direção assim que o arco acende permite pegar a saída mesmo andando. Se a mudança acontecer tarde demais, soltar a direção, voltar ao poste e escolher a saída desejada. A 17,5 m/s, uma demora de 300 ms após o arco já pode levar Íris além do alcance da correção.

## Riscos e testes de aceitação

- **Entrada perdida ou repetida.** Reproduzir a mesma sequência cronometrada a 30, 60 e 144 quadros por segundo. Conferir posição, número de saltos e número de impactos. Incluir um toque inteiro entre dois passos.
- **Atravessar superfícies.** Contra muros finos e lajes, testar avanço diagonal, impulso, subida sob um teto, queda rápida e impacto. Verificar também quinas simultâneas e deslocamento tangente.
- **Agarre involuntário.** Passar paralelamente a paredes e postes, pular para longe e planar abaixo de um fio. Testar um salto logo antes do pouso e outro logo depois de perder apoio.
- **Transposição bloqueada.** Comparar uma borda livre, uma sob marquise e uma com volume recuado. Evitar empurrar a personagem para dentro de uma caixa ao concluir ou cancelar a subida.
- **Linhas concorrentes.** Percorrer nos dois sentidos, parar na flecha, inverter, saltar, trocar numa bifurcação, passar sob um viaduto e atravessar um cruzamento de alturas diferentes. Medir a variação de velocidade em cada trecho.
- **Câmera e inimigos.** Verificar raios paralelos às faces, origem interna, linha de visão bloqueada, câmera com margem, caminhada em calçadas, vãos sobre água e piso de telhado acima de um abrigo.
- **Recuperação.** Interromper cada modo com um deslocamento externo ou reaparecimento. A primeira pose deve estar livre de contatos e comandos antigos.
