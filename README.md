# Pingo 💧

Pingo é uma gotinha de tinta com um broto na cabeça que mora num painel ao lado do chat do Claude Code. Ele reage ao que o Claude está fazendo, mostra em que pé está o seu projeto e quanto ainda resta do seu uso de tokens.

<p align="center"><img src="docs/preview.png" alt="O painel do Pingo no tema claro e no escuro: o mascote, as tarefas em segundo plano, o cartão do projeto e o uso de tokens" width="640"></p>

## O que ele faz

| Quando o Claude está… | O Pingo… |
| --- | --- |
| pensando | olha para cima, com um balão de pensamento |
| lendo arquivos (Read, Grep, Glob) | põe óculos e lê um livro |
| pesquisando na web (WebSearch, WebFetch) | passeia uma lupa, com um globo girando |
| escrevendo (Edit, Write ou a resposta) | rabisca num papel |
| chamando um subagente | acena e manda um mini-Pingo ajudar |
| rodando comandos ou outras ferramentas | saltita ao lado de engrenagens |
| fazendo um commit, um push ou abrindo um PR | faz festa, com chapéu e confete 🎉 |
| terminando | pula de braços para cima, com brilhos |
| com erro | fica preocupado, com uma gota de suor |
| parado | respira e pisca; depois de 2 minutos, cochila (mas não enquanto há tarefas rodando) |

## O painel, de cima para baixo

**O Pingo e o balão de fala** dizem o que está acontecendo agora, em português simples.

**Contadores**: quantos arquivos foram lidos, buscas feitas e arquivos escritos nesta sessão (os dos subagentes também contam).

**Em segundo plano**: comandos, subagentes e monitores que estão rodando, cada um com há quanto tempo começou. Quando terminam, saem da lista e entram na contagem de concluídas (ou de falhas). Enquanto houver tarefas rodando, mini-Pingos ficam ao lado dele. O cartão só aparece depois que alguma tarefa começa.

**Projeto** (quando a pasta é um repositório git):

- a branch atual;
- quantas linhas foram somadas (verde) e removidas (vermelho), e em quantos arquivos: na branch inteira, comparada com a principal, ou só o que ainda não tem commit, quando você está na principal;
- se ainda há arquivos sem commit;
- uma **dica 💡** do próximo passo, quando faz sentido: fazer um commit quando há muita coisa acumulada, criar uma branch quando você está mexendo direto na principal, abrir um PR quando está tudo commitado.

Junto da dica vem um botão (**Pedir um commit**, **Pedir um PR** ou **Pedir uma branch nova**). Ele só escreve o pedido no campo de mensagem: nada acontece até você revisar e enviar.

**Uso de tokens**:

- **Contexto**: quanto da conversa atual ainda cabe na janela do modelo.
- **Limite de 5 horas** e **limite semanal**: quanto resta do seu plano e quando renova (só em assinaturas do Claude).

## Status line

Um resumo fica fixo embaixo do campo de mensagem:

```
💧 ⎇ claude/novo-painel +2,4k −34 · contexto 50% livre · 5h 70% disp. (renova em 2h10) · ⏳ 2 em segundo plano
```

O painel abre sozinho ao iniciar a sessão e quando o app se reconecta. Para abri-lo a qualquer momento, use `/pingo`. No terminal, o Pingo aparece em texto, com a janela em tela cheia e larga (110 colunas ou mais).

## Instalação

Este repositório é privado: para instalar, o GitHub precisa estar configurado no computador (por exemplo, com `gh auth login`).

No prompt de uma sessão do Claude Code no terminal:

```
/plugin install pingo --marketplace mauromms/pingo
```

Responda `y` para adicionar o marketplace e escolha o escopo (usuário, para ter o Pingo em todos os projetos).

Ou, de um shell:

```bash
claude plugin install pingo --marketplace mauromms/pingo
```

## Desenvolvimento

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

## Licença

MIT
