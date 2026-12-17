# Teste de controles no Chrome

O [roteiro de ponta a ponta](../tools/qa-controls.mjs) usa a página normal de Linha Viva. O Playwright opera teclado e mouse e simula dois controles com mapeamento `standard` por meio de `navigator.getGamepads()`. A partida corre no tempo do jogo, com desenho, física e colisões ativos. A automação lê a interface e não acessa `window.lab`.

## Como executar

Use Node.js 22.13 ou mais recente e Google Chrome com WebGL 2. Na raiz do projeto, instale as dependências com `npm ci` se necessário. Execute o teste com o comando abaixo.

```sh
node tools/qa-controls.mjs
```

O roteiro reserva a porta local 5244, cria um perfil temporário do Chrome em 1280 × 720 e encerra o navegador e o servidor ao terminar. O progresso do seu perfil pessoal fica intacto.

Para testar uma versão já publicada ou uma prévia local, passe o endereço completo. Nesse modo o roteiro usa o servidor existente e o mantém em execução.

```sh
node tools/qa-controls.mjs http://127.0.0.1:4174/
```

A cada etapa o terminal mostra o resultado. As capturas numeradas ficam em `output/qa-controls/`. Em caso de erro o processo devolve um código de saída diferente de zero e tenta gravar `falha.png` nessa pasta.

## O que o roteiro confere

| Etapa | Resultado esperado |
| --- | --- |
| Personagem e controles | O analógico navega pelas opções. Íris veste Maré. O manual troca as legendas PlayStation pelas do Xbox. Tab e Enter abrem a aba com foco. |
| Opções | U libera o som com o controle em uso. Os botões de som e tela cheia respondem. F e quadrado restauram a aba atual. A reativação da vibração envia um pedido ao controle simulado. Traje, sensibilidade de 110% e volume de 75% persistem após recarregar. |
| Foco e pausa | O mouse mira e dispara. Abrir outra aba com o ponteiro capturado pausa a partida e libera o cursor. A mira fica solta ao voltar. Desconectar o DualSense com L2 parcialmente pressionado também pausa o jogo. |
| Farol de Âmbar | D leva Íris além da borda, F faz o mergulho até a cobertura inferior e A a leva de volta ao alto. O mapa indica até 4 m de distância do ponto inicial. A marcação de outro destino aparece na tela. |
| Reta da Maré | O direcional para cima abre a lista de provas, onde se confirma a largada. Para baixo volta ao arco anterior. Pausar com o analógico inclinado conserva a seleção em Continuar e congela o relógio. É possível reiniciar e abandonar pela pausa. Na prova completa, um toque em L3 e o analógico para frente levam Íris pelos seis arcos até o ouro. |
| Largo do Mercado | A pausa permite reiniciar a arena. O controle Xbox usa o analógico direito para procurar máquinas, RS para fixar o alvo, RT parcial para disparar e X para golpear. A escolha depende dos nomes, da trava e da barra de carga visíveis. Íris vence as duas ondas. |
| Recordes | Após recarregar, os tempos da prova e da arena coincidem com os exibidos nas vitórias. O console permanece sem erros. |
| Fantasma | A indicação aparece no mapa depois do primeiro recorde. Repetir a prova sem correr mostra o atraso no primeiro arco. Desligar a opção em Controles oculta a parcial e a indicação no mapa. Religar a opção recupera a mesma parcial e conserva o recorde. |

Na execução local de 17 de dezembro de 2026, o DualSense simulado registrou **00:12,11** na Reta da Maré e o Xbox simulado registrou **00:06,97** no Largo do Mercado. São tempos do cronômetro do jogo. O teste aceita variações entre execuções e compara o recorde salvo com o resultado da própria partida.

## Foco, zona morta e gatilhos

Para verificar apenas a leitura dos controles, sem abrir o navegador, execute os [testes de entrada](../tests/input.test.ts).

```sh
node --import tsx --test tests/input.test.ts
```

Os testes simulam a perda de foco de uma janela ainda visível e a troca de aba. Nos dois casos, a partida pausa e solta a mira, o disparo e os comandos de movimento. Ao voltar, solte os botões e gatilhos e deixe os analógicos no centro antes de confirmar **Continuar**. O jogo ignora um botão que já estava pressionado fora da janela. Ao abrir o jogo com foco, o primeiro toque já funciona.

A zona morta considera a distância até o centro do analógico, inclusive nas diagonais. O ajuste vai de 5% a 35% em passos de um ponto percentual. O padrão ignora até 15% no analógico esquerdo, usado para movimento e menus, e até 13% no direito, usado para a câmera. O direito mantém dois pontos percentuais a menos. A partir desse limite, a resposta cresce até a inclinação máxima.

Para trocar do teclado ou de outro controle apenas com os analógicos, é preciso ultrapassar um limite três pontos percentuais acima do ajuste, ou seja, 18% no padrão.

No mapeamento `standard`, L2 e R2 correspondem aos botões 6 e 7. A mira e o disparo respondem quando o navegador informa que o botão está pressionado ou quando o curso passa de 24%. A zona morta dos analógicos não altera esses gatilhos.

## Verificação com controle físico

A simulação confirma os comandos entregues ao jogo e a solicitação de vibração. Para validar o hardware, repita com o DualSense por USB e Bluetooth no navegador e sistema de destino.

1. Pressione um botão na página e verifique o rótulo PlayStation. Se aparecer o aviso de som, use U ou clique no aviso.
2. Em **Calibrar controle**, solte os analógicos. Se um deles indicar **Em uso**, aumente a zona morta aos poucos até ambos indicarem **Em repouso**. Escolha **Aplicar** e confirme se o menu, Íris e a câmera ficam parados. Confira também o movimento suave em diagonal e a inclinação máxima.
3. Teste L3 para correr. Aperte L2 devagar para mirar, mantenha a mira e aperte R2 para disparar. Solte primeiro R2 e depois L2. Confira se a mira continua ativa até soltar L2.
4. Use Create para abrir o mapa, L1 e R1 para trocar de aba e Options para pausar. Desconecte o controle durante a partida e retome pelo teclado.
5. No painel de calibração, acione o teste de vibração com quadrado no PlayStation, X no Xbox, F no teclado ou um clique. Compare a mensagem na tela com a resposta física dos motores. Em partida, compare o comportamento com Vibração ligada e desligada. Registre navegador, sistema e conexão.
6. Em partida, mude de aba, segure ✕ ou A e volte sem soltar. A pausa deve continuar até um novo toque após soltar os comandos. Repita alternando para outra janela e mantendo o jogo visível ao fundo. Confira também se trocar de controle fora da janela conserva a pausa.
