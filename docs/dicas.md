# Primeiros passos em Porto Âmbar

No telhado da Gráfica Estrela, siga a faixa até o fio. Basta avançar. Ao chegar ao poste, aponte o movimento para o fio de saída. Se quiser seguir em frente, mantenha a direção.

| Ação | Teclado | PlayStation | Xbox |
| --- | --- | --- | --- |
| Acelerar a pé, nos fios e na água | Segure Shift | Aperte L3 para alternar | Aperte LS para alternar |
| Escolher a saída no poste | WASD | Analógico esquerdo | Analógico esquerdo |
| Usar Ascensão perto de uma fonte | Segure R e aperte Espaço | Segure △ e aperte L1 | Segure Y e aperte LB |
| Saltar para o teto de um carro | Espaço | ✕ | A |
| Soltar o fio ou a parede | C | L1 | LB |
| Planar durante a queda | Segure Espaço | Segure ✕ | Segure A |
| Fixar um alvo | X | R3 | RS |
| Disparar | Botão esquerdo do mouse | R2 | RT |
| Golpear no chão ou mergulhar do alto | F | □ | X |
| Abrir o mapa | M | Create | View |

Para subir, avance contra a parede ou o poste. Para pegar carona na exploração livre, avance contra a lateral da cabine e segure o salto. Ao alcançar o teto, solte a direção para ficar em cima do veículo. Também dá para pousar direto sobre ele. Salte outra vez para sair com o embalo da curva.

## Treino livre

Use B no teclado ou chame as máquinas pelo menu de pausa. Se encontrar Vespas no fio, fixe o alvo e dispare para manter o equilíbrio. O botão de golpe faz Íris mergulhar quando ela está no fio, na parede ou no ar.

Durante a exploração, a dica de combate cede espaço às instruções de curva, Ascensão e surfe. Se você marcou um destino, a seta e a distância continuam guiando o trajeto. O nome volta à faixa assim que a dica termina.

## Rever as dicas

Abra **Controles** e escolha **Rever dicas no jogo** com um clique, F, □ ou X. As instruções voltam conforme Íris encontra cada situação. A opção também reativa as dicas se estavam desligadas. A posição, as células e os recordes são preservados.

## Como verificar

Os [testes das dicas](../tests/hints.test.ts) usam a cidade, os fios e a física do jogo em Node.js. Execute na raiz do projeto.

```sh
node --import tsx --test tests/hints.test.ts
```

- Espere no telhado até a indicação da faixa desaparecer. O primeiro passo deve trazê-la de volta. Começar uma prova antes de explorar preserva as instruções da exploração.
- Oculte a interface e avance até o primeiro cruzamento depois da ligação curta do telhado. Ao reativar a interface, a dica de curva tem prioridade. A instrução de corrida ainda aparece depois do poste se ficou oculta antes.
- No Farol de Âmbar, saia pela borda. Verifique a indicação de planar na queda e a de soltar ao escalar. Segurar o comando de soltar bloqueia o planeio e sua dica.
- No Largo do Mercado, confira os comandos de fixar alvo, disparar e golpear. Durante uma queda, procure o mergulho de impacto. A contagem para voltar à arena tem prioridade.
- No fio, chame as máquinas e marque um destino. Confira se a dica contra Vespas ensina a travar e disparar. Avance por 15 segundos e verifique as dicas de curva e Ascensão e a volta do nome do destino. Na baía, procure a indicação de acelerar e saltar na água.
- O convite ao mapa aguarda um intervalo livre de instruções e avisos. Abrir o mapa encerra o convite. Ao marcar um destino ou célula, confira o nome na faixa de dicas.
