# As 20 células de Porto Âmbar

A estampa **Mosaico** fica disponível em Personagem ao coletar as 20 células. Faça a busca em exploração livre. Se o cronômetro estiver ativo, encerre a prova com **T**. Use **M → Destinos → Viajar** para voltar ao início de cada trecho.

Em **M → Células**, as que faltam vêm primeiro, da mais próxima à mais distante. A lista indica quadrante, distância e altura do apoio. Selecione uma e pressione **Enter** ou **✕** para marcar o lugar sem se teletransportar. A luz no cenário desaparece com a coleta. Para apagar uma marca antes, selecione a mesma célula outra vez. No mapa de destinos, um losango dourado ao lado do número indica uma célula junto ao ponto de chegada.

As teclas abaixo presumem a câmera que o jogo escolhe ao chegar. Mantenha **Shift** e a direção indicada. Íris sobe paredes automaticamente. Se uma célula ficar logo acima da sua cabeça, procure outro andar ou a parte mais alta do telhado. A distância horizontal de coleta é de 1,55 m, por isso vale desacelerar na chegada.

## 1 a 6 · Uma volta pelos fios

Comece na **Gráfica Estrela**. Segure **W** para entrar pelo cabo curto. Depois do primeiro poste, conte cada trecho de 40 m entre postes como um vão. Se precisar de mais tempo para escolher a saída, solte Shift. Aponte para a nova direção a dois ou três metros do poste e mantenha a tecla até entrar no próximo fio.

| Tecla | Caminho | Células em ordem |
| --- | --- | --- |
| **W** | Desde a Gráfica, siga ao norte por quatro vãos depois do cabo curto. Vire no poste seguinte à segunda coleta. | `rede-0`, `rede-1` |
| **D** | Vire a leste e conte três vãos. Vire ao pegar a célula. | `rede-4` |
| **S** | Siga três vãos ao sul até a linha que cruza a avenida central. | — |
| **A** | Vá para oeste por cinco vãos. A célula está no primeiro poste. Vire no terceiro poste do lado oeste da avenida. | `rede-2` |
| **W** | Suba um vão no mapa e inverta a direção logo após a coleta. | `rede-3` |
| **S** | Volte pelo mesmo fio e siga ao sul, quatro vãos no total, até a última linha transversal. | — |
| **D** | Vire a leste e avance um vão. | `rede-5` |

Se passar de uma saída, inverta a direção e tente a curva de novo. O impulso lateral pode tirar Íris do fio. A volta completa leva cerca de 49 segundos correndo.

## 7 a 13 · Gráfica, centro e orla sul

1. Volte à **Gráfica Estrela**. Vá para a esquerda com **A** por cima do ventilador. A célula `porto-0` está logo depois do equipamento, perto da antena na borda oeste.
2. Viaje à **Torre do Relógio** para pegar `porto-1`. Com **D**, atravesse a avenida e suba até a cobertura do hotel a leste. A célula `porto-5` fica na laje superior, pouco antes da pequena construção no terraço.
3. Vire ao sul com **S**. Cruze o telhado elevado do mercado para pegar `porto-4` e siga até o centro do telhado seguinte para `porto-13`.
4. Vire a oeste com **A** para cruzar a avenida de volta à Gráfica. Na metade da laje, vire ao sul com **S**. Suba no prédio seguinte para `porto-8` e mantenha a direção até o último quarteirão.
5. Para `porto-12`, vire à direita no mapa com **D** quando estiver quase no centro desse último telhado. Passe pelo prédio da frente e suba no galpão baixo do quarteirão seguinte. Procure perto do meio da cobertura, um pouco ao sul do centro da laje. Se errou a curva, ajuste pelo telhado, sem voltar à Torre.

## 14 a 17 · Jardim, Mirante e Farol

- Viaje ao **Jardim das Palmeiras** e aguarde a coleta de `porto-10` no chão.
- No **Mirante Aurora**, a chegada rende `porto-2`. A câmera aqui já aponta de lado. Sem girá-la, pressione **Shift + D + Espaço** para planar rumo ao sudoeste. O alvo está um quarteirão a oeste e dois ao sul, numa torre de 45 m junto à borda oeste da cidade. Solte só Espaço ao alcançar a borda do telhado, depois de cerca de seis segundos de voo. Mantenha **D** até pousar e ajuste os últimos passos rumo a `porto-7`. Segurar Espaço até o centro pode fazer Íris passar alto demais.
- Para chegar por terra à mesma torre, parta do Jardim. Siga a oeste com **A** por um quarteirão e vire ao norte com **W** por dois. Corra contra a fachada para subir até a laje mais alta.
- A viagem ao **Farol de Âmbar** entrega `porto-3` no topo.

## 18 a 20 · Três saídas do Estaleiro

Viaje novamente ao **Estaleiro Leste** antes de cada saída. Se um motorista frear bem na sua frente, segure a direção, salte com **Espaço** e solte a tecla assim que passar por cima do veículo.

| Tecla | Onde procurar | Célula |
| --- | --- | --- |
| **A** | No primeiro telhado a oeste do pátio, além da rua. | `porto-9` |
| **W** | No segundo galpão ao norte, perto da ponta nordeste da cidade. | `porto-11` |
| **S** | Quatro quarteirões ao sul, no alto da torre de 39 m. Continue subindo depois do primeiro terraço. | `porto-6` |

## Reprodução por CPU

Na raiz do projeto, execute `node --import tsx tools/motion/cells.ts`. O argumento opcional em segundos, por exemplo `node --import tsx tools/motion/cells.ts 120`, faz Íris aguardar na Gráfica antes de partir. O trânsito continua circulando durante essa espera.

O roteiro parte da posição inicial e usa só seis destinos cadastrados no mapa. Simula teclado e câmera a 60 Hz, com dois passos de física, trânsito, combate e atividades por quadro. As direções são fixas. Nas três saídas do Estaleiro, Íris salta se permanecer bloqueada por 0,2 s e para quando a coleta é confirmada.

O teste falha em caso de queda na água, sobreposição, entrada numa arena, evento duplicado ou coleta da rede fora do fio. Confere os 20 eventos com a lista da cidade e relê o progresso em memória para verificar a liberação de Mosaico. O perfil do navegador permanece intacto. O tempo registrado exclui os menus e a renderização.

Em 121 execuções, uma para cada segundo inteiro de espera de 0 a 120, todas terminaram com 20 células. A partida imediata registrou a última coleta em 149,97 s e terminou em 150,48 s, depois de Íris parar no terraço. O percurso mais demorado levou 151,37 s, descontada a espera. Com a espera de 120 s é possível reproduzir o salto sobre o veículo a oeste do Estaleiro.
