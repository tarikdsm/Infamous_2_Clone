# Como Íris escala uma fachada

Na Gráfica Estrela, desça até a rua do Mercado e avance contra as janelas da fachada norte. Suba pela fileira de floreiras ou siga de lado pelas grades. Posicione a câmera de perfil para ver o contato das mãos e das botas. Na cobertura, segure **Z** ou **L2 e depois L1** e caminhe até a borda. Solte a direção durante o giro. Continue com o comando de descida até a altura desejada e solte para parar.

![Escalada da Gráfica Estrela, vista de perfil na floreira, no aparelho de ar e na grade. A versão anterior está acima e a nova abaixo.](galeria/fachadas.webp)

A linha superior mostra as poses antes de consultar as peças da fachada. A linha inferior mostra as mesmas câmeras, posições e alturas com o ajuste. A mão se abre ao receber o peso e a palma pode se apoiar na frente do vaso. A perna livre dá espaço para passar a canela e retorna à parede assim que a bota ultrapassa a peça.

## Da geometria ao gesto

Ao montar a cidade, [o gerador das fachadas](../src/city/relief.ts) registra a posição e a profundidade das peças rígidas. São 9.738 retângulos em 372 faces de 93 prédios, incluindo os contornos de 827 floreiras, 738 grades, 231 aparelhos de ar, 312 arandelas e 72 luminárias dos galpões. As peças de uma mesma caixa compartilham um contorno. Quando uma grade e um vaso ocupam a mesma janela, cada um preserva sua profundidade. A grade pode projetar-se 24,5 cm e o vaso 39,4 cm.

O [controle da pose](../src/hero/relief.ts) procura saliências próximas na face atual. Uma região larga prepara o recuo do quadril, a inclinação das costas e a direção do olhar. Regiões menores acompanham os pontos de apoio depois da transição entre animações. A mão que sustenta o corpo e a bota em movimento precisam de folgas diferentes. Cotovelos e joelhos mudam o plano de flexão sem alongar os ossos. Durante uma corrida na parede, o ajuste também considera a velocidade lateral.

A posição da personagem no mapa continua a seguir a parede. Um vaso ajusta a animação sem bloquear a escalada ou mover a câmera. Já os toldos e as marquises têm superfícies físicas onde Íris pode parar. Folhas, bandeirolas, fios decorativos, lâmpadas suspensas e algumas ferragens pequenas podem atravessar a roupa. Um contorno retangular também pode afastar a mão de um vão ou de um detalhe arredondado.

## Verificação

O [ensaio de escalada](../tools/hero/facade-audit.ts) repete seis passagens. Na Gráfica Estrela ele passa por um vaso, um aparelho de ar, uma grade, a combinação de grade e floreira na face sul e uma floreira alta. A sexta passagem é por uma luminária de galpão. Em cada uma há duas execuções. A primeira oculta o perfil da parede da animação. A segunda entrega os contornos reais. O ensaio compara a trajetória em cada passo e mede os vértices da roupa e do corpo que estão mais de 1 mm dentro dos contornos.

| Taxa de atualização | Poses observadas | Poses com interseção antes | Poses com interseção depois |
| ---: | ---: | ---: | ---: |
| 30 Hz | 48 | 45 | 0 |
| 60 Hz | 96 | 91 | 0 |
| 120 Hz | 193 | 184 | 0 |
| 165 Hz | 266 | 254 | 0 |
| **Total** | **603** | **574** | **0** |

Cada execução completa mediu 42.453.612 posições de vértices com tranças e rosto descoberto. A posição física e o modo de movimento foram idênticos em cada par de percursos. O resultado descreve essas seis passagens. Os testes das quatro orientações, das quinas, da subida e da corrida lateral ficam em [hero.relief.test.ts](../tests/hero.relief.test.ts). A correspondência entre a geometria e os perfis fica em [city.relief.test.ts](../tests/city.relief.test.ts).

```sh
node --import tsx --test tests/hero.relief.test.ts tests/city.relief.test.ts
node --import tsx tools/hero/facade-audit.ts --all
npm run test:wall
npm run test:descent
```
