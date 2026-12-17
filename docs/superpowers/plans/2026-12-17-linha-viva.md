# Linha Viva • Plano de implementação

**Objetivo.** Criar e testar um jogo de ação urbana em 3D, com uma protagonista original e uma área completa de experimentação no navegador.

**Arquitetura.** Módulos de cidade, física e animação compartilham contratos de dados. Um integrador controla a simulação, a câmera, os confrontos, as provas, a renderização e a interface. Cada parte tem testes próprios e passa por uma revisão conjunta no navegador.

**Tecnologia.** TypeScript, Three.js, WebGL 2, Web Audio, Gamepad API, Vite, Node e Playwright.

**Especificação.** [Projeto](../../projeto.md) e projetos específicos de [ambiente](../../cidade.md), [controle](../../movimento.md) e [animação](../../heroina.md).

## Restrições globais

- Execução autônoma com agentes em paralelo e revisão antes de integrar. Entrega local e em repositório público. Proteger arquivos privados em todos os commits e no pacote.
- Arte original ou redistribuível com licença e fonte documentadas. Não copiar jogos, personagens, trilha, assets ou mapas de terceiros.
- Navegador desktop com aceleração gráfica. Jogabilidade completa por teclado e mouse ou controle. Toda a interface jogável em português brasileiro.
- Uma unidade por metro, Y positivo para cima, −Z ao norte, pé na origem. Passo de simulação de 1/120 s. Medir desempenho sob carga e declarar condições.

## Casos prioritários para revisão

| Risco | Critério de aceitação | Verificação |
| --- | --- | --- |
| Cabos que se cruzam com alturas diferentes | O contato exige proximidade em 3D | Cruzamento simulado, primeiro cabo e caminho inverso |
| Câmera em beco ou parede | Sem atravessar a face nem perder a orientação do controle | Raios com raio de segurança, mudanças de ombro e rotação em quina |
| Botão tocado entre passos ou foco perdido | Uma ação por toque e nenhum comando preso | Testes de bordas, pausa e retomada com dois dispositivos |
| Borda obstruída e água | Transpor somente se houver espaço, deslizar sobre a água e subir no cais | Teste de teto, queda na baía e retorno |
| Jogo em máquina lenta | Movimento estável com ajustes visuais acessíveis | Reproduzir ações com tempos diferentes, medir mediana e percentis |

## Sequência de entrega

### 1. Fundação

- [x] Verificar máquina, aceleração disponível, pastas e identidade do Git. Criar repositório público, configurar proteção de segredos e confirmar que `.env` está ignorado com `git check-ignore .env`.
- [x] Revisar os projetos independentes. Alinhar rede, escala, forma dos volumes, rumo inicial, exposição dos apoios, poses e origem das descargas.
- [x] Criar `src/contracts.ts`, `package.json`, `tsconfig.json` e a entrada de Vite. Verificar `npm ci` e `npm run check`. Desenvolver as partes 2 a 5 em paralelo.

### 2. Porto Âmbar

- [x] Em `src/city/index.ts`, expor `createCity(): City` e `createCityLayout(): CityLayout`. Separar coordenadas de desenho. Em `tests/city.test.ts`, conferir IDs, apoios livres, continuidade e flecha dos fios. Todas as rotas de saída da gráfica devem ter espaço para a cabeça.
- [x] Criar a gráfica, o largo e a primeira avenida. Testar do chão e do topo. Expandir portos, linhas, bairros, telhados e decoração. Aplicar agrupamento por região e variação de detalhe com distância.
- [x] Medir custo por vista, examinar repetição e corrigir materiais e colisores. Conferir equivalência de planta, radar e mundo.

### 3. Física de travessia

- [x] Em `tests/motion.test.ts`, criar caixas de piso, beiral, muro fino, duas linhas a alturas diferentes e uma bifurcação. Verificar corrida, salto com tolerância, queda, esquiva, escalada, mudança de cabo e soltura.
- [x] Em `src/motion/index.ts`, exportar `CollisionWorld` com consultas espaciais e `MotionController` com avanço por passo e eventos de contato. Resolver a trajetória inteira de cada golpe de movimento. Validar colisão da câmera e oclusão de alvos.
- [x] Repetir os testes com a planta real. A primeira travessia precisa aceitar o comando para a frente sem correção de ângulo pelo jogador. Validar parada, inversão, salto, recuperação e ataque de queda.

### 4. Íris

- [x] Expor `createHero(): Hero` em `src/hero/index.ts`. Verificar dimensões, contatos, paletas e descarte em `tests/hero.test.ts`. Rosto, roupa, condutores, cabelo, acessórios e símbolo em geometria autoral.
- [x] Animar de acordo com movimento real, combinar a pose da mira com as pernas e sincronizar os contatos em combate. Examinar frente, costas e silhuetas em movimento com câmeras perto e longe.
- [x] Revisar em iluminação final, testar reinício e saltos de tempo. Medir quantidade de chamadas de desenho e custo da atualização.

### 5. Jogo e apresentação

- [x] Em `src/input.ts` e `src/camera.ts`, unificar intenção, tratar curvas analógicas, apontamento, colisão e controle do ponteiro. Validar deslocamento a 90 graus, diagonal normalizada, troca de dispositivo e foco em `tests/input.test.ts`.
- [x] Em `src/combat/`, separar dados e resolução da apresentação dos inimigos. Testar alcance, linha de visão, defesa, cadência, dano, recuperação e reinício em `tests/combat.test.ts`.
- [x] Em `src/game.ts` e `src/activities.ts`, ligar os passos de simulação a provas livres, confrontos, marcos, mapa e salvamento. Validar progressão e recordes sem depender do relógio real.
- [x] Em `src/render/`, criar atmosfera e céu, sol e sombras, partículas e descargas. Comparar nitidez, contraste, profundidade e custo com e sem tratamento da imagem. Preservar opção econômica.
- [x] Em `src/audio/`, compor trilha e efeitos reativos, controlar dinâmica e volume, interromper som ao pausar e iniciar somente por gesto. Avaliar se modelos externos têm benefício suficiente e permitem publicar os arquivos.
- [x] Em `src/ui/`, montar abertura interativa, personalização, ajuda, configurações, mapa e HUD. Usar a cena 3D real. Conferir navegação completa pelo controle, legibilidade e telas estreitas.

### 6. Revisão jogável e entrega

- [x] Instalar de forma limpa e executar `npm run check`, `npm test` e `npm run build`. Iniciar o pacote servido localmente. Jogar com comandos reais no Chromium e validar controle virtual, console, carregamento, perda de foco e reinício.
- [x] Em `tools/`, manter uma verificação reproduzível. Capturar vistas de referência e métricas sem modificar o código de produção. Revisar os resultados com outros agentes e corrigir os problemas de maior impacto.
- [x] Documentar execução, comandos, parâmetros, arte, limitações e resultados. Conferir dependências e privacidade. Fazer push de mudanças revisadas e verificar que o commit remoto coincide com o local.

## Revisões de projeto antes de implementar

1. **Escala e circulação.** A proposta de um plano infinito impediria a queda no porto. O solo passa a usar volumes delimitados. O primeiro ramal começa no telhado. O movimento e a malha compartilham a parábola e os nós.
2. **Animação e tempo.** A física detém a raiz. Um evento inicia o golpe, a pose informa onde está a mão e a simulação decide o dano. Os toques são consumidos uma vez. Os efeitos ficam fora da lógica de colisão.
3. **Custo e entrega.** Evitar milhares de objetos por janela, pós-processamento de custo fixo alto e dependência de serviços no cliente. Medir separadamente o custo da cidade e do quadro completo. A chave local nunca entra no pacote.
