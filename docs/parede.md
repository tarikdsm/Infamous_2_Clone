# Corrida lateral e salto de parede

## Como fazer

Em exploração livre, agarre uma fachada larga, aponte ao longo da parede e toque **Impulso**. Mantenha a direção para correr de lado. Se estiver de frente para a fachada, use **A** ou **D** e toque **Q**. A diagonal para dentro também funciona, por exemplo **W + D + Q**. No controle, incline o analógico esquerdo para o lado e toque **Círculo** ou **B**. A corrida funciona com ou sem Shift e independentemente do estado do L3.

- **Pular** preserva parte do embalo lateral. Para cruzar uma viela, aponte para a parede oposta ao apertar o salto. Isso reduz o deslocamento ao longo da fachada e deixa o próximo agarre mais preciso.
- **Soltar o direcional** interrompe a corrida e mantém a pegada. Apontar para dentro da parede retoma a escalada. Usar **Soltar** larga o apoio.
- **Chegar ao fim da parede** leva Íris para o ar com o embalo da passada. Ainda dá para saltar por cerca de 0,11 s. Numa quina interna, a próxima face escalável pode receber a pegada.
- **Olhar ao longo da viela** facilita ver as duas paredes sem girar a câmera a cada salto. Quando o ombro escolhido encosta na fachada, a câmera se centraliza por um instante e volta ao lado original ao sair. **G** ainda alterna entre os dois ombros.

## Dois lugares para praticar

### Entre duas fachadas

Comece na viela em X −147,5 e Z −140, olhando para leste. Segure **A** para agarrar a parede esquerda. Suba até a altura de um primeiro andar, aperte **W + Q** e mantenha **W** por cerca de um terço de segundo. Mude para **D + Espaço** e mantenha **D** até agarrar a parede da direita. Solte o salto e use **A + Espaço** para voltar. Se alcançar o topo durante o salto, mantenha a direção até Íris subir no terraço.

As fachadas ficam a 3,2 m uma da outra. Com a folga do corpo de Íris, a travessia livre é de 2,56 m. Para alcançar o outro lado de uma avenida, use um fio ou combine o salto com impulso e planeio.

### Da Gráfica Estrela ao fio da rua

Comece ao norte da Gráfica, em X −30 e Z 46,7, no nível da rua e olhando para leste. A parede fica à direita. A câmera centraliza automaticamente se necessário. Mantenha **Shift** nesta sequência.

1. Segure **D** até estar a cerca de 7 m de altura, acima do toldo e abaixo do telhado.
2. Toque **Q** com **W** e mantenha **W** por cerca de 0,3 s.
3. Use **A + Espaço** para sair na direção do fio paralelo à loja.
4. Depois de 0,20 a 0,27 s, volte para **W** e toque **Q** de novo. O impulso aéreo acompanha a direção do condutor. Mantenha **W** até o pouso.

## Física e integração

A entrada exige um toque de Impulso com `MotionInput.wallRunEnabled` ativo e uma pegada estabelecida no modo `climb`. Aceita faces retas de edifícios e estruturas da categoria `bridge`, com pelo menos 4 m de extensão e 3 m de altura. Reservam-se 60 cm de parede acima dos pés. Postes, árvores, toldos, veículos, quinas curvas e transições de borda mantêm seus controles anteriores.

O controlador expõe `wallRunning` e mantém `grip` e `support` na superfície original. A frente aponta na tangente e `progress` indica a fração percorrida da manobra. Cada passo passa pela colisão normal do corpo. A velocidade lateral máxima é de 12,5 m/s por 0,85 s, ou 10,625 m em uma face livre. O pequeno arco vertical termina cerca de 39 cm abaixo da partida. O salto usa a velocidade vertical comum de 10,7 m/s e o empurrão normal de 7,6 m/s. Durante a corrida, a componente lateral do salto varia de 3,2 a 8,2 m/s conforme a direção escolhida. Saltar libera o impulso aéreo para o próximo comando.

## Verificação em CPU

Rode `node --import tsx --test tests/motion.wallrun.test.ts`. Na planta de 17/12/2026, a bateria percorreu 26 vielas com 3,2 m de largura entre fachadas compridas. Em 18 delas foi possível voltar à parede inicial. Nas outras oito, o salto alcançou o telhado de 7 m do outro lado. A sequência da Gráfica testou a câmera a 30, 60 e 120 quadros por segundo e três intervalos entre salto e impulso. Os testes também incluem L3, diagonais, limite de duração, quinas, teto, piso, perda de controle e desativação da manobra.
