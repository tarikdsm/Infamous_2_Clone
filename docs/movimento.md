# Locomoção de Íris

Plano de integração para LINHA VIVA. Os valores de ajuste abaixo são hipóteses para o primeiro teste jogável.

## Referencial e simulação

- Uma unidade vale um metro. O eixo Y aponta para cima. A posição do corpo representa o centro dos pés. O vetor horizontal inicial é (0, 0, −1).
- O jogo acumula tempo e avança em passos de 1/120 s. Ao retomar uma aba oculta, descarta o intervalo em que o jogo ficou suspenso. A câmera e o modelo podem interpolar as duas últimas poses. A simulação usa apenas a pose atual.
- A entrada entrega o movimento já orientado pela câmera, com intensidade de 0 a 1, e uma direção horizontal de referência para ações em repouso. O jogo retém toques até o primeiro passo que os consumir. Os passos seguintes recebem somente os botões mantidos. A tolerância temporal para pular pertence ao controlador.
- O estado público expõe pés, velocidade em m/s, frente, modo e dados de contato. O controlador produz eventos pontuais para salto, impulso, aterrissagem e impacto no solo. O jogo resolve efeitos, consumo de recursos, dano e reaparecimento. Reposicionar limpa vínculos, tempos pendentes e pose anterior.

## Superfícies e consultas

A cidade fornece caixas alinhadas aos eixos, postes verticais e fios com identificadores estáveis. O modelo visual e a colisão compartilham os extremos, a altura e a flecha de cada fio. Para uma flecha positiva em metros, o ponto de parâmetro t interpola os extremos e reduz Y em 4 × flecha × t × (1 − t). O parâmetro vai de 0 a 1. A tangente vem da derivada da mesma curva.

Uma grade no plano XZ indexa os volumes estáticos e os segmentos de linha. Toda consulta deduplica candidatos e verifica a geometria em 3D. Sólidos dinâmicos, se presentes, precisam atualizar seus limites separadamente. A ordem de registro desempata contatos equivalentes. O solo pode ser formado por várias caixas, deixando passagens reais para a água.

| Consulta | Resultado e uso |
| --- | --- |
| Raio de origem, direção e alcance em metros | Primeiro bloqueio, distância, ponto, normal e identificador. Serve para visibilidade e mira. |
| Raio com margem | Distância livre para o centro da câmera, incluindo sua folga nas quinas. Uma origem no interior de um bloqueio retorna distância zero. |
| Apoio abaixo de XZ com teto de busca | Maior altura válida sob os pés e identificador, ou ausência de apoio. Serve para quedas, spawns e sombras. |
| Espaço livre para o corpo | Valida uma posição com raio e altura, incluindo a folga até o teto. |
| Deslocamento com colisão | Resolve o caminho do corpo e os contatos. Inimigos podem reutilizar esta operação sem acessar os estados acrobáticos. |

Os fios são guias de movimento. Não bloqueiam disparos nem a câmera. Os postes precisam de um ponto de chegada compartilhado com os fios. Qualquer diferença entre o topo físico e o ponto de conexão deve ser conhecida pelo controlador.

## Resolução do movimento

1. Atualizar temporizadores e avaliar toques. Priorizar o impacto aéreo e o impulso sobre a captura automática. Ao saltar, impedir a recaptura imediata do apoio abandonado.
2. Aplicar aceleração, frenagem e gravidade de acordo com a superfície ativa. Preservar a intensidade do analógico e parte do embalo aéreo. Em terra, aceitar um salto cerca de 100 ms após sair da borda e guardar o comando por cerca de 130 ms antes de pousar.
3. Buscar o primeiro contato ao longo de todo o deslocamento com o volume do corpo. Avançar até uma pequena folga do obstáculo, retirar a componente da velocidade contra a normal e continuar o restante do percurso. Limitar iterações por passo. Resolver sobreposições iniciais de forma determinística.
4. Confirmar piso, teto e faces laterais. Corrigir pequenas diferenças de calçada somente quando houver apoio e espaço acima. Durante o salto ascendente, suspender a correção para baixo. Uma transição acrobática também verifica todo o caminho e o volume de destino.
5. Publicar pose e disparar eventos de transição uma única vez. Medir a velocidade de aterrissagem antes de zerar a componente vertical.

## Transições e controle

| Situação | Entrada e comportamento esperado | Condição de saída |
| --- | --- | --- |
| Corrida e salto | Acelerar na direção desejada. Manter o salto durante a queda ativa o planeio elétrico depois de uma espera curta. | Soltar encerra o planeio. Pousar restaura as ações aéreas. |
| Parede | Com intenção contra uma face escalável, projetar a entrada no plano da parede. O comando para dentro sobe, o lateral percorre a fachada. Reter a face por uma tolerância curta nas juntas. | Saltar afasta da face. Direção oposta solta. No alto, só transpor com espaço para o corpo inteiro. |
| Poste | Aproximar com intenção de subir, fixar o corpo na superfície lateral e avançar até o ponto de conexão. | Saltar, afastar ou alcançar o topo. Na conexão, escolher a linha pela direção. |
| Fio | Ao passar perto dos pés em descida ou ao sair de uma conexão, verificar distância real à curva e caminho livre. Projetar a intenção na tangente, com zona morta para parar, marcha analógica e deslizamento rápido. | Saltar preserva embalo. Em cruzamentos, escolher a saída alinhada ao comando. Sem saída, manter um apoio válido ou sair com a velocidade atual. |
| Impulso | Usar a direção desejada ou a frente de referência se estiver parado. Limitar duração e repetição no ar. | Termina por tempo ou bloqueio frontal. O caminho não atravessa volumes finos. |
| Impacto aéreo | Suspender vínculos, acelerar para baixo e bloquear recaptura e planeio. | O primeiro piso gera um impacto único. A água ou o reaparecimento cancelam a ação. |

No fio, ajustar o avanço de t pelo comprimento da derivada para manter a velocidade em metros por segundo mesmo em trechos inclinados. Detectar cruzamentos por proximidade **tridimensional**. Linhas sobrepostas em planta com alturas distintas continuam independentes. Comparar as direções de saída com o comando antes de trocar. Usar uma margem de preferência pela linha atual e travar a troca até sair da área da junção para impedir oscilações.

## Riscos e testes de aceitação

- **Entrada perdida ou repetida.** Reproduzir a mesma sequência cronometrada a 30, 60 e 144 quadros por segundo. Conferir posição, número de saltos e número de impactos. Incluir um toque inteiro entre dois passos.
- **Atravessar superfícies.** Contra muros finos e lajes, testar avanço diagonal, impulso, subida sob um teto, queda rápida e impacto. Verificar também quinas simultâneas e deslocamento tangente.
- **Agarre involuntário.** Passar paralelamente a paredes e postes, pular para longe e planar abaixo de um fio. Testar um salto logo antes do pouso e outro logo depois de perder apoio.
- **Transposição bloqueada.** Comparar uma borda livre, uma sob marquise e uma com volume recuado. Evitar empurrar a personagem para dentro de uma caixa ao concluir ou cancelar a subida.
- **Linhas concorrentes.** Percorrer nos dois sentidos, parar na flecha, inverter, saltar, trocar numa bifurcação, passar sob um viaduto e atravessar um cruzamento de alturas diferentes. Medir a variação de velocidade em cada trecho.
- **Câmera e inimigos.** Verificar raios paralelos às faces, origem interna, linha de visão bloqueada, câmera com margem, caminhada em calçadas, vãos sobre água e piso de telhado acima de um abrigo.
- **Recuperação.** Interromper cada modo com um deslocamento externo ou reaparecimento. A primeira pose deve estar livre de contatos e comandos antigos.
