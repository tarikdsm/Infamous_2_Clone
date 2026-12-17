# Linha Viva

## Recorte jogável

O primeiro distrito de testes é Porto Âmbar, uma ilha de fachadas coloridas, redes de energia e estaleiros em uma baía tropical. A chuva passou e o fim de tarde acende as janelas. Íris é uma eletricista urbana adulta que usa seus condutores de pulso para atravessar a rede. O jogo começa no telhado de uma gráfica. O jogador pode seguir uma prova de travessia, enfrentar máquinas de treinamento ou explorar sem cronômetro. A história fica para uma etapa posterior.

Criar uma obra original. O nome do repositório é uma referência de projeto. Geometria, personagens, materiais, interface, música e identidade visual devem ser próprios ou ter licença verificável para redistribuição em repositório público. O navegador roda o jogo localmente, sem conta, telemetria ou chamadas pagas.

## Direção de arte

- A silhueta de Íris vem do capuz de açafrão, dos braços protegidos, da faixa ao vento e de um anel vazado cortado por um raio. Tecido fosco e metal usado contrastam com as descargas ciano.
- Cidade densa em escala humana, com rotas livres de leitura imediata. As fachadas usam tons de cal, barro e azul-petróleo. Sol baixo lateral, névoa atmosférica, nuvens iluminadas, profundidade em camadas, sombras de contato e luz ambiente fria. A vista da gráfica precisa continuar convidativa durante o jogo.
- Identidade da interface inspirada em placas portuárias e serigrafia. Tipografia condensada, linhas técnicas, branco quente, detalhes açafrão, sinais elétricos em ciano. Reservar o centro da tela à ação. Menus em português brasileiro com suporte a mouse, teclado e controle.

## Jogabilidade e aceitação

1. Iniciar no navegador, personalizar a paleta da roupa e entrar em poucos comandos. A posição inicial precisa ser segura mesmo se o jogador permanecer parado. O primeiro percurso é descoberto olhando à frente.
2. Andar, correr, virar, saltar, esquivar no chão ou no ar, planar, escalar paredes e postes, atingir a borda e subir no telhado. Parar, inverter e trocar de direção nos fios. Aderência intuitiva, soltura voluntária e controle da câmera em todo o percurso.
3. Usar mira sobre o ombro, descarga à distância, golpes em sequência, onda de choque e ataque de queda contra oponentes que revidam. Manter claras as fontes de energia e dano. Garantir que paredes bloqueiem disparos.
4. Ver o mapa, localizar alvos e praticar cada sistema sem precisar progredir na história. Permitir recomeçar provas, recuperar-se de quedas e reiniciar confrontos. Salvar preferências e recordes locais.
5. Tratar teclado e mouse, controles analógicos, ações nos gatilhos, troca de dispositivo a quente, pausa, foco da janela e desconexão. Verificar o mapeamento padrão de controles modernos incluindo DualSense. Distinguir validação simulada de teste físico.
6. Medir tempo de quadro, custo de renderização, chamadas, triângulos, tempo para entrar e tamanho do pacote. Mirar 60 quadros por segundo em 1080p na GPU dedicada de referência. Opções gráficas e resolução adaptável para hardware diferente. Não condicionar a jogabilidade à taxa de quadros.

## Integração revisada

Usar Three.js com WebGL 2, TypeScript estrito e Vite. A simulação avança a 120 Hz. Positivo Y é para cima. Norte aponta para −Z. O ponto de origem do personagem fica no centro dos pés. As caixas que formam a terra acabam na costa, permitindo quedas reais. Uma queda na baía inicia o surfe elétrico. A personagem pode voltar à cidade escalando o cais ou atravessar a água até o porto. Os cabos são parábolas compartilhadas entre geometria e movimento.

O mundo fornece dados imutáveis para colisão, radar e pontos de interesse. O controlador produz eventos de movimento. A animação lê esse estado, sem movimentar a raiz do corpo. Os efeitos recebem a posição final das mãos. A câmera calcula intenção antes do passo e resolve a obstrução antes de desenhar. A interface nunca aplica um segundo movimento enquanto o jogo está pausado.

Os três projetos específicos estão em [cidade](cidade.md), [movimentação](movimento.md) e [personagem](heroina.md). A integração seguiu o [plano de entrega](superpowers/plans/2026-12-17-linha-viva.md). A prioridade da [revisão de exploração](superpowers/plans/2026-12-17-exploracao.md) é a liberdade de movimento.
