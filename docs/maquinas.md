# Máquinas do porto

## Direção

Uma família de máquinas de treino com carenagens de cerâmica clara, estrutura de aço azulado e sensores na faixa do vermelho coral. A forma do conjunto antecipa o alcance do ataque, mesmo com a iluminação desligada. Os três modelos usam geometria e animação procedurais originais.

| Unidade | Reconhecimento | Antecipação e ação |
| --- | --- | --- |
| Rastreador | Quadrúpede baixo, ombros dianteiros largos, garras e sensor frontal a 85 cm | Carrega as patas traseiras e projeta o conjunto dianteiro para uma investida. |
| Vespa | Corpo suspenso entre duas turbinas anelares protegidas, mira a 42 cm da raiz de voo | Inclina os rotores e estende o emissor para lançar o dardo. |
| Bastião | Bípede alto, peito blindado, olho a 1,46 m, canhão pesado e braço de apoio | Firma as pernas, alinha o canhão e absorve o recuo nos ombros. |

## Integração

A raiz fica no chão ou no plano inferior de voo, com frente local em −Z. A simulação controla deslocamento, orientação, descida da Vespa e tempo dos ataques. A animação move as peças em torno de articulações. O ponto `muzzle` acompanha a frente do armamento e o pivô `sensor` marca o centro da óptica. O indicador coral abre a lente e intensifica a luz enquanto prepara o golpe. A luz apaga na queda. Um impacto breve ilumina as placas. O avanço das pernas considera a velocidade real do corpo. Cada pé apoia no piso plano e o joelho acompanha a flexão pela cinemática inversa de dois segmentos.

Cada tipo compartilha três geometrias rígidas com pesos por articulação. O esqueleto e as luzes pertencem a cada unidade. Uma única textura de 256 × 256 pixels, gerada no carregamento, acrescenta grão e desgaste à pintura e ao metal. A última chamada a `dispose()` de um tipo libera suas geometrias. A textura é liberada quando sai a última unidade da frota.

## Revisão visual e testes

Executar `node tools/machines/studio.mjs` a partir da raiz do repositório com o Chrome local instalado. O estúdio abre um servidor temporário na porta 5193, renderiza cada máquina em quatro pranchas com iluminação de fim de tarde e salva as imagens em `tools/machines/output/`. O servidor fecha no fim do teste.

| Unidade | Triângulos de cor | Triângulos incluindo uma sombra | Chamadas de cor + sombra |
| --- | ---: | ---: | ---: |
| Rastreador | 10.512 | 20.616 | 3 + 2 |
| Vespa | 7.400 | 14.188 | 3 + 2 |
| Bastião | 10.132 | 19.696 | 3 + 2 |

As medições excluem o piso do estúdio. A bateria de 14 testes em `tests/machines.test.ts` verifica dimensões, origem do disparo, carga luminosa, ataque, queda, reativação, compartilhamento e descarte. Em 300 passos a 120 Hz, o deslocamento longitudinal máximo permitido de um pé entre duas amostras de apoio é 1 mm. A validação de apoio considera as arenas planas. Efeitos de disparo e dano são responsabilidade da integração com o combate.
