# Íris • LINHA VIVA

## Leitura da personagem

Íris é uma mensageira eletricista adulta de Porto Âmbar. A câmera habitual mostra a personagem de costas, por isso o capuz de açafrão, o símbolo da jaqueta e as mãos precisam continuar identificáveis quando a personagem ocupa só 150 px de altura. A silhueta deve ser assimétrica mesmo em sombra. A gola alta enrola na nuca, uma ponta curta de tecido laranja sai à esquerda e o antebraço direito leva um condutor maior.

As proporções partem de uma adulta atlética de aproximadamente 1,76 m com botas e capuz. O tecido principal é carvão, com painéis âmbar e reforços escuros. O raio que atravessa um anel aberto fica entre as escápulas, abaixo da borda do capuz. A faixa evita o centro das costas. O rosto de pele morena tem sobrancelhas e olhos definidos, nariz com volume, tranças curtas nas têmporas e uma meia máscara de trabalho. Ciano emissivo fica reservado aos elementos elétricos. A luz dourada do cenário deve preservar os tons médios da pele e o contraste do desenho.

## Estratégia de construção

Produzir geometria e movimentos autorais. Construir a malha uma vez, em coordenadas locais, por seções elípticas assimétricas e curvas suavizadas com controle de volume. Esculpir as silhuetas do capuz, ombros, cintura, joelhos, panturrilhas, biqueiras e punhos em vistas de frente, perfil e costas. Usar superfícies orgânicas contínuas para a roupa, com mistura de pesos no cotovelo e no joelho. Reservar as peças rígidas para fivelas, solado, condutores e placas. Vincular costuras, bolsos, cabelo, emblema e tiras ao segmento correspondente. Agrupar por material quando isso reduzir chamadas de desenho sem prejudicar a movimentação.

Uma geração síncrona em Three.js facilita a inspeção de proporções no próprio enquadramento de jogo e a edição de paleta. A alternativa de pré-processar em Blender é útil se forem necessárias correções de malha ou de normais impossíveis de inspecionar dessa forma. O contrato externo independe do processo de construção. Não há necessidade de modelos, animações ou texturas de terceiros.

## Proposta de integração

O ponto de entrada sugerido é `createHero()` de `src/hero/index.ts`. O retorno contém os itens abaixo. Nomes e estados dependem da revisão da integração.

| Membro | Uso |
| --- | --- |
| `root` | Grupo Three.js transformado pelo controle. Origem no piso sob a personagem, Y positivo para cima, −Z à frente, escala 1 em metros. |
| `sockets` | Objetos de referência `leftHand`, `rightHand`, `leftFoot`, `rightFoot`, `chest` e `head`. Mãos no centro das palmas e pés na sola. Lados anatômicos. |
| `update(dt, pose)` | Aplicar a pose após atualizar posição e rotação do grupo. Tempo em segundos. O controle pode consultar `getWorldPosition()` dos pontos de referência em seguida. |
| `setPalette(id)` | Alterar tecido, acabamentos e detalhes sem recriar geometria nem reiniciar o movimento. |
| `dispose()` | Liberar materiais, geometrias e demais recursos próprios ao desmontar a personagem. |

O controle detém a colisão, a trajetória, o contato com piso e paredes, os temporizadores de ações e a aplicação de dano. A animação move a pelve e o esqueleto dentro do grupo. O deslocamento do grupo pertence exclusivamente ao controle.

| Entrada sugerida na pose | Convenção |
| --- | --- |
| `mode` | `ground`, `air`, `glide`, `wire`, `climb`, `mantle` ou `down`. Velocidade vertical separa salto e queda. |
| `velocity` | Vetor de velocidade em coordenadas de mundo, m/s. Projetar nos eixos locais para corrida, recuo e deslocamento lateral. |
| `aim` | Direção de mira em coordenadas de mundo, opcional. Com mira ativa, orientar tronco, olhar e braço condutor. |
| `action` e `progress` | Ação opcional e progresso de 0 a 1 sincronizados pelo jogo. Prever disparo, golpe, aterrissagem, reação e subida da borda. |
| `side` | Lado anatômico opcional da ação, para alternância de golpes e definição da mão que produz o arco. |
| `charge` | Fração elétrica de 0 a 1 usada na emissão dos elementos condutores. |
| `support` | Direção opcional do fio ou normal exterior da parede, em coordenadas de mundo, caso o controlador disponha desse dado. |

Para sincronizar efeitos, definir antes da implementação o instante de contato no golpe e a mão de cada disparo. Durante o impacto, priorizar a precisão da pose em relação à suavização da transição. A origem visual de cada arco vem da mão já animada.

## Direção de movimento

- **Repouso e corrida.** Respiração, transferência discreta de peso, rotação contrária de ombros e quadris, impulsão do pé de trás e aterrissagem com o joelho flexionado. Integrar a fase pelo deslocamento no chão e ajustar o comprimento da passada. Limitar a cadência nas velocidades altas.
- **Salto, queda e flutuação.** Separar as pernas na impulsão, recolher os joelhos no ápice e estender para a aterrissagem. Na flutuação, deslocar o peso para a frente e levar as palmas para baixo e para trás.
- **Fio.** Apoiar cada pé no eixo estreito, baixar a pelve, abrir os braços para equilibrar e acompanhar a inclinação da linha. Diferenciar a silhueta de flutuação.
- **Escalada e borda.** Alternar mão e pé opostos, manter joelhos afastados e respeitar a distância até a fachada. Na borda, plantar as mãos, puxar o peito e colocar o joelho acima do parapeito.
- **Combate.** Somar mira ao movimento das pernas. Fazer a antecipação começar no quadril, projetar o ombro e estender o antebraço no contato. Recolher a mão antes de voltar à guarda. Preservar a legibilidade do lado que golpeia.
- **Movimento secundário.** Usar inércia amortecida no tecido e cabelo, com limites de comprimento e de curvatura. Tratar pausa, reinício, teleporte e quadros demorados para evitar impulsos artificiais.

## Critérios de revisão

1. Comparar frente, perfil, costas e três quartos na luz do cenário e em fundo neutro. Verificar leitura do rosto, capuz, símbolo e manoplas a 150 e 350 px de altura.
2. Examinar os extremos de cada ação e as transições a 30, 60 e 120 quadros por segundo. Procurar interseções, pés que escorregam ou atravessam o chão, braços que atravessam o tronco e intervalos visíveis nas juntas.
3. Conferir a trajetória das mãos em relação ao alvo e a posição de cada ponto de referência com o grupo transladado e girado. Testar mira alta e baixa, corrida lateral, troca de sentido, subida e pausa.
4. Medir triângulos, chamadas de desenho e custo de atualização no jogo completo. Reaproveitar vetores temporários, materiais e geometria. Não adicionar luzes ou pós-processamento à personagem. O cenário e os efeitos são responsabilidade da integração.
5. Verificar todas as paletas na iluminação final, inclusive sombras fortes. Conferir criação e descarte repetidos e registrar a procedência dos recursos efetivamente utilizados.
