# Porto Âmbar

## Proposta de integração

Esta primeira versão descreve o plano do ambiente de LINHA VIVA. As coordenadas e os orçamentos são propostas para revisão. As medições virão com a cena em execução.

### Primeiros segundos

O jogador começa na cobertura de uma antiga gráfica. À frente há uma faixa de tinta gasta no piso que termina no primeiro cabo. O vão aberto no parapeito, a travessa turquesa e os isoladores claros indicam por onde sair. À direita, a avenida desce visualmente até o porto. À esquerda, um largo com árvores baixas abre a perspectiva sobre o mercado e a torre do relógio. Guindastes enquadram a entrada da baía. A linha do horizonte permanece visível acima dos telhados.

| Referência | Posição proposta em metros | Condição para jogar |
| --- | --- | --- |
| Pés no início | (−8, 10, 54) | Olhar para −Z, manter seis metros livres atrás para a câmera |
| Gráfica | X de −31 a −6,5 e Z de 48 a 72 | Piso a 10 m, faixa inicial sem caixas ou platibanda |
| Saída da cobertura | (−8, 10, 48) | Início de um ramal curto, alcançável a pé |
| Primeiro poste | (−5,5, 10, 45,5) | Bifurcação contínua para o largo e a via transversal |
| Próximo poste ao norte | (−5,5, 10, 5,5) | Cabo de 40 m, flecha de cerca de 1 m no meio do vão |
| Largo do Mercado | (−20, 0, 20) | Arena térrea com faixa central livre de 20 × 20 m |
| Avenida da Maré | X = 0 | Corredor de visão no sentido norte e sul |
| Entrada da baía | Z próximo de −160 | Vista livre para o mar e o terminal distante |

Validar a curva do ramal inicial com quem implementa a locomoção. Se a troca de direção no primeiro poste tirar o controle da pessoa, convém antecipar o alinhamento da saída com o eixo do cabo.

### Dados compartilhados

- Uma única geração determinística entrega o grupo visual, o conjunto de volumes, os trilhos e os pontos de interesse. A semente fixa torna falhas reproduzíveis. Posição global em metros, +Y para cima, origem no nível da avenida, −Z para o norte. Todas as alturas de apoio descrevem o ponto dos pés.
- O integrador controla câmera, neblina, sol, céu, sombras globais, exposição e tempo. O ambiente recebe o tempo de jogo e a posição da câmera para animar água e filtrar detalhes. Ao descartar o mapa, libera apenas os recursos próprios.
- Volumes sólidos são caixas alinhadas aos eixos com identificador estável, limites mínimos e máximos e categoria. Paredes externas de edifícios suportam escalada. A mesma caixa serve para movimento, testes de câmera, oclusão de disparos e desenho do minimapa. A superfície de apoio coincide com a face superior.
- Terreno plano em Y = 0 em toda a área jogável. Espelhos de água fora do limite seco ficam abaixo de −2 m. Se o movimento pressupõe chão infinito, o limite precisa ser uma faixa seca com contenção física antes da água. Se o jogo permite cair no mar, o integrador precisa receber o retângulo da terra e a altura de resgate. Evitar chão invisível sobre a baía.
- Evitar colisores individuais para reboco, janelas, venezianas, cabos visuais e pisos. Recuos e caixas d’água grandes podem usar outro volume se houver espaço para pousar e para contornar. Em paredes escaláveis, limitar a profundidade de adornos a cerca de 15 cm, com faixas verticais contínuas. Não esconder a borda física da laje atrás de grades sem colisão.
- Veículos, contêineres e bancas que afetem combate precisam de volume próprio. Objetos mais estreitos que um personagem ficam fora dos corredores centrais de luta e da aproximação de escalada. No topo de um poste, o eixo dos pés deve permanecer livre.
- Os pontos de interesse incluem nome curto para interface, posição e raio. Pontos de combate e de reaparecimento são coordenadas seguras, verificadas contra a superfície e volumes acima. O movimento pode indexar os dados por célula sem percorrer a cena gráfica.

### Rede de travessia

Cada trecho contém identificador, duas extremidades globais A e B e flecha positiva em metros. O parâmetro t vai de 0 a 1. X e Z usam interpolação linear. A altura segue a expressão abaixo.

    y(t) = (1 − t) Ay + t By − 4 flecha t (1 − t)

A tangente vem da derivada dessa mesma curva. Um segmento visual com amostras a cada 2,5 m acompanha o contato dos pés. O cabo principal escuro deve continuar distinguível contra o céu e receber marcas claras nos conectores. Somente o trajeto utilizável recebe isoladores com tinta ciano e faixas de advertência. Cablagem decorativa fica rente às fachadas.

Cada cruzamento compartilha um nó exato entre os segmentos. Os eixos dos fios ficam em calçadas, deslocados 5,5 m para um lado da rua. Dessa forma uma ligação contínua atravessa cada quadra sem saltos entre postes duplos. A malha principal usa vãos de 40 m. Ramais conectam coberturas em alturas próximas. Uma mudança de altura gradual em várias quadras cria uma rota elevada no distrito dos escritórios. Nos cruzamentos, escolher pelo sentido horizontal de avanço e pela intenção da pessoa. Excluir o trecho anterior durante a passagem automática. Não permitir uma volta de 180° por acidente.

Os postes terminam abaixo do nível de contato. Travessas e luminárias ficam deslocadas lateralmente. Se houver colisão do fuste, encerrar a caixa alguns centímetros abaixo do ponto de apoio e desativar a escalada genérica de fachada nele. O apoio sobre o fio tem prioridade no nó. Cada ponta sem continuação precisa desembocar em piso seguro. Não colocar o poste no interior de uma varanda ou atrás de uma árvore. A meta é uma malha conectada, com pelo menos dois percursos circulares, uma linha longa de treino e ramais curtos para voltar aos telhados.

## Composição da ilha

A proposta usa oito por oito quadras de 40 m, com fachadas e pátios entre os alinhamentos de ruas. A área de teste mede aproximadamente 320 × 320 m. Onde a malha termina, uma faixa de cais separa o jogo da paisagem distante. As áreas abertas têm função de combate, treino ou orientação.

| Lugar | Silhueta e material | Uso |
| --- | --- | --- |
| Centro e Largo do Mercado | Casario com cimalhas, venezianas, azulejo, toldos, marquise e mercado de ferro pintado | Início, combate no piso e saltos curtos |
| Oeste, Morro das Antenas | Escalonamento de lajes, reservatórios, varais e torre de radiodifusão | Alternância de paredes baixas e altas com fugas laterais |
| Leste, Canal dos Estaleiros | Tijolo escuro, vigas com pintura de segurança, galpões e guindastes | Vãos longos, cobertura tática e alvos no alto |
| Norte, Ponta do Farol | Cais claro, baliza, hotéis modernistas e palmeiras em pequenos grupos | Horizonte aberto e corrida ao longo da orla |
| Sul, Estação da Luz | Subestação, edifícios altos de brises verticais e passarelas técnicas | Escalada longa e volta à primeira cobertura |

As fachadas ganham ritmo próprio por largura e altura dos módulos. O térreo precisa mostrar entradas, vitrines, números e letreiros que façam sentido para o lugar. Exemplos de nomes originais incluem Gráfica Estrela, Mercado da Maré e Oficina Dois Irmãos. Os andares superiores alternam persianas abertas e fechadas, janelas escuras, reflexos e pequenas áreas acesas. Cada cobertura deve ser reconhecível de cima. Reservatórios, impermeabilização envelhecida, tampas de acesso, coletores e pinturas no piso deixam uma borda de jogo livre.

A avenida tem faixas de pedestres, demarcação viária, drenagem, ônibus e manchas de asfalto úmido. A vegetação dá escala por contraste com as construções. As copas não dominam os trajetos de câmera. A água recebe ondulação de baixa amplitude, espelhos alongados de luz e espuma junto ao cais. O fundo usa planos sucessivos de morros, navios, edifícios portuários e guindastes com saturação reduzida. A direção do brilho da água acompanha a luz definida pelo integrador.

## Custo de renderização e riscos

Objetivos preliminares para a parcela da cidade em 1080p. Medir em conjunto com sombras, efeitos e personagens antes de definir qualidade final.

| Métrica | Meta inicial | Controle |
| --- | --- | --- |
| Chamadas de desenho da cidade no passe de cor | 70 a 130 na vista inicial, até 180 no mirante | Combinar superfícies por região e material, limitar transparências |
| Triângulos visíveis da cidade | 180 a 320 mil na rua, até 450 mil no mirante | Geometria simplificada no fundo e remoção de detalhes pequenos com distância |
| Passe de sombras | Até 35 chamadas adicionais em uma área local | Somente volumes dominantes e copas próximas projetam sombra |
| Texturas próprias | Até 48 MiB estimados com níveis de detalhe | Atlas de fachadas e placas, pequenas texturas reutilizadas e cor de vértice |
| CPU da cidade durante o jogo | Menos de 1 ms por quadro, sem alocação recorrente | Geometria estática, atualização de uniformes e poucos grupos por região |
| Taxa de quadros do jogo | Alvo de 60 em equipamento compatível, referência de 16,7 ms por quadro | Comparar a vista inicial, a rua mais densa, o mirante e uma corrida nos fios |

Preparar regiões de aproximadamente 80 m. Manter as massas principais visíveis com detalhes de fachada no atlas. Separar os adornos e a mobília de curta distância. Usar histerese entre entrada e saída de detalhes para evitar cintilação. Não remover cabos de jogo, sinais de rota ou volumes com colisão ao trocar o nível de detalhe. Geometria combinada mantém o descarte por região. Materiais opacos com cor por vértice e sombreamento de contato dão prioridade às sombras de quinas, bases, marquises e janelas.

- **Risco de repetição.** Analisar quatro fachadas em sequência e a vista aérea de cada bairro. Variar o recuo, a proporção de vãos, o acabamento do topo e o uso do térreo. Usar marcos de orientação legíveis em silhueta.
- **Risco de colisão incoerente.** Gerar caixa e volume gráfico do mesmo descritor. Conferir beirais, caminhos de salto, quinas internas, limites da ilha e área livre sob a câmera.
- **Risco de perda de leitura.** Manter ciano restrito aos percursos interativos. Conferir a cena contra o céu, com neblina e com o tratamento de cor final. Evitar que janelas claras e letreiros dominem o personagem.
- **Risco de custo excessivo.** Medir passes de cor e sombra separadamente. Evitar reflexo planar com nova renderização da cidade. Preferir brilho direcional aproximado no asfalto e na água. Impedir que a montagem crie um objeto independente para cada janela.
- **Risco de falhas nos nós.** Testar entrada pelos quatro sentidos, mudança de direção, salto no último instante e retorno contra a inclinação. Medir a folga entre o personagem e cada volume ao longo da curva.

## Sequência após a aprovação do contrato

1. Gerar a planta e os dados de apoio, verificar caminhos do início até o porto, colisões e conexões antes da decoração.
2. Montar o conjunto da gráfica, largo, avenida, fachada oposta, água e linha do horizonte. Revisar o primeiro enquadramento com a câmera real do jogo.
3. Expandir os distritos e suas famílias de edifícios. Acrescentar térreos, veículos, vegetação e detalhes de cobertura. Conferir escalada e leitura dos fios com o personagem em movimento.
4. Testar conectividade, apoios de pés e folga de cabeça, registrar métricas de renderização e ajustar densidade. Documentar os resultados observados e eventuais limitações.

### Autoria

O plano prevê geometria, padrões, placas e materiais procedurais originais para LINHA VIVA. Nenhum recurso externo foi incorporado nesta fase. Qualquer inclusão posterior de um recurso CC0 exigirá registro de autor, origem e licença nesta página.
