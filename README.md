# Pingo 💧

Pingo é uma gotinha de tinta com um broto na cabeça que mora num painel ao lado do chat do Claude Code. Ele reage ao que o Claude está fazendo e mostra quanto ainda resta do seu uso de tokens.

## O que ele faz

| Quando o Claude está… | O Pingo… |
| --- | --- |
| pensando | olha para cima, com um balão de pensamento |
| lendo arquivos (Read, Grep, Glob) | põe óculos e lê um livro |
| pesquisando na web (WebSearch, WebFetch) | passeia uma lupa, com um globo girando |
| escrevendo (Edit, Write ou a resposta) | rabisca num papel |
| rodando comandos ou outras ferramentas | saltita ao lado de engrenagens |
| terminando | pula de braços para cima, com brilhos |
| com erro | fica preocupado, com uma gota de suor |
| parado | respira e pisca; depois de 2 minutos, cochila |

Abaixo dele ficam contadores de arquivos lidos, buscas e escritas, e o cartão **Uso de tokens**:

- **Contexto**: quanto da conversa atual ainda cabe na janela do modelo.
- **Limite de 5 horas** e **limite semanal**: quanto resta do seu plano e quando renova (só em assinaturas do Claude).

Os mesmos números ficam fixos na status line, embaixo do campo de mensagem.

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
