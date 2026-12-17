# A rede elétrica de Porto Âmbar

## Para experimentar

Na cobertura da Gráfica Estrela, segure o botão direito para mirar. Há um fio no centro da imagem. Quando o losango aparecer, pressione **Q**. Íris se impulsiona até o ponto escolhido. Use **L2 e círculo** no PlayStation ou **LT e B** no Xbox. Segure a direção que pretende seguir antes de chegar ou solte para parar no fio. A Tração custa 15 pontos de carga. Para interromper o voo e cair, segure **C**, **L1** ou **LB**.

Para testar uma sobrecarga, volte à Gráfica pelo mapa. Olhe à esquerda e procure uma caixa com o símbolo de alta tensão. Aponte para o metal. Quando a mira ficar amarela com um losango no centro, dispare um raio. Observe a corrente nos fios e as luzes do quarteirão. À noite fica mais fácil ver a diferença. Chame máquinas com **B** ou no menu de pausa para testar o efeito perto de adversários.

Na Ponte das Velas, olhe para as torres do lado da cidade. É possível alcançar o cabo transversal com um salto. No alto do pórtico sul, siga para leste para atravessar a baía sobre o novo circuito. As duas saídas para a rua permitem voltar aos postes do bairro. Pelo ramo norte, dá para chegar ao Mirante Aurora sem tocar o chão.

## Regras

| Ação | Requisito | Consequência |
| --- | --- | --- |
| Tração | Exploração, mira com fio alcançável entre 4 e 32 m e impulso disponível | Voo em arco até o condutor. Sem a direção pressionada, Íris chega em repouso. |
| Ascensão | Fora das provas e arenas, junto de uma fonte, segurar absorção e saltar no teclado ou usar o botão superior esquerdo no controle | Impulso vertical por 25 pontos. Segure o salto para planar ao descer. |
| Sobrecarga | Em exploração, mirar e disparar num poste ou numa caixa elétrica | O disparo custa 9 pontos. Cada máquina exposta a até 11 m recebe 32 de dano e um empurrão. |
| Recuperação | Após a sobrecarga | Cada fonte volta a reagir em 2,4 s. A fonte continua disponível para absorção. |
| Mira travada | Alvo fixado ou uma máquina na linha de tiro | O disparo e a esquiva mantêm o comportamento de combate. |

As três provas e as arenas com recorde têm condições próprias. No treino livre, as máquinas podem acompanhar a personagem e todos os poderes ficam disponíveis. Pedestres, carros e aves ficam fora do cálculo de dano.

## Implementação

O mesmo grafo descreve a posição dos pés e o avanço da corrente. As parábolas são divididas nas interseções com altura coincidente. A frente do pulso se separa nos nós e respeita o comprimento das curvas, a 64 m/s. Cada evento visita um trecho uma vez e acaba após um percurso máximo de 77 m. A cauda mede até 9,5 m. No máximo quatro pulsos de 32 trechos ficam ativos ao mesmo tempo. O custo de desenho cabe nos lotes existentes de luzes e partículas.

A Tração procura o ponto mais perto do centro da mira na projeção dos fios, com tolerância maior no controle analógico. Verifica a linha de visão e testa o espaço ocupado pelo corpo ao longo da trajetória. Repete a varredura em cada passo físico para levar o trânsito em conta. A câmera retoma a visão do caminho após uma mira muito alta ou baixa. Qualquer ajuste manual cancela essa correção.

A mira da sobrecarga testa o trajeto a partir da câmera e do peito. Assim, um obstáculo baixo ou uma quina pode bloquear o tiro mesmo que o jogador veja a caixa. A descarga testa uma nova linha de alcance para cada máquina, partindo da superfície atingida. Uma frente de luz e um breve desligamento local de janelas, lojas e luminárias acompanham o disparo. O material da cidade suporta três regiões em recuperação e atenua a mudança de luz em **Efeitos reduzidos**.

Os cinco mastros das coberturas ocidentais têm isolador mais longo para permitir a passagem dos pés nos declives. As 15 seções entre a [ponte](ponte.md), o mirante e os postes das ruas vêm depois da malha anterior na ordem dos identificadores. Com isso os fantasmas mantêm seus vínculos com os caminhos originais.

## Ensaios

```sh
node --import tsx --test tests/link.test.ts tests/grid.test.ts tests/current.test.ts tests/highline.test.ts
node --import tsx tools/motion/links.ts
npm run test:link
npm run test:current
```
