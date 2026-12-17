# Primeiros passos em Porto Âmbar

No telhado da Gráfica Estrela, siga a faixa até o fio. Basta avançar. Ao chegar ao poste, aponte o movimento para o fio de saída. Se quiser seguir em frente, mantenha a direção.

| Ação | Teclado | PlayStation | Xbox |
| --- | --- | --- | --- |
| Acelerar a pé e nos fios | Segure Shift | Aperte L3 para alternar | Aperte LS para alternar |
| Escolher a saída no poste | WASD | Analógico esquerdo | Analógico esquerdo |
| Saltar para o teto de um carro | Espaço | ✕ | A |
| Soltar o fio ou a parede | C | L1 | LB |
| Planar durante a queda | Segure Espaço | Segure ✕ | Segure A |
| Mergulhar sobre as máquinas | F | □ | X |
| Abrir o mapa | M | Create | View |

Para subir, avance contra a parede ou o poste. Para pegar carona, salte na direção de um carro próximo e pouse sobre o teto. Outro salto permite sair com o embalo do veículo.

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
- O convite ao mapa aguarda um intervalo livre de instruções e avisos. Abrir o mapa encerra o convite. Ao marcar um destino ou célula, confira o nome na faixa de dicas.
